import * as THREE from 'three';
import { PART } from './partNames';

/**
 * Bindings between the supplied GT-R GLB and the configurator.
 *
 * Source: "Nissan GTR R35 Nismo" by DRIVER-FIRE (Sketchfab), CC BY 4.0 — attribution
 * is shown in the UI. The asset was merged by material on export, so parts are
 * identified by material name, not node name. Units are millimetres, Z up, front at −Y.
 * The served file is produced by `npm run optimize:model` (see scripts/optimize-model.mjs).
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
    /** Dashboard top edge. */
    dashboard: ['nismo_gtr_misc_skin'],
    /** The dashboard face lives inside the shared black-alcantara cabin material (split by region). */
    dashboardSource: 'generic_alcantara_black',
    /** Steering-wheel rim grip. */
    steering: ['nismo_gtr_sw_alcantara'],
    /** Side-mirror housings live inside this shared black-plastic material (split by region). */
    mirrorSource: 'nismo_gtr_paint_plastic',
  },
  /** Side-mirror housing region in model space (mm). */
  mirrorRegion: { minAbsX: 780, minZ: 920, maxZ: 1150, minY: -460, maxY: -230 },
  /** Dashboard face region (mm): ahead of the front seats, between the doors, below the windscreen base. */
  dashboardRegion: { maxAbsX: 700, maxY: -330, minZ: 860, maxZ: 1060 },
  /** Model space → our world space (metres, Y up, front at +X). */
  scale: 0.001,
} as const;

export interface PreparedCar {
  root: THREE.Object3D;
  paintMeshes: THREE.Mesh[];
  rimMeshes: THREE.Mesh[];
  mirrorMeshes: THREE.Mesh[];
  seatMeshes: THREE.Mesh[];
  dashboardMeshes: THREE.Mesh[];
  steeringMeshes: THREE.Mesh[];
}

type TrianglePredicate = (centroid: THREE.Vector3) => boolean;

function materialName(mesh: THREE.Mesh) {
  return (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name;
}

/**
 * Split an indexed geometry's triangles into two new geometries sharing the original attributes.
 * `toModel` maps vertex positions into model space (the optimised asset stores quantised
 * positions and puts the dequantisation transform on the mesh node).
 */
function splitTriangles(geometry: THREE.BufferGeometry, inside: TrianglePredicate, toModel: THREE.Matrix4) {
  const index = geometry.index;
  const pos = geometry.attributes.position;
  if (!index) return null;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  const insideIdx: number[] = [];
  const outsideIdx: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const i0 = index.getX(i);
    const i1 = index.getX(i + 1);
    const i2 = index.getX(i + 2);
    a.fromBufferAttribute(pos, i0).applyMatrix4(toModel);
    b.fromBufferAttribute(pos, i1).applyMatrix4(toModel);
    c.fromBufferAttribute(pos, i2).applyMatrix4(toModel);
    centroid.copy(a).add(b).add(c).divideScalar(3);
    (inside(centroid) ? insideIdx : outsideIdx).push(i0, i1, i2);
  }
  const make = (idx: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) g.setAttribute(name, attr);
    g.setIndex(idx);
    return g;
  };
  return { inside: make(insideIdx), outside: make(outsideIdx), insideCount: insideIdx.length / 3 };
}

/** Move the matching triangles of `mesh` into new sibling meshes (one per entry in `parts`). */
function extractParts(mesh: THREE.Mesh, region: TrianglePredicate, parts: [string, TrianglePredicate][]) {
  mesh.updateMatrix();
  const split = splitTriangles(mesh.geometry, region, mesh.matrix);
  if (!split || split.insideCount === 0) return [];
  mesh.geometry = split.outside;
  const created: THREE.Mesh[] = [];
  for (const [name, test] of parts) {
    const part = splitTriangles(split.inside, test, mesh.matrix);
    if (!part || part.insideCount === 0) continue;
    const m = new THREE.Mesh(part.inside, mesh.material);
    m.name = name;
    m.position.copy(mesh.position);
    m.quaternion.copy(mesh.quaternion);
    m.scale.copy(mesh.scale);
    m.castShadow = true;
    m.receiveShadow = true;
    mesh.parent?.add(m);
    created.push(m);
  }
  return created;
}

const has = (list: readonly string[], name: string) => list.includes(name);

/**
 * Clone the cached GLTF scene and prepare it for configuration: find the configurable
 * meshes, split the mirror housings and dashboard face into their own meshes, enable shadows.
 * Works on a clone so the loader cache is never mutated.
 */
export function prepareGtrScene(source: THREE.Object3D): PreparedCar {
  const root = source.clone(true);
  root.name = PART.vehicle;
  const car: PreparedCar = {
    root,
    paintMeshes: [],
    rimMeshes: [],
    mirrorMeshes: [],
    seatMeshes: [],
    dashboardMeshes: [],
    steeringMeshes: [],
  };
  const M = GTR_MODEL.materials;
  const mr = GTR_MODEL.mirrorRegion;
  const dr = GTR_MODEL.dashboardRegion;

  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const name = materialName(mesh);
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
        ...extractParts(mesh, (p) => Math.abs(p.x) < dr.maxAbsX && p.y < dr.maxY && p.z > dr.minZ && p.z < dr.maxZ, [
          [PART.dashboard, () => true],
        ]),
      );
    } else if (name === M.mirrorSource) {
      // Model +X is the car's left.
      car.mirrorMeshes.push(
        ...extractParts(
          mesh,
          (p) => Math.abs(p.x) > mr.minAbsX && p.z > mr.minZ && p.z < mr.maxZ && p.y > mr.minY && p.y < mr.maxY,
          [
            [PART.leftMirror, (p) => p.x > 0],
            [PART.rightMirror, (p) => p.x < 0],
          ],
        ),
      );
    }
  }

  return car;
}
