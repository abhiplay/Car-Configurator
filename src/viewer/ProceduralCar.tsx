import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Selections, Vehicle } from '../domain/types';
import { RENDERED_COMPONENTS } from './modifications';
import { PART } from './partNames';
import { useCarMaterials } from './useCarMaterials';
import { useViewerStore } from './viewerStore';
import { Wheel, WHEEL_RADIUS } from './Wheel';

/**
 * PLACEHOLDER vehicle built from primitives so the configurator works end to end
 * without a licensed model. Node names follow ./partNames so a production GLB can
 * replace this component without changing anything outside the viewer.
 */

const WHEELBASE_HALF = 1.42;
const TRACK_HALF = 0.8;
const BODY_WIDTH = 1.5; // extrude depth; rounded bevel adds ~0.4

/**
 * Narrowing toward the top (tumblehome). Must stay *linear* in x/y: an affine
 * taper keeps the flat side panels planar, so they shade cleanly.
 */
const linearTaper = (y0: number, y1: number, amount: number) => (_x: number, y: number) =>
  1 - (amount * (y - y0)) / (y1 - y0);

/** Extrude a side profile across the car's width, centre it, taper it in plan/front view, smooth it. */
function extrudeProfile(
  points: [number, number][],
  width: number,
  bevel: { thickness: number; size: number },
  taper: (x: number, y: number) => number,
  arches?: { x: number; r: number }[],
) {
  const shape = new THREE.Shape();
  if (arches) {
    // Bottom edge runs rear → front with arches cut over each wheel, then the upper profile returns.
    const sill = points[0][1];
    shape.moveTo(points[0][0], sill);
    for (const a of arches) {
      shape.lineTo(a.x - a.r, sill);
      shape.lineTo(a.x - a.r, WHEEL_RADIUS);
      shape.absarc(a.x, WHEEL_RADIUS, a.r, Math.PI, 0, true);
      shape.lineTo(a.x + a.r, sill);
    }
    for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  } else {
    shape.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  }
  shape.closePath();

  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel.thickness,
    bevelSize: bevel.size,
    bevelSegments: 8,
    curveSegments: 28,
  });
  g.translate(0, 0, -width / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) * taper(x, y));
  }
  // Smooth across the rounded bevels, keep the profile's hard creases.
  g = toCreasedNormals(g, 0.6);

  return g;
}

function useBodyGeometries() {
  return useMemo(() => {
    const arches = [
      { x: -WHEELBASE_HALF, r: 0.41 },
      { x: WHEELBASE_HALF, r: 0.41 },
    ];
    // Side profile, front at +X. First point = rear sill; the rest trace the upper body front → rear.
    const body = extrudeProfile(
      [
        [-2.18, 0.24],
        [2.12, 0.24],
        [2.3, 0.3],
        [2.38, 0.42],
        [2.36, 0.56],
        [2.22, 0.7],
        [1.85, 0.83],
        [1.2, 0.93],
        [0.4, 0.97],
        [-0.8, 0.99],
        [-1.7, 0.98],
        [-2.2, 0.93],
        [-2.34, 0.8],
        [-2.36, 0.52],
        [-2.3, 0.32],
      ],
      BODY_WIDTH,
      { thickness: 0.2, size: 0.08 },
      linearTaper(0.24, 0.99, 0.1),
      arches,
    );

    const cabinTaper = linearTaper(0.86, 1.35, 0.3);
    const cabin = extrudeProfile(
      [
        [-1.95, 0.86],
        [1.25, 0.86],
        [1.12, 0.9],
        [0.25, 1.33],
        [-0.55, 1.35],
        [-1.0, 1.24],
        [-1.95, 0.93],
      ],
      1.1,
      { thickness: 0.15, size: 0.05 },
      cabinTaper,
    );

    // Painted roof skin sitting just proud of the glass canopy.
    const roof = extrudeProfile(
      [
        [-0.95, 1.235],
        [-0.55, 1.343],
        [0.22, 1.338],
        [0.48, 1.24],
        [0.4, 1.23],
        [0.2, 1.31],
        [-0.52, 1.316],
        [-0.88, 1.22],
      ],
      1.1,
      { thickness: 0.16, size: 0.04 },
      (x, y) => cabinTaper(x, y) * 1.01,
    );
    return { body, cabin, roof };
  }, []);
}

const trimMaterial = new THREE.MeshStandardMaterial({ color: '#121314', roughness: 0.55, metalness: 0.2 });
const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: '#0a0c10',
  metalness: 0.3,
  roughness: 0.04,
  clearcoat: 1,
  clearcoatRoughness: 0.02,
});
const headlightMaterial = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  emissive: '#e8f1ff',
  emissiveIntensity: 1.4,
});
const taillightMaterial = new THREE.MeshStandardMaterial({
  color: '#5a0408',
  emissive: '#ff1a1a',
  emissiveIntensity: 1.2,
});
const accentMaterial = new THREE.MeshStandardMaterial({ color: '#c3121b', roughness: 0.4 });

interface Props {
  vehicle: Vehicle;
  selections: Selections;
}

export function ProceduralCar({ vehicle, selections }: Props) {
  const { body, cabin, roof } = useBodyGeometries();

  const { paint, rim: rimMaterial, mirror: mirrorMaterial, wheelStyle } = useCarMaterials(vehicle, selections);
  const wheelY = WHEEL_RADIUS;

  // The placeholder car does not model performance parts: say so rather than pretend.
  const setMissing = useViewerStore((s) => s.setMissingComponents);
  useEffect(() => {
    setMissing(RENDERED_COMPONENTS);
    return () => setMissing([]);
  }, [setMissing]);

  return (
    <group name={PART.vehicle}>
      <group name={PART.body}>
        <mesh name={PART.mainPaint} geometry={body} material={paint} castShadow receiveShadow />
        <mesh name={PART.roof} geometry={roof} material={paint} castShadow />
        <mesh name={PART.glass} geometry={cabin} material={glassMaterial} castShadow />

        <group name={PART.bumpers}>
          {/* Front splitter, side skirts, rear diffuser */}
          <mesh material={trimMaterial} position={[2.2, 0.2, 0]}>
            <boxGeometry args={[0.34, 0.04, 1.6]} />
          </mesh>
          <mesh material={accentMaterial} position={[2.23, 0.175, 0]}>
            <boxGeometry args={[0.3, 0.012, 1.58]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} material={trimMaterial} position={[0, 0.235, s * 0.9]}>
              <boxGeometry args={[1.9, 0.07, 0.05]} />
            </mesh>
          ))}
          <mesh material={trimMaterial} position={[-2.28, 0.3, 0]}>
            <boxGeometry args={[0.22, 0.14, 1.5]} />
          </mesh>
          {/* Grille */}
          <mesh material={trimMaterial} position={[2.4, 0.42, 0]} rotation={[0, 0, -0.25]}>
            <boxGeometry args={[0.05, 0.18, 0.7]} />
          </mesh>
        </group>

        {/* Lights */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh
              material={headlightMaterial}
              position={[2.305, 0.645, s * 0.55]}
              rotation={[0, 0, 0.79]}
            >
              <boxGeometry args={[0.035, 0.11, 0.34]} />
            </mesh>
            <mesh material={taillightMaterial} position={[-2.37, 0.76, s * 0.56]}>
              <cylinderGeometry args={[0.07, 0.07, 0.05, 24]} />
            </mesh>
          </group>
        ))}
        {[-1, 1].map((s) => (
          <mesh
            key={`tl-${s}`}
            material={taillightMaterial}
            position={[-2.375, 0.76, s * 0.36]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.065, 0.065, 0.05, 24]} />
          </mesh>
        ))}

        {/* Rear wing */}
        <group position={[-2.05, 0, 0]}>
          {[-1, 1].map((s) => (
            <mesh key={s} material={trimMaterial} position={[0, 1.02, s * 0.5]}>
              <boxGeometry args={[0.12, 0.18, 0.03]} />
            </mesh>
          ))}
          <mesh material={trimMaterial} position={[0, 1.12, 0]} rotation={[0, 0, 0.08]} castShadow>
            <boxGeometry args={[0.36, 0.03, 1.74]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={`ep-${s}`} material={trimMaterial} position={[0, 1.1, s * 0.88]}>
              <boxGeometry args={[0.42, 0.14, 0.02]} />
            </mesh>
          ))}
        </group>
      </group>

      <group name={PART.mirrors}>
        {([
          [PART.leftMirror, -1],
          [PART.rightMirror, 1],
        ] as const).map(([name, s]) => (
          <group key={name} name={name} position={[0.98, 0.98, s * 0.84]}>
            <mesh material={trimMaterial} position={[0, -0.02, -s * 0.07]} rotation={[0.3 * s, 0, 0]}>
              <boxGeometry args={[0.06, 0.03, 0.14]} />
            </mesh>
            <mesh material={mirrorMaterial} position={[0, 0.02, s * 0.05]} scale={[0.1, 0.075, 0.13]} castShadow>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
          </group>
        ))}
      </group>

      <group name={PART.wheels}>
        <Wheel name={PART.wheel.frontLeft} position={[WHEELBASE_HALF, wheelY, -TRACK_HALF]} side={-1} front style={wheelStyle} rimMaterial={rimMaterial} />
        <Wheel name={PART.wheel.frontRight} position={[WHEELBASE_HALF, wheelY, TRACK_HALF]} side={1} front style={wheelStyle} rimMaterial={rimMaterial} />
        <Wheel name={PART.wheel.rearLeft} position={[-WHEELBASE_HALF, wheelY, -TRACK_HALF]} side={-1} front={false} style={wheelStyle} rimMaterial={rimMaterial} />
        <Wheel name={PART.wheel.rearRight} position={[-WHEELBASE_HALF, wheelY, TRACK_HALF]} side={1} front={false} style={wheelStyle} rimMaterial={rimMaterial} />
      </group>
    </group>
  );
}
