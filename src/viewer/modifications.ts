import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getOption } from '../domain/catalogue';
import type { ModComponent, Selections, Vehicle } from '../domain/types';
import { modelBounds, type PreparedCar } from './gtrModel';
import { getCarbonTexture } from './materials';
import { PART } from './partNames';
import { useViewerStore } from './viewerStore';

/**
 * Performance modifications on the GLB car.
 *
 * Two kinds of treatment, both honest about what they are:
 * - factory-part transforms: the asset's own splitter/skirts/wing/diffuser/tips/brakes,
 *   split out by region in gtrModel.ts, are moved, scaled, hidden or re-materialed;
 * - procedural placeholder geometry: simple carbon shapes (splitter blade, ducktail lip,
 *   canards, diffuser strakes) built once in model space (mm, Z up, front −Y, +X = left).
 *
 * Everything is created once per prepared car; a selection change only sets transforms,
 * visibility and materials from stored base values (idempotent, StrictMode-safe).
 */

/** Components that have a 3D representation (engine mods — ecu/turbo/cooling — have none). */
export const RENDERED_COMPONENTS: ModComponent[] = [
  'front-splitter',
  'rear-wing',
  'side-skirts',
  'rear-diffuser',
  'canards',
  'body-kit',
  'exhaust-system',
  'exhaust-tips',
  'suspension',
  'brake-kit',
  'calipers',
];

export interface ModChoice {
  variant: string | null;
  color?: string;
}

/** The variant shown for each component, after resolving the body kit's matched package. */
export type EffectiveMods = Partial<Record<ModComponent, ModChoice>>;

export function resolveMods(vehicle: Vehicle, selections: Selections): EffectiveMods {
  const mods: EffectiveMods = {};
  for (const optionId of Object.values(selections)) {
    const visual = getOption(vehicle, optionId)?.visual;
    if (visual?.kind === 'mod') mods[visual.component] = { variant: visual.variant, color: visual.color };
  }
  // The track kit is a matched package: its own splitter, skirts and diffuser.
  if (mods['body-kit']?.variant === 'track') {
    const factory = (c: ModComponent) => !mods[c] || mods[c]?.variant === 'factory';
    if (factory('front-splitter')) mods['front-splitter'] = { variant: 'extended' };
    if (factory('side-skirts')) mods['side-skirts'] = { variant: 'extended' };
    if (factory('rear-diffuser')) mods['rear-diffuser'] = { variant: 'race' };
  }
  return mods;
}

// ---------------------------------------------------------------------------------------------
// Tuning constants (model space, millimetres)

const RIDE_DROP_MM: Record<string, number> = { standard: 0, sport: 20, coilovers: 35 };
/** Radial (Y/Z) scale of disc + caliper around the hub; X barely grows so calipers clear the spokes. */
const BIG_BRAKE_SCALE = new THREE.Vector3(1.02, 1.1, 1.1);
/** Cross-section scale of the exhaust tips per system (length unchanged). */
const EXHAUST_TIP_SCALE: Record<string, number> = { standard: 1, sport: 1.08, performance: 1.16 };
const GT_WING_RAISE_MM = 70;
const GT_WING_WIDEN = 1.06;
/** Extended skirts: deeper (scaled down from their top edge) and pushed out slightly. */
const SKIRT_EXTEND = new THREE.Vector3(1.01, 1, 1.35);

// ---------------------------------------------------------------------------------------------

interface Base {
  object: THREE.Object3D;
  position: THREE.Vector3;
  scale: THREE.Vector3;
  visible: boolean;
}

const snapshot = (object: THREE.Object3D): Base => ({
  object,
  position: object.position.clone(),
  scale: object.scale.clone(),
  visible: object.visible,
});

const reset = (b: Base) => {
  b.object.position.copy(b.position);
  b.object.scale.copy(b.scale);
  b.object.visible = b.visible;
};

/**
 * Scale an object about a model-space pivot, from its base transform. Assumes the object has
 * no rotation and lives in a model-space parent (true for every split part and pivot here).
 */
function scaleAbout(b: Base, pivot: THREE.Vector3, k: THREE.Vector3) {
  b.object.scale.copy(b.scale).multiply(k);
  b.object.position.copy(b.position).sub(pivot).multiply(k).add(pivot);
}

function carbonMaterial() {
  const map = getCarbonTexture().clone();
  map.repeat.set(0.02, 0.02); // texture repeats every ~50 mm in model units
  map.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    map,
    color: '#0d0d0e',
    metalness: 0.1,
    roughness: 0.7,
    clearcoat: 0.1,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.3,
    side: THREE.DoubleSide,
  });
}

/** A flat plate from a plan-view outline (x, y) extruded `thickness` along +Z. */
function plate(outline: [number, number][], thickness: number, bevel = 1.5) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  g.computeVertexNormals();
  return g;
}

function addMesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, name: string) {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Plan-view front edge of the factory splitter (|x|, y) at its lowest level, measured from the asset. */
const SPLITTER_EDGE: [number, number][] = [
  [0, -2329],
  [200, -2325],
  [400, -2321],
  [500, -2307],
  [600, -2240],
  [700, -2193],
  [800, -2094],
  [900, -2058],
];
/** How far the extended blade reaches beyond the factory lip. */
const SPLITTER_REACH_MM = 45;

/** Side-profile shapes are drawn in (model Y, model Z) and extruded along model X. */
const PROFILE_TO_MODEL = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

interface Procedural {
  group: THREE.Group;
  splitterBlade: THREE.Group;
  skirtBlades: THREE.Group;
  ducktail: THREE.Group;
  canards: THREE.Group;
  diffuserStrakes: THREE.Group;
  dispose: () => void;
}

/**
 * Build the procedural placeholder parts once, sized from the factory parts' bounds.
 * The returned group is attached to the body in an effect (no scene mutation during render).
 */
function buildProcedural(car: PreparedCar): Procedural | null {
  const body = car.body;
  if (!body) return null;
  const group = new THREE.Group();
  group.name = PART.modifications;
  const carbon = carbonMaterial();
  const geometries: THREE.BufferGeometry[] = [];
  const track = <G extends THREE.BufferGeometry>(g: G) => (geometries.push(g), g);
  const sub = (name: string) => {
    const g = new THREE.Group();
    g.name = name;
    g.visible = false;
    group.add(g);
    return g;
  };

  // Extended splitter: a thin carbon blade under the factory lip that follows its plan-view
  // curve, reaching further forward and slightly wider.
  const splitterBlade = sub('Splitter_Blade');
  const sb = modelBounds(car.mods.frontSplitter);
  if (!sb.isEmpty()) {
    const edge = SPLITTER_EDGE.map(([x, y]): [number, number] => [x + (x > 600 ? 20 : 0), y - SPLITTER_REACH_MM]);
    const outline: [number, number][] = [
      ...edge.map(([x, y]): [number, number] => [-x, y]).reverse(),
      ...edge.slice(1),
      [edge[edge.length - 1][0], -1990],
      [0, -2080],
      [-edge[edge.length - 1][0], -1990],
    ];
    const shape = new THREE.Shape();
    shape.moveTo(...outline[0]);
    shape.splineThru(outline.slice(1, -2).map(([x, y]) => new THREE.Vector2(x, y)));
    outline.slice(-2).forEach(([x, y]) => shape.lineTo(x, y));
    shape.closePath();
    const g = track(new THREE.ExtrudeGeometry(shape, { depth: 6, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 24 }));
    g.computeVertexNormals();
    const blade = addMesh(splitterBlade, g, carbon, 'Splitter_Blade_Plate');
    blade.position.z = sb.min.z - 9;
  }

  // Extended skirts: a thin blade along the bottom of the (deepened) factory skirt.
  const skirtBlades = sub('Skirt_Blades');
  const kb = modelBounds(car.mods.sideSkirts);
  if (!kb.isEmpty()) {
    const length = kb.max.y - kb.min.y - 140;
    const bottom = kb.max.z - (kb.max.z - kb.min.z) * SKIRT_EXTEND.z;
    const g = track(new THREE.BoxGeometry(60, length, 5));
    for (const side of [1, -1]) {
      const m = addMesh(skirtBlades, g, carbon, 'Skirt_Blade');
      m.position.set(side * (kb.max.x * SKIRT_EXTEND.x - 15), (kb.min.y + kb.max.y) / 2, bottom + 2);
    }
  }

  // Ducktail: a low carbon lip along the boot lid's trailing edge (factory wing hidden).
  const ducktail = sub('Ducktail_Lip');
  {
    const halfW = 560;
    const lip = new THREE.Shape();
    // Side profile in (y, z): rises from the boot surface to a kicked-up trailing edge.
    lip.moveTo(2060, 0);
    lip.lineTo(2235, 0);
    lip.lineTo(2262, 48);
    lip.lineTo(2245, 52);
    lip.quadraticCurveTo(2150, 22, 2060, 8);
    lip.closePath();
    const g = track(
      new THREE.ExtrudeGeometry(lip, { depth: halfW * 2, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2 }),
    );
    g.applyMatrix4(PROFILE_TO_MODEL).translate(-halfW, 0, 0);
    g.computeVertexNormals();
    const m = addMesh(ducktail, g, carbon, 'Ducktail_Lip_Body');
    m.position.set(0, 0, 1030);
  }

  // Canards: two carbon dive planes on each front bumper corner.
  const canards = sub('Canards');
  {
    const fin = track(plate([[0, 0], [100, 45], [100, 105], [0, 130]], 3, 1));
    // Fin outline is in plan (x outboard, y rearward). Placed per side and level.
    const spots = [
      { y: -2100, x: 830, z: 445, len: 1 },
      { y: -2050, x: 860, z: 350, len: 0.85 },
    ];
    for (const side of [1, -1]) {
      for (const s of spots) {
        const m = addMesh(canards, fin, carbon, 'Canard');
        m.scale.set(side * s.len, s.len, 1);
        // Mostly lateral, slightly swept, tilted up toward the rear; the root is buried in the bumper.
        m.rotation.set(0.15, 0, side * -0.3);
        m.position.set(side * s.x, s.y, s.z);
      }
    }
  }

  // Race diffuser: deeper, longer vertical strakes in the diffuser tunnel between the exhausts
  // (the factory strakes sit within |x| < 450, bottoming out at z ≈ 190).
  const diffuserStrakes = sub('Diffuser_Strakes');
  if (!modelBounds(car.mods.rearDiffuser).isEmpty()) {
    const strake = new THREE.Shape();
    // Side profile (model y, z): deepest at the rear edge.
    strake.moveTo(1960, 300);
    strake.lineTo(2315, 300);
    strake.lineTo(2315, 165);
    strake.lineTo(2275, 160);
    strake.lineTo(1960, 215);
    strake.closePath();
    const g = track(new THREE.ExtrudeGeometry(strake, { depth: 6, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 1 }));
    g.applyMatrix4(PROFILE_TO_MODEL).translate(-3, 0, 0);
    g.computeVertexNormals();
    for (const x of [-360, -125, 125, 360]) {
      const m = addMesh(diffuserStrakes, g, carbon, 'Diffuser_Strake');
      m.position.x = x;
    }
  }

  return {
    group,
    splitterBlade,
    skirtBlades,
    ducktail,
    canards,
    diffuserStrakes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      carbon.map?.dispose();
      carbon.dispose();
    },
  };
}

/** Exhaust-tip finishes (standard = the asset's own material). */
function createTipMaterials() {
  return {
    // Burnt titanium: polished metal with a thin-film blue/gold heat tint.
    'burnt-titanium': new THREE.MeshPhysicalMaterial({
      color: '#8f8ac0',
      metalness: 1,
      roughness: 0.24,
      iridescence: 0.55,
      iridescenceIOR: 1.7,
      iridescenceThicknessRange: [320, 520],
    }),
    'black-ceramic': new THREE.MeshPhysicalMaterial({ color: '#151515', metalness: 0.15, roughness: 0.55, clearcoat: 0.25 }),
  };
}

/**
 * Apply the performance modifications to the prepared GLB car. Call from the GLB renderer.
 * Reports components whose geometry could not be found via `missingComponents`.
 */
export function useModifications(car: PreparedCar, vehicle: Vehicle, selections: Selections) {
  const setMissing = useViewerStore((s) => s.setMissingComponents);

  const rig = useMemo(() => {
    const m = car.mods;
    const procedural = buildProcedural(car);
    const tipMaterials = createTipMaterials();
    const caliperPaint = new THREE.MeshPhysicalMaterial({ metalness: 0.1, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
    const all = (list: THREE.Object3D[]) => list.map(snapshot);
    return {
      procedural,
      tipMaterials,
      caliperPaint,
      factory: {
        tips: new Map(m.exhaustTips.flatMap((p) => p.meshes.map((x) => [x, x.material] as const))),
        calipers: new Map(m.calipers.map((x) => [x, x.material] as const)),
      },
      base: {
        body: all(car.bodyGroups),
        skirts: all(m.sideSkirts),
        wing: all(m.rearWing),
        stands: all(m.rearWingStands),
        tips: all(m.exhaustTips.map((p) => p.group)),
        corners: all(m.brakeCorners.map((p) => p.group)),
      },
      bounds: {
        skirts: modelBounds(m.sideSkirts),
        wing: modelBounds(m.rearWing),
        stands: modelBounds(m.rearWingStands),
      },
    };
  }, [car]);

  useLayoutEffect(() => {
    const group = rig.procedural?.group;
    if (!group || !car.body) return;
    car.body.add(group);
    return () => {
      group.removeFromParent();
    };
  }, [car, rig]);

  useEffect(() => {
    return () => {
      rig.procedural?.dispose();
      Object.values(rig.tipMaterials).forEach((mat) => mat.dispose());
      rig.caliperPaint.dispose();
    };
  }, [rig]);

  // Which components the model can actually show.
  useEffect(() => {
    const m = car.mods;
    const missing = new Set<ModComponent>();
    if (!m.frontSplitter.length || !rig.procedural) missing.add('front-splitter');
    if (!m.rearWing.length || !rig.procedural) missing.add('rear-wing');
    if (!m.sideSkirts.length) missing.add('side-skirts');
    if (!m.rearDiffuser.length || !rig.procedural) missing.add('rear-diffuser');
    if (!rig.procedural) missing.add('canards');
    if (missing.has('front-splitter') || missing.has('side-skirts') || missing.has('rear-diffuser')) missing.add('body-kit');
    if (!m.exhaustTips.length) {
      missing.add('exhaust-system');
      missing.add('exhaust-tips');
    }
    if (!car.bodyGroups.length) missing.add('suspension');
    if (!m.brakeCorners.length) missing.add('brake-kit');
    if (!m.calipers.length) missing.add('calipers');
    setMissing(RENDERED_COMPONENTS.filter((c) => missing.has(c)));
    return () => setMissing([]);
  }, [car, rig, setMissing]);

  const mods = useMemo(() => resolveMods(vehicle, selections), [vehicle, selections]);
  const v = (c: ModComponent) => mods[c]?.variant ?? null;
  const splitter = v('front-splitter');
  const wing = v('rear-wing');
  const skirts = v('side-skirts');
  const diffuser = v('rear-diffuser');
  const canards = v('canards');
  const exhaust = v('exhaust-system');
  const tips = v('exhaust-tips');
  const suspension = v('suspension');
  const brakes = v('brake-kit');
  const caliperColor = mods.calipers?.variant && mods.calipers.variant !== 'factory' ? (mods.calipers.color ?? null) : null;

  // Three.js scene objects are mutable by design; this is the intended update path.
  useLayoutEffect(() => {
    const { base, procedural: p, bounds } = rig;
    Object.values(base).forEach((list) => list.forEach(reset));

    // Ride height: the sprung body drops along model Z; wheels, tyres, discs and calipers stay.
    const drop = RIDE_DROP_MM[suspension ?? 'standard'] ?? 0;
    base.body.forEach((b) => (b.object.position.z = b.position.z - drop));

    // Front splitter.
    if (p) p.splitterBlade.visible = splitter === 'extended';

    // Side skirts: deeper from their top edge, slightly wider, with a blade along the bottom.
    if (p) p.skirtBlades.visible = skirts === 'extended';
    if (skirts === 'extended' && !bounds.skirts.isEmpty()) {
      const pivot = new THREE.Vector3(0, 0, bounds.skirts.max.z);
      base.skirts.forEach((b) => scaleAbout(b, pivot, SKIRT_EXTEND));
    }

    // Rear wing.
    if (p) p.ducktail.visible = wing === 'ducktail';
    if (wing === 'ducktail') {
      base.wing.forEach((b) => (b.object.visible = false));
      base.stands.forEach((b) => (b.object.visible = false));
    } else if (wing === 'gt' && !bounds.wing.isEmpty()) {
      const centre = bounds.wing.getCenter(new THREE.Vector3());
      base.wing.forEach((b) => {
        scaleAbout(b, centre, new THREE.Vector3(GT_WING_WIDEN, 1.04, 1));
        b.object.position.z += GT_WING_RAISE_MM;
      });
      // Stretch the stands from their base so the raised plane stays mounted.
      if (!bounds.stands.isEmpty()) {
        const h = bounds.stands.max.z - bounds.stands.min.z;
        const k = (h + GT_WING_RAISE_MM) / h;
        base.stands.forEach((b) => scaleAbout(b, new THREE.Vector3(0, 0, bounds.stands.min.z), new THREE.Vector3(1, 1, k)));
      }
    }

    // Rear diffuser.
    if (p) p.diffuserStrakes.visible = diffuser === 'race';

    // Canards.
    if (p) p.canards.visible = canards === 'carbon';

    // Exhaust: bigger tips per system; finish by material.
    const tipScale = EXHAUST_TIP_SCALE[exhaust ?? 'standard'] ?? 1;
    base.tips.forEach((b) => (b.object.scale.copy(b.scale).multiply(new THREE.Vector3(tipScale, 1, tipScale))));
    const tipMaterial = tips && tips in rig.tipMaterials ? rig.tipMaterials[tips as keyof typeof rig.tipMaterials] : null;
    rig.factory.tips.forEach((mat, mesh) => (mesh.material = tipMaterial ?? mat));

    // Brakes: bigger disc + caliper around each hub.
    if (brakes === 'big') base.corners.forEach((b) => b.object.scale.copy(b.scale).multiply(BIG_BRAKE_SCALE));

    // Caliper colour.
    if (caliperColor) rig.caliperPaint.color.set(caliperColor);
    rig.factory.calipers.forEach((mat, mesh) => (mesh.material = caliperColor ? rig.caliperPaint : mat));
  }, [rig, splitter, wing, skirts, diffuser, canards, exhaust, tips, suspension, brakes, caliperColor]);
}
