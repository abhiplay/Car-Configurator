import { useLoader } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CORNERS, STAR_RIM, type PreparedCar } from './gtrModel';
import { useViewerStore } from './viewerStore';

const extendLoader = (loader: GLTFLoader) => {
  loader.setMeshoptDecoder(MeshoptDecoder);
};

export function preloadStarRim() {
  useLoader.preload(GLTFLoader, STAR_RIM.url, extendLoader);
}

interface RimTemplate {
  /** Rim centred on its axle, outer face towards +X, in the asset's own units. */
  object: THREE.Group;
  diameter: number;
  depth: number;
  normalMap: THREE.Texture | null;
}

/** Centre the rim and turn it so its axle runs along X with the spoke face at +X. */
function buildTemplate(scene: THREE.Object3D): RimTemplate {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());

  // The thinnest extent is the axle.
  const dims = [size.x, size.y, size.z];
  const axis = dims.indexOf(Math.min(...dims));
  const diameter = Math.max(...dims.filter((_, i) => i !== axis));

  // The spoke face sits towards the end of the axle where the face material is.
  let normalMap: THREE.Texture | null = null;
  const faceBox = new THREE.Box3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat.name === STAR_RIM.faceMaterial) {
      faceBox.expandByObject(mesh);
      normalMap = mat.normalMap;
    }
  });
  const faceSign = faceBox.isEmpty() ? 1 : Math.sign(faceBox.getCenter(new THREE.Vector3()).getComponent(axis) - centre.getComponent(axis)) || 1;

  root.position.sub(centre);
  const holder = new THREE.Group();
  holder.add(root);
  const axle = new THREE.Vector3().setComponent(axis, faceSign);
  holder.quaternion.setFromUnitVectors(axle, new THREE.Vector3(1, 0, 0));
  const object = new THREE.Group();
  object.add(holder);
  return { object, diameter, depth: size.getComponent(axis), normalMap };
}

interface Props {
  car: PreparedCar;
  color: string;
  metalness: number;
  roughness: number;
}

/**
 * Replaces the GT-R's factory rims with the star rim model, fitted to each wheel:
 * scaled to the factory rim's diameter, flush with its outer face, facing outward.
 * The rims sit with the wheels (outside the body group), so ride height leaves them on the tyres.
 */
export function StarRims({ car, color, metalness, roughness }: Props) {
  const gltf = useLoader(GLTFLoader, STAR_RIM.url, extendLoader);
  const template = useMemo(() => buildTemplate(gltf.scene), [gltf.scene]);
  const face = useMemo(
    () => new THREE.MeshPhysicalMaterial({ clearcoat: 0.6, normalMap: template.normalMap, side: THREE.DoubleSide }),
    [template],
  );

  useEffect(() => {
    face.color.set(color);
    face.metalness = metalness;
    face.roughness = roughness;
    face.needsUpdate = true;
  }, [face, color, metalness, roughness]);

  useLayoutEffect(() => {
    const parent = car.rimMeshes[0]?.parent;
    if (!parent) return;
    const rims: THREE.Object3D[] = [];
    for (const corner of CORNERS) {
      const bounds = car.rimCorners[corner];
      if (!bounds) continue;
      const size = bounds.getSize(new THREE.Vector3());
      const centre = bounds.getCenter(new THREE.Vector3());
      const left = corner.endsWith('Left'); // model +X is the car's left
      const scale = Math.max(size.y, size.z) / template.diameter;
      // Keep the dish inside the factory rim's width so it clears the brakes.
      const depthScale = Math.min(scale, (size.x * 0.95) / template.depth);
      const depth = template.depth * depthScale;

      const rim = new THREE.Group();
      rim.name = `Star_Rim_${corner}`;
      rim.position.set(left ? bounds.max.x - depth / 2 : bounds.min.x + depth / 2, centre.y, centre.z);
      // Right-hand rims are turned around the vertical (model Z), not mirrored, so normals stay correct.
      if (!left) rim.rotation.z = Math.PI;
      rim.scale.set(depthScale, scale, scale);
      const clone = template.object.clone(true);
      clone.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh.material as THREE.Material).name === STAR_RIM.faceMaterial) mesh.material = face;
      });
      rim.add(clone);
      parent.add(rim);
      rims.push(rim);
    }
    if (!rims.length) return;
    car.rimMeshes.forEach((m) => (m.visible = false));
    // The rim model can arrive after the selection changed: tell photo mode to rebuild its scene.
    useViewerStore.getState().bumpSceneVersion();
    return () => {
      rims.forEach((r) => r.removeFromParent());
      car.rimMeshes.forEach((m) => (m.visible = true));
      useViewerStore.getState().bumpSceneVersion();
    };
  }, [car, template, face]);

  return null;
}
