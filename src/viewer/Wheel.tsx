import { useMemo } from 'react';
import * as THREE from 'three';
import type { WheelStyle } from '../domain/types';

export const WHEEL_RADIUS = 0.36;
const RIM_RADIUS = 0.25;
const OUTER_FACE = 0.1;

const SPOKES: Record<WheelStyle, { count: number; width: number; depth: number; twin: boolean }> = {
  'five-spoke': { count: 5, width: 0.075, depth: 0.045, twin: false },
  'ten-spoke': { count: 10, width: 0.03, depth: 0.04, twin: false },
  'six-spoke': { count: 6, width: 0.035, depth: 0.05, twin: true },
  // Placeholder car only; the GLB car shows the real star rim model.
  star: { count: 5, width: 0.06, depth: 0.05, twin: false },
};

/** Rounded tyre profile, lathed around the axle. */
function useTyreGeometry() {
  return useMemo(() => {
    const pts = [
      [0.25, -0.125],
      [0.33, -0.135],
      [0.352, -0.115],
      [0.36, -0.06],
      [0.362, 0],
      [0.36, 0.06],
      [0.352, 0.115],
      [0.33, 0.135],
      [0.25, 0.125],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 48);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
}

const tyreMaterial = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 });
const discMaterial = new THREE.MeshStandardMaterial({ color: '#6d6f73', metalness: 0.8, roughness: 0.45 });
const caliperMaterial = new THREE.MeshStandardMaterial({ color: '#c4471c', roughness: 0.4 });
const hubMaterial = new THREE.MeshStandardMaterial({ color: '#222326', metalness: 0.6, roughness: 0.4 });

interface WheelProps {
  name: string;
  position: [number, number, number];
  /** -1 for the car's left side (negative Z) so the rim face points outward. */
  side: 1 | -1;
  style: WheelStyle;
  /** One shared rim material for all four wheels — they always update together. */
  rimMaterial: THREE.Material;
  /** Calipers sit forward on front wheels, rearward on rear wheels. */
  front: boolean;
}

export function Wheel({ name, position, side, style, rimMaterial, front }: WheelProps) {
  const tyre = useTyreGeometry();
  const spec = SPOKES[style];
  const spokeLength = RIM_RADIUS - 0.06;

  const spokes = useMemo(() => {
    const items: { angle: number; offset: number }[] = [];
    for (let i = 0; i < spec.count; i++) {
      const angle = (i / spec.count) * Math.PI * 2;
      if (spec.twin) {
        items.push({ angle: angle - 0.09, offset: 0 }, { angle: angle + 0.09, offset: 0 });
      } else {
        items.push({ angle, offset: 0 });
      }
    }
    return items;
  }, [spec]);

  return (
    <group name={name} position={position} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      <mesh geometry={tyre} material={tyreMaterial} castShadow />

      {/* Rim barrel */}
      <mesh material={rimMaterial} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[RIM_RADIUS, RIM_RADIUS, 0.22, 40, 1, true]} />
      </mesh>
      {/* Rim lip */}
      <mesh material={rimMaterial} position={[0, 0, OUTER_FACE]}>
        <torusGeometry args={[RIM_RADIUS - 0.005, 0.014, 10, 48]} />
      </mesh>

      {/* Brake disc + caliper (fixed) */}
      <mesh material={discMaterial} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.01]}>
        <cylinderGeometry args={[0.2, 0.2, 0.025, 36]} />
      </mesh>
      <mesh
        material={caliperMaterial}
        position={[(front ? 1 : -1) * side * 0.13, 0.1, 0.03]}
        rotation={[0, 0, (front ? -1 : 1) * side * 0.6]}
      >
        <boxGeometry args={[0.07, 0.14, 0.07]} />
      </mesh>

      {/* Spokes */}
      {spokes.map(({ angle }, i) => (
        <mesh
          key={`${style}-${i}`}
          material={rimMaterial}
          position={[
            Math.cos(angle) * (0.06 + spokeLength / 2),
            Math.sin(angle) * (0.06 + spokeLength / 2),
            OUTER_FACE - 0.015,
          ]}
          rotation={[0, 0, angle]}
          castShadow
        >
          <boxGeometry args={[spokeLength, spec.width, spec.depth]} />
        </mesh>
      ))}

      {/* Centre hub */}
      <mesh material={rimMaterial} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, OUTER_FACE - 0.01]}>
        <cylinderGeometry args={[0.07, 0.075, 0.05, 24]} />
      </mesh>
      <mesh material={hubMaterial} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, OUTER_FACE + 0.018]}>
        <cylinderGeometry args={[0.035, 0.035, 0.01, 16]} />
      </mesh>
    </group>
  );
}
