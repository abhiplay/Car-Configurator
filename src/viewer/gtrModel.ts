import * as THREE from 'three';
import { PART } from './partNames';

/**
 * Bindings between the supplied GT-R GLB and the configurator.
 *
 * Source: "Nissan GTR R35 Nismo" by DRIVER-FIRE (Sketchfab), CC BY 4.0 — attribution
 * is shown in the UI. The asset was merged by material on export, so parts are
 * identified by material name, not node name. Units are millimetres, Z up, front at −Y,
 * model +X is the car's left. The served file is produced by `npm run optimize:model`
 * (see scripts/optimize-model.mjs).
 */
export const GTR_MODEL = {
  url: '/models/gtr-nismo.glb',
  credit: {
    title: 'Nissan GTR R35 Nismo',
    author: 'DRIVER-FIRE',
    source: 'https://sketchfab.com/3d-models/nissan-gtr-r35-nismo-3ada6685647f46d99f53e3d41251d2d4',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  materials: {
    paint: ['nismo_gtr_paint'],
    rim: ['nismo_gtr_rim'],
    /** Front-seat centre inserts. */
    seats: ['generic_alcantara_red'],
    /**
     * Whole-material dashboard parts. Empty on purpose: 'nismo_gtr_misc_skin' looked like the dash
     * top edge, but it is the windscreen wipers, which must keep their factory finish.
     */
    dashboard: [] as string[],
    /** The dashboard face lives inside the shared black-alcantara cabin material (split by region). */
    dashboardSource: 'generic_alcantara_black',
    /** Steering-wheel rim grip. */
    steering: ['nismo_gtr_sw_alcantara'],
    /** Side-mirror housings live inside this shared black-plastic material (split by region). */
    mirrorSource: 'nismo_gtr_paint_plastic',
    /** Splitter, skirts, wing and diffuser all live in the shared carbon material (split by region). */
    carbonSource: 'nismo_gtr_paint_carbon',
    /** Calipers and exhaust tips live in the shared dark-metal "misc" material (split by region). */
    miscSource: 'nismo_gtr_misc',
    discs: ['nismo_gtr_disc'],
    /** Unsprung parts that stay put when the body is lowered (plus discs and calipers). */
    wheel: ['nismo_gtr_rim', 'generic_tire', 'generic_tread'],
  },
  /** Side-mirror housing region in model space (mm). */
  mirrorRegion: { minAbsX: 780, minZ: 920, maxZ: 1150, minY: -460, maxY: -230 },
  /** Dashboard face region (mm): ahead of the front seats, between the doors, below the windscreen base. */
  dashboardRegion: { maxAbsX: 700, maxY: -330, minZ: 860, maxZ: 1060 },
  /**
   * Performance-part regions (mm, model space, tested against triangle centroids).
   * Derived from a connected-component analysis of the source asset; see README "3D model".
   */
  modRegions: {
    /** Carbon front lower bumper / splitter (everything carbon ahead of the front axle line). */
    frontSplitter: { maxY: -1700 },
    /** Carbon sill extensions between the wheel arches. */
    sideSkirts: { minAbsX: 840, maxAbsY: 1100, maxZ: 300 },
    /** Carbon rear wing (plane + end plates); the centre stands are split separately. */
    rearWing: { minY: 1700, minZ: 950 },
    rearWingStands: { maxAbsX: 320, maxZ: 1140 },
    /** Carbon rear lower bumper / diffuser. */
    rearDiffuser: { minY: 1700, maxZ: 700 },
    /** Exhaust tips (two per side) at the rear, inside the diffuser cut-outs; inner/outer split at |x| = splitAbsX. */
    exhaustTips: { minAbsX: 240, maxAbsX: 790, splitAbsX: 640, minY: 2100, minZ: 260, maxZ: 435 },
    /** Calipers: outboard, low, just ahead of each disc. */
    calipers: { minAbsX: 680, maxZ: 560, front: [-1620, -1490], rear: [1180, 1290] },
  },
  /** Model space → our world space (metres, Y up, front at +X). */
  scale: 0.001,
} as const;

/** Optional replacement rim, fitted to each wheel at run time (see StarRims.tsx). */
export const STAR_RIM = {
  url: '/models/star-rim.glb',
  credit: {
    title: 'Lowpoly Car Rim',
    author: 'Serjogasan',
    source: 'https://sketchfab.com/3d-models/lowpoly-car-rim-076d1f622af7417d8bb5b5f654fa49ad',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  /** Material of the spoke face, which takes the rim finish; the other ("Black") stays dark. */
  faceMaterial: 'White',
} as const;

export type Corner = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
export const CORNERS: Corner[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
/** Model +X is the car's left; front is −Y. */
const cornerOf = (p: THREE.Vector3): Corner =>
  p.y < 0 ? (p.x > 0 ? 'frontLeft' : 'frontRight') : p.x > 0 ? 'rearLeft' : 'rearRight';

/** A group whose origin is a meaningful pivot (wheel centre, exhaust centre) in model space. */
export interface Pivot {
  group: THREE.Group;
  meshes: THREE.Mesh[];
}

export interface ModParts {
  frontSplitter: THREE.Mesh[];
  rearWing: THREE.Mesh[];
  rearWingStands: THREE.Mesh[];
  sideSkirts: THREE.Mesh[];
  rearDiffuser: THREE.Mesh[];
  /** One pivot per tip (four), at the tip's centre. */
  exhaustTips: Pivot[];
  calipers: THREE.Mesh[];
  brakeDiscs: THREE.Mesh[];
  /** One pivot per wheel at the disc centre, holding that corner's disc and caliper. */
  brakeCorners: Pivot[];
}

export interface PreparedCar {
  root: THREE.Object3D;
  paintMeshes: THREE.Mesh[];
  rimMeshes: THREE.Mesh[];
  mirrorMeshes: THREE.Mesh[];
  seatMeshes: THREE.Mesh[];
  dashboardMeshes: THREE.Mesh[];
  steeringMeshes: THREE.Mesh[];
  mods: ModParts;
  /** Factory rim bounds per wheel in model space (mm), used to fit a replacement rim. */
  rimCorners: Partial<Record<Corner, THREE.Box3>>;
  /**
   * Everything sprung (body, interior, aero, exhaust) sits in these model-space groups, so ride
   * height is one offset along model Z. Wheels, tyres, discs and calipers are outside them.
   */
  bodyGroups: THREE.Group[];
  /** Model-space group (mm, Z up) that moves with the body; procedural mod geometry is added here. */
  body: THREE.Group | null;
}

type TrianglePredicate = (centroid: THREE.Vector3) => boolean;

function materialName(mesh: THREE.Mesh) {
  return (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name;
}

/**
 * Partition an indexed geometry's triangles into buckets (first matching predicate wins;
 * unmatched triangles stay in the "rest" geometry). All share the original attributes.
 * `toModel` maps vertex positions into model space (the optimised asset stores quantised
 * positions and puts the dequantisation transform on the mesh node).
 */
function partitionTriangles(geometry: THREE.BufferGeometry, tests: TrianglePredicate[], toModel: THREE.Matrix4) {
  const index = geometry.index;
  const pos = geometry.attributes.position;
  if (!index) return null;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  const buckets: number[][] = tests.map(() => []);
  const rest: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const i0 = index.getX(i);
    const i1 = index.getX(i + 1);
    const i2 = index.getX(i + 2);
    a.fromBufferAttribute(pos, i0).applyMatrix4(toModel);
    b.fromBufferAttribute(pos, i1).applyMatrix4(toModel);
    c.fromBufferAttribute(pos, i2).applyMatrix4(toModel);
    centroid.copy(a).add(b).add(c).divideScalar(3);
    const k = tests.findIndex((t) => t(centroid));
    (k < 0 ? rest : buckets[k]).push(i0, i1, i2);
  }
  const make = (idx: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) g.setAttribute(name, attr);
    g.setIndex(idx);
    return g;
  };
  return { parts: buckets.map((idx) => (idx.length ? make(idx) : null)), rest: make(rest) };
}

/**
 * Move the triangles matching each part's predicate (first match wins) into new sibling
 * meshes named after the part. Returns the created meshes, keyed by part index.
 */
function extractParts(mesh: THREE.Mesh, parts: [string, TrianglePredicate][]) {
  mesh.updateMatrix();
  const split = partitionTriangles(
    mesh.geometry,
    parts.map(([, t]) => t),
    mesh.matrix,
  );
  const created: (THREE.Mesh | null)[] = parts.map(() => null);
  if (!split || split.parts.every((p) => !p)) return created;
  mesh.geometry = split.rest;
  split.parts.forEach((geometry, k) => {
    if (!geometry) return;
    const m = new THREE.Mesh(geometry, mesh.material);
    m.name = parts[k][0];
    m.position.copy(mesh.position);
    m.quaternion.copy(mesh.quaternion);
    m.scale.copy(mesh.scale);
    m.castShadow = true;
    m.receiveShadow = true;
    mesh.parent?.add(m);
    created[k] = m;
  });
  return created;
}

const present = (list: (THREE.Mesh | null)[]) => list.filter((m): m is THREE.Mesh => !!m);

/** Bounds of meshes' indexed triangles in model space (split meshes share the full vertex buffer). */
export function modelBounds(meshes: THREE.Mesh[]) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const mesh of meshes) {
    mesh.updateMatrix();
    const pos = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    if (!index) continue;
    for (let i = 0; i < index.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, index.getX(i)).applyMatrix4(mesh.matrix));
  }
  return box;
}

/** Mean of a mesh's referenced vertices in model space. */
function vertexMean(meshes: THREE.Mesh[]) {
  const sum = new THREE.Vector3();
  const v = new THREE.Vector3();
  let n = 0;
  for (const mesh of meshes) {
    mesh.updateMatrix();
    const pos = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    if (!index) continue;
    for (let i = 0; i < index.count; i++, n++) sum.add(v.fromBufferAttribute(pos, index.getX(i)).applyMatrix4(mesh.matrix));
  }
  return n ? sum.divideScalar(n) : sum;
}

/** Re-parent meshes under a group placed at `centre` (model space) without moving them. */
function makePivot(name: string, meshes: THREE.Mesh[], centre: THREE.Vector3): Pivot | null {
  const parent = meshes[0]?.parent;
  if (!parent) return null;
  const group = new THREE.Group();
  group.name = name;
  group.position.copy(centre);
  parent.add(group);
  for (const m of meshes) {
    m.position.sub(centre);
    group.add(m);
  }
  return { group, meshes };
}

const has = (list: readonly string[], name: string) => list.includes(name);

/**
 * Clone the cached GLTF scene and prepare it for configuration: find the configurable
 * meshes, split the mirror housings, dashboard face and performance parts into their own
 * meshes, group the sprung body for ride height, enable shadows.
 * Works on a clone so the loader cache is never mutated (cloned meshes share geometry
 * with the cache, but splitting only assigns new geometries to the clones).
 */
export function prepareGtrScene(source: THREE.Object3D): PreparedCar {
  const root = source.clone(true);
  root.name = PART.vehicle;
  const mods: ModParts = {
    frontSplitter: [],
    rearWing: [],
    rearWingStands: [],
    sideSkirts: [],
    rearDiffuser: [],
    exhaustTips: [],
    calipers: [],
    brakeDiscs: [],
    brakeCorners: [],
  };
  const car: PreparedCar = {
    root,
    paintMeshes: [],
    rimMeshes: [],
    mirrorMeshes: [],
    seatMeshes: [],
    dashboardMeshes: [],
    steeringMeshes: [],
    mods,
    rimCorners: {},
    bodyGroups: [],
    body: null,
  };
  const M = GTR_MODEL.materials;
  const mr = GTR_MODEL.mirrorRegion;
  const dr = GTR_MODEL.dashboardRegion;
  const R = GTR_MODEL.modRegions;
  const t = R.exhaustTips;

  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  const TIPS = ['leftOuter', 'leftInner', 'rightInner', 'rightOuter'] as const;
  const tips: Record<(typeof TIPS)[number], THREE.Mesh[]> = { leftOuter: [], leftInner: [], rightInner: [], rightOuter: [] };
  const tipOf = (p: THREE.Vector3) =>
    p.x > 0 ? (p.x > t.splitAbsX ? 'leftOuter' : 'leftInner') : -p.x > t.splitAbsX ? 'rightOuter' : 'rightInner';
  const discs: Record<Corner, THREE.Mesh[]> = { frontLeft: [], frontRight: [], rearLeft: [], rearRight: [] };
  const calipers: Record<Corner, THREE.Mesh[]> = { frontLeft: [], frontRight: [], rearLeft: [], rearRight: [] };
  const wheelObjects = new Set<THREE.Object3D>();

  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const name = materialName(mesh);
    if (has(M.wheel, name)) wheelObjects.add(mesh);
    if (has(M.paint, name)) {
      mesh.name = PART.mainPaint;
      car.paintMeshes.push(mesh);
    } else if (has(M.rim, name)) {
      mesh.name = PART.wheels;
      car.rimMeshes.push(mesh);
    } else if (has(M.seats, name)) {
      mesh.name = PART.seats;
      car.seatMeshes.push(mesh);
    } else if (has(M.dashboard, name)) {
      mesh.name = PART.dashboard;
      car.dashboardMeshes.push(mesh);
    } else if (has(M.steering, name)) {
      mesh.name = PART.steering;
      car.steeringMeshes.push(mesh);
    } else if (name === M.dashboardSource) {
      car.dashboardMeshes.push(
        ...present(
          extractParts(mesh, [
            [PART.dashboard, (p) => Math.abs(p.x) < dr.maxAbsX && p.y < dr.maxY && p.z > dr.minZ && p.z < dr.maxZ],
          ]),
        ),
      );
    } else if (name === M.mirrorSource) {
      const inMirror = (p: THREE.Vector3) =>
        Math.abs(p.x) > mr.minAbsX && p.z > mr.minZ && p.z < mr.maxZ && p.y > mr.minY && p.y < mr.maxY;
      car.mirrorMeshes.push(
        ...present(
          extractParts(mesh, [
            [PART.leftMirror, (p) => inMirror(p) && p.x > 0],
            [PART.rightMirror, (p) => inMirror(p) && p.x < 0],
          ]),
        ),
      );
    } else if (name === M.carbonSource) {
      const [splitter, skirts, stands, wing, diffuser] = extractParts(mesh, [
        [PART.frontSplitter, (p) => p.y < R.frontSplitter.maxY],
        [
          PART.sideSkirts,
          (p) => Math.abs(p.x) > R.sideSkirts.minAbsX && Math.abs(p.y) < R.sideSkirts.maxAbsY && p.z < R.sideSkirts.maxZ,
        ],
        [
          PART.rearWingStands,
          (p) =>
            p.y > R.rearWing.minY &&
            p.z > R.rearWing.minZ &&
            Math.abs(p.x) < R.rearWingStands.maxAbsX &&
            p.z < R.rearWingStands.maxZ,
        ],
        [PART.rearWing, (p) => p.y > R.rearWing.minY && p.z > R.rearWing.minZ],
        [PART.rearDiffuser, (p) => p.y > R.rearDiffuser.minY && p.z < R.rearDiffuser.maxZ],
      ]);
      if (splitter) mods.frontSplitter.push(splitter);
      if (skirts) mods.sideSkirts.push(skirts);
      if (stands) mods.rearWingStands.push(stands);
      if (wing) mods.rearWing.push(wing);
      if (diffuser) mods.rearDiffuser.push(diffuser);
    } else if (name === M.miscSource) {
      const inTips = (p: THREE.Vector3) =>
        Math.abs(p.x) > t.minAbsX && Math.abs(p.x) < t.maxAbsX && p.y > t.minY && p.z > t.minZ && p.z < t.maxZ;
      const c = R.calipers;
      const inCaliper = (p: THREE.Vector3) =>
        Math.abs(p.x) > c.minAbsX &&
        p.z < c.maxZ &&
        ((p.y > c.front[0] && p.y < c.front[1]) || (p.y > c.rear[0] && p.y < c.rear[1]));
      const created = extractParts(mesh, [
        ...TIPS.map((tip): [string, TrianglePredicate] => [PART.exhaustTips, (p) => inTips(p) && tipOf(p) === tip]),
        ...CORNERS.map((corner): [string, TrianglePredicate] => [
          PART.calipers,
          (p) => inCaliper(p) && cornerOf(p) === corner,
        ]),
      ]);
      TIPS.forEach((tip, k) => {
        const m = created[k];
        if (m) tips[tip].push(m);
      });
      CORNERS.forEach((corner, k) => {
        const m = created[TIPS.length + k];
        if (m) calipers[corner].push(m);
      });
    } else if (has(M.discs, name)) {
      const created = extractParts(
        mesh,
        CORNERS.map((corner): [string, TrianglePredicate] => [PART.brakeDiscs, (p) => cornerOf(p) === corner]),
      );
      CORNERS.forEach((corner, k) => {
        const m = created[k];
        if (m) discs[corner].push(m);
      });
    }
  }

  // Exhaust tips: one pivot per tip at its centre (vertex mean: robust to a few stray long triangles).
  for (const tip of TIPS) {
    if (!tips[tip].length) continue;
    const pivot = makePivot(`${PART.exhaustTips}_${tip}`, tips[tip], vertexMean(tips[tip]));
    if (pivot) mods.exhaustTips.push(pivot);
  }

  // Brakes: one pivot per wheel at the disc centre, so a bigger kit scales around the hub.
  for (const corner of CORNERS) {
    mods.brakeDiscs.push(...discs[corner]);
    mods.calipers.push(...calipers[corner]);
    if (!discs[corner].length) continue;
    const pivot = makePivot(
      `${PART.brakeCorner}_${corner}`,
      [...discs[corner], ...calipers[corner]],
      modelBounds(discs[corner]).getCenter(new THREE.Vector3()),
    );
    if (pivot) {
      mods.brakeCorners.push(pivot);
      wheelObjects.add(pivot.group);
    }
  }
  // Calipers without a matching disc still have to stay with the wheels.
  for (const m of mods.calipers) if (m.parent?.name.startsWith(PART.brakeCorner) !== true) wheelObjects.add(m);

  // Ride height: move every sprung child of each model-space node into a "body" group.
  const parents = new Set<THREE.Object3D>();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.parent && !o.parent.name.startsWith(PART.brakeCorner) && !o.parent.name.startsWith(PART.exhaustTips))
      parents.add(o.parent);
  });
  for (const parent of parents) {
    const sprung = parent.children.filter((o) => !wheelObjects.has(o));
    if (!sprung.length) continue;
    const group = new THREE.Group();
    group.name = PART.bodyGroup;
    parent.add(group);
    for (const o of sprung) group.add(o);
    car.bodyGroups.push(group);
  }
  car.body = car.bodyGroups[0] ?? null;

  // Factory rim bounds per wheel (the asset merges all four rims into one mesh).
  const v = new THREE.Vector3();
  for (const mesh of car.rimMeshes) {
    mesh.updateMatrix();
    const pos = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    if (!index) continue;
    for (let i = 0; i < index.count; i++) {
      v.fromBufferAttribute(pos, index.getX(i)).applyMatrix4(mesh.matrix);
      (car.rimCorners[cornerOf(v)] ??= new THREE.Box3()).expandByPoint(v);
    }
  }

  return car;
}
