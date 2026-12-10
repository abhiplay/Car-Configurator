import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getOption } from '../domain/catalogue';
import type { Selections, Vehicle } from '../domain/types';
import { applyInterior, applyPaint, createMirrorFinishMaterial } from './materials';

/**
 * The configurable materials, shared by every vehicle renderer (GLB or placeholder).
 * Each material instance lives for the whole scene; selections only mutate its
 * parameters, so a change never reloads geometry or the scene.
 */
export function useCarMaterials(vehicle: Vehicle, selections: Selections) {
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial(), []);
  const rim = useMemo(() => new THREE.MeshPhysicalMaterial({ clearcoat: 0.6 }), []);
  const mirrorFinishes = useMemo(
    () => ({
      'carbon-fibre': createMirrorFinishMaterial('carbon-fibre'),
      'gloss-black': createMirrorFinishMaterial('gloss-black'),
    }),
    [],
  );

  const seats = useInteriorMaterial(vehicle, selections.seats);
  const dashboard = useInteriorMaterial(vehicle, selections.dashboard);
  const steering = useInteriorMaterial(vehicle, selections.steering);

  const paintOption = getOption(vehicle, selections.paint);
  const wheelOption = getOption(vehicle, selections.wheels);
  const mirrorOption = getOption(vehicle, selections.mirrors);
  const paintVisual = paintOption?.visual.kind === 'paint' ? paintOption.visual : null;
  const wheelVisual = wheelOption?.visual.kind === 'wheel' ? wheelOption.visual : null;
  const mirrorVisual = mirrorOption?.visual.kind === 'mirror' ? mirrorOption.visual : null;

  useEffect(() => {
    if (paintVisual) applyPaint(paint, paintVisual.color, paintVisual.finish);
  }, [paint, paintVisual]);

  useEffect(() => {
    if (!wheelVisual) return;
    // Three.js materials are mutable by design; this is the intended update path.
    rim.color.set(wheelVisual.rimColor);
    rim.metalness = wheelVisual.metalness;
    rim.roughness = wheelVisual.roughness;
    rim.needsUpdate = true;
  }, [rim, wheelVisual]);

  const mirror: THREE.Material =
    !mirrorVisual || mirrorVisual.finish === 'body-colour' ? paint : mirrorFinishes[mirrorVisual.finish];

  return { paint, rim, mirror, seats, dashboard, steering, wheelStyle: wheelVisual?.style ?? 'six-spoke' };
}

/** One long-lived material per interior category, updated in place on selection. */
function useInteriorMaterial(vehicle: Vehicle, optionId: string) {
  const material = useMemo(() => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide }), []);
  const option = getOption(vehicle, optionId);
  const visual = option?.visual.kind === 'interior' ? option.visual : null;
  useEffect(() => {
    if (visual) applyInterior(material, visual.color, visual.surface);
  }, [material, visual]);
  return material;
}
