import { useLoader } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { getOption } from '../domain/catalogue';
import type { Selections, Vehicle } from '../domain/types';
import { useConfigStore } from '../state/configStore';
import { GTR_MODEL, prepareGtrScene } from './gtrModel';
import { useModifications } from './modifications';
import { StarRims } from './StarRims';
import { useCarMaterials } from './useCarMaterials';
import { ViewerErrorBoundary } from './ViewerErrorBoundary';

/** The optimised model uses EXT_meshopt_compression; the decoder ships with three (no CDN). */
const extendLoader = (loader: GLTFLoader) => {
  loader.setMeshoptDecoder(MeshoptDecoder);
};

export function preloadGtrModel() {
  useLoader.preload(GLTFLoader, GTR_MODEL.url, extendLoader);
}

interface Props {
  vehicle: Vehicle;
  selections: Selections;
  onReady?: () => void;
}

/**
 * The supplied GT-R GLB with paint, rims, mirrors, seats, dashboard and steering wheel bound to
 * our materials, plus the performance modifications (see ./modifications).
 */
export function GlbCar({ vehicle, selections, onReady }: Props) {
  const gltf = useLoader(GLTFLoader, GTR_MODEL.url, extendLoader);
  const car = useMemo(() => prepareGtrScene(gltf.scene), [gltf.scene]);
  const { paint, rim, mirror, seats, dashboard, steering } = useCarMaterials(vehicle, selections);
  const notify = useConfigStore((s) => s.notify);
  const wheel = getOption(vehicle, selections.wheels)?.visual;
  const starRim = wheel?.kind === 'wheel' && wheel.style === 'star' ? wheel : null;
  useModifications(car, vehicle, selections);

  // Keep the asset's paint texture detail (panel shading, decals) under our configurable colour.
  useLayoutEffect(() => {
    const original = car.paintMeshes[0]?.material as THREE.MeshStandardMaterial | undefined;
    if (original?.map && !paint.map) {
      paint.map = original.map;
      paint.needsUpdate = true;
    }
    car.paintMeshes.forEach((m) => (m.material = paint));
  }, [car, paint]);

  // Rims: the asset's dark diffuse texture would mask the finish colour, so it is not reused.
  useLayoutEffect(() => {
    car.rimMeshes.forEach((m) => (m.material = rim));
  }, [car, rim]);

  useLayoutEffect(() => {
    car.mirrorMeshes.forEach((m) => (m.material = mirror));
  }, [car, mirror]);

  useLayoutEffect(() => {
    car.seatMeshes.forEach((m) => (m.material = seats));
    car.dashboardMeshes.forEach((m) => (m.material = dashboard));
    car.steeringMeshes.forEach((m) => (m.material = steering));
  }, [car, seats, dashboard, steering]);

  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);

  return (
    <>
      <primitive object={car.root} rotation-y={Math.PI / 2} scale={GTR_MODEL.scale} />
      {/* Separate model with its own boundary: if it fails, the factory rims simply stay. */}
      {starRim && (
        <ViewerErrorBoundary
          label="Star rim model failed"
          onError={() => notify('warning', 'The Star Alloy rim model could not be loaded, so the factory rims are shown.')}
        >
          <Suspense fallback={null}>
            <StarRims car={car} color={starRim.rimColor} metalness={starRim.metalness} roughness={starRim.roughness} />
          </Suspense>
        </ViewerErrorBoundary>
      )}
    </>
  );
}
