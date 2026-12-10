import type React from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useViewerStore, type CameraPreset } from './viewerStore';

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>;

const TARGET = new THREE.Vector3(0, 0.78, 0);
const EXTERIOR_FOV = 28;
const INTERIOR_FOV = 62;
/** Inside the cabin the camera orbits a point just in front of itself, so dragging looks around. */
const INTERIOR_PIVOT = 0.15;

interface View {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  /** Interior views: no distance fitting, look-around orbit limits. */
  interior: boolean;
  /** Close-ups may orbit nearer than the default exterior minimum. */
  minDistance?: number;
}

const exterior = (x: number, y: number, z: number, target = TARGET, minDistance?: number): View => ({
  position: new THREE.Vector3(x, y, z),
  target,
  fov: EXTERIOR_FOV,
  interior: false,
  minDistance,
});

/** An interior view from `position`, looking towards `lookAt`. */
const interior = (position: [number, number, number], lookAt: [number, number, number]): View => {
  const p = new THREE.Vector3(...position);
  const dir = new THREE.Vector3(...lookAt).sub(p).normalize();
  return { position: p, target: p.clone().addScaledVector(dir, INTERIOR_PIVOT), fov: INTERIOR_FOV, interior: true };
};

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Brake close-up: three-quarter view of the front-left wheel (discs, calipers), aimed at the hub. */
const WHEEL_VIEW = exterior(2.42, 0.84, -4.81, v3(1.39, 0.4, -0.85), 1.2);

const VIEWS: Record<CameraPreset, View> = {
  hero: exterior(5.4, 1.75, -7.6),
  front: exterior(8.6, 1.3, 0),
  side: exterior(0, 1.4, -9.6),
  rear: exterior(-8.6, 1.5, 0),
  wheel: WHEEL_VIEW,
  // Front three-quarter close-up of the left (−Z side) door mirror.
  mirror: exterior(2.7, 1.54, -3.55, v3(0.35, 1.02, -0.92), 1),
  // Performance part close-ups (world metres, front at +X, the framed side is −Z).
  splitter: exterior(5.6, 0.75, -3.0, v3(2.0, 0.3, -0.2), 1.5),
  canards: exterior(4.3, 0.75, -3.1, v3(2.1, 0.4, -0.75), 1.5),
  bodykit: exterior(5.6, 1.05, -5.0, v3(0.6, 0.4, 0), 2),
  wing: exterior(-5.0, 2.5, -2.9, v3(-2.0, 1.2, 0), 1.5),
  skirts: exterior(0.9, 0.65, -6.4, v3(0, 0.3, -0.9), 1.5),
  diffuser: exterior(-5.3, 0.7, -1.9, v3(-2.2, 0.35, -0.2), 1.5),
  exhaust: exterior(-4.6, 0.6, -1.6, v3(-2.25, 0.38, -0.35), 1.2),
  suspension: exterior(0.4, 0.62, -7.2, v3(0, 0.5, 0), 2),
  brakes: WHEEL_VIEW,
  // No engine bay is modelled, so engine parts frame the bonnet above it.
  engine: exterior(5.6, 2.5, -2.4, v3(1.65, 0.9, 0), 1.5),
  // From behind the front seats, looking at the dashboard and steering wheel.
  interior: interior([-0.62, 1.16, -0.05], [0.6, 0.78, 0.12]),
  // From above the dashboard, looking back at both front seats.
  seats: interior([0.5, 1.17, -0.08], [-0.45, 0.68, 0.05]),
};

const LIMITS = {
  exterior: { minDistance: 3.5, maxDistance: 42, minPolarAngle: 0.25, maxPolarAngle: 1.5, enableZoom: true },
  interior: { minDistance: 0.05, maxDistance: 0.4, minPolarAngle: 0.5, maxPolarAngle: 2.4, enableZoom: false },
  transition: { minDistance: 0.01, maxDistance: 60, minPolarAngle: 0, maxPolarAngle: Math.PI, enableZoom: true },
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Camera presets (exterior and cabin), framing above the bottom dock, auto-rotate and orbit controls. */
export function CameraRig() {
  const { camera, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  type Goal = { position: THREE.Vector3; target: THREE.Vector3; fov: number; then?: Goal };
  const goal = useRef<Goal | null>(null);
  const preset = useViewerStore((s) => s.preset);
  const nonce = useViewerStore((s) => s.presetNonce);
  const kick = useViewerStore((s) => s.presetKick);
  const autoRotate = useViewerStore((s) => s.autoRotate);
  const inset = useViewerStore((s) => s.insetBottom);

  // Keep the car centred in the part of the stage not covered by the dock.
  const visibleHeight = Math.max(160, size.height - inset);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.setViewOffset(size.width, size.height, 0, (size.height - visibleHeight) / 2, size.width, size.height);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, visibleHeight]);

  // Frame the selected preset. Horizontal FOV shrinks with the canvas aspect,
  // so pull back on narrow (portrait) screens until the whole car fits.
  useEffect(() => {
    const view = VIEWS[preset];
    const fit = view.interior ? 1 : THREE.MathUtils.clamp(1.7 / (size.width / size.height), 1, 4.5);
    const next = view.target.clone().add(view.position.clone().sub(view.target).multiplyScalar(fit));
    // Inside the cabin we can't step back, so widen the lens on portrait screens instead.
    const fov = view.interior && size.width < size.height ? 82 : view.fov;
    if (prefersReducedMotion() || nonce === 0) {
      const cam = camera as THREE.PerspectiveCamera;
      cam.fov = fov;
      cam.updateProjectionMatrix();
      camera.position.copy(next);
      controls.current?.target.copy(view.target);
      controls.current?.update();
      goal.current = null;
    } else {
      const final: Goal = { position: next, target: view.target, fov };
      // Already on this view? Fly out to a waypoint (round the car and back a little), then return,
      // so the camera still visibly moves.
      if (kick && camera.position.distanceTo(next) < 0.3) {
        const out = new THREE.Spherical().setFromVector3(next.clone().sub(view.target));
        out.theta += 0.3;
        out.radius *= 1.18;
        const waypoint = new THREE.Vector3().setFromSpherical(out).add(view.target);
        goal.current = { position: waypoint, target: view.target, fov, then: final };
      } else {
        goal.current = final;
      }
    }
    // `kick` is read only when a new request (nonce) arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, preset, nonce, size.width, size.height, visibleHeight]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c) return;
    // Orbit limits follow the view; they are relaxed while flying between views.
    const view = VIEWS[preset];
    Object.assign(c, goal.current ? LIMITS.transition : view.interior ? LIMITS.interior : LIMITS.exterior);
    if (!goal.current && view.minDistance !== undefined) c.minDistance = view.minDistance;
    const g = goal.current;
    if (!g) return;
    const t = 1 - Math.exp(-delta * 5);
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov += (g.fov - cam.fov) * t;
    cam.updateProjectionMatrix();
    // Orbit around the car (spherical interpolation) instead of cutting through it.
    c.target.lerp(g.target, t);
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target));
    const to = new THREE.Spherical().setFromVector3(g.position.clone().sub(g.target));
    let dTheta = to.theta - from.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    from.theta += dTheta * t;
    from.phi += (to.phi - from.phi) * t;
    from.radius += (to.radius - from.radius) * t;
    camera.position.setFromSpherical(from).add(c.target);
    c.update();
    // A waypoint only needs to be passed near, so the swing flows into the return leg.
    if (g.then && camera.position.distanceTo(g.position) < 0.12) {
      goal.current = g.then;
      return;
    }
    if (camera.position.distanceTo(g.position) < 0.005 && Math.abs(cam.fov - g.fov) < 0.1) {
      cam.fov = g.fov;
      cam.updateProjectionMatrix();
      camera.position.copy(g.position);
      c.target.copy(g.target);
      c.update();
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      autoRotate={autoRotate}
      autoRotateSpeed={1.4}
      onStart={() => {
        // The user took over mid-flight: settle the lens, then hand over control.
        if (goal.current) {
          const cam = camera as THREE.PerspectiveCamera;
          cam.fov = goal.current.fov;
          cam.updateProjectionMatrix();
        }
        goal.current = null;
      }}
    />
  );
}
