import { Environment, Grid, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useConfigStore } from '../state/configStore';
import { CameraRig } from './CameraRig';
import { GlbCar, preloadGtrModel } from './GlbCar';
import { PhotoMode } from './PhotoMode';
import { ProceduralCar } from './ProceduralCar';
import { preloadStarRim } from './StarRims';
import { ViewerErrorBoundary } from './ViewerErrorBoundary';
import { useViewerStore } from './viewerStore';

function webglAvailable(): boolean {
  // Build-time prerender runs without a DOM: assume support and show "Loading vehicle…";
  // the browser re-checks when it renders.
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Start downloading the models as soon as the code loads (browser only, not during prerender).
if (typeof window !== 'undefined') {
  preloadGtrModel();
  preloadStarRim();
}


/**
 * Photographic car studio, rendered locally (no HDR downloads). Reflections are what make paint
 * look real, so the environment is built like a real car-photo studio:
 * - a big overhead softbox for the roof and bonnet;
 * - long, thin strip lights at door height on both sides, which draw the clean highlight lines
 *   that run along the panels;
 * - a warm key softbox at the front quarter and a cool rim strip behind (warm/cool contrast);
 * - a dim warm floor bounce, so the lower body and sills aren't pitch black.
 */
function Studio({ resolution }: { resolution: number }) {
  return (
    <Environment resolution={resolution} frames={1}>
      <color attach="background" args={['#cfd0d2']} />
      {/* Overhead softbox */}
      <Lightformer form="rect" intensity={2.2} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[11, 5, 1]} />
      {/* Strip lights along both sides: a bright line at door height and a softer one above it */}
      <Lightformer form="rect" intensity={5} position={[0, 1.5, -5.5]} scale={[16, 0.3, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[0, 3, -5.5]} scale={[16, 0.5, 1]} />
      <Lightformer form="rect" intensity={5} position={[0, 1.5, 5.5]} rotation-y={Math.PI} scale={[16, 0.3, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[0, 3, 5.5]} rotation-y={Math.PI} scale={[16, 0.5, 1]} />
      {/* Warm key softbox at the front quarter, cool rim strip behind */}
      <Lightformer form="rect" intensity={2.6} color="#fff6ea" position={[6, 3.2, -4]} rotation-y={Math.PI * 0.8} scale={[4, 3, 1]} />
      <Lightformer form="rect" intensity={1.8} color="#dfe8ff" position={[-7, 2.4, 3]} rotation-y={-Math.PI * 0.3} scale={[6, 1.2, 1]} />
      {/* Nose and tail fill */}
      <Lightformer form="rect" intensity={1} position={[8, 1.6, 0]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="rect" intensity={1} position={[-8, 1.6, 0]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
      {/* Warm floor bounce */}
      <Lightformer form="circle" intensity={0.5} color="#efe6da" position={[0, -0.5, 0]} rotation-x={-Math.PI / 2} scale={9} />
    </Environment>
  );
}

/**
 * Contact shadow: the dark, soft footprint right under the car (ambient occlusion where the body
 * meets the floor). A blurred-ellipse texture on one plane — far cheaper than re-rendering the scene.
 */
function GroundOcclusion() {
  const texture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.65)');
    g.addColorStop(0.78, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  // Stretched a little past the car's footprint (≈4.7 m × 1.9 m, long along X) so it shows at the edges.
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={[6.1, 3.0, 1]} renderOrder={2} userData={{ rasterOnly: true }}>
      <planeGeometry />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} opacity={0.9} />
    </mesh>
  );
}

export function VehicleViewer() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const selections = useConfigStore((s) => s.selections);
  const status = useViewerStore((s) => s.status);
  const setStatus = useViewerStore((s) => s.setStatus);
  const lowPerformance = useViewerStore((s) => s.lowPerformance);
  const setLowPerformance = useViewerStore((s) => s.setLowPerformance);
  const setPreset = useViewerStore((s) => s.setPreset);
  const photoEnabled = useViewerStore((s) => s.photoEnabled);
  // The closed cabin gets almost no studio light when traced; the interior stays on the fast render.
  const inside = useConfigStore((s) => s.activeTab) === 'interior';
  // Traced frames are slow on purpose; don't let them count as the device struggling.
  const tracing = useViewerStore((s) => s.photo === 'preparing' || s.photo === 'refining' || s.photo === 'ready');
  const notify = useConfigStore((s) => s.notify);
  const [supported] = useState(webglAvailable);
  const markReady = useCallback(() => setStatus('ready'), [setStatus]);

  if (!supported || status === 'error') {
    return (
      <div className="stage stage--fallback" role="img" aria-label={`${vehicle.name} preview unavailable`}>
        <p>
          {supported
            ? 'The 3D preview could not be loaded.'
            : 'Your browser or device does not support 3D graphics (WebGL).'}{' '}
          You can still configure the vehicle and see live pricing below.
        </p>
      </div>
    );
  }

  return (
    <div
      className="stage"
      role="img"
      aria-label={`3D preview of the ${vehicle.name}. Drag to rotate, scroll or pinch to zoom, double-click to reset the view.`}
      onDoubleClick={() => setPreset(useConfigStore.getState().activeTab === 'interior' ? 'interior' : 'hero')}
    >
      {status === 'loading' && (
        <div className="stage__loading" aria-live="polite">
          <span className="spinner" aria-hidden /> Loading vehicle…
        </div>
      )}
      <ViewerErrorBoundary onError={() => setStatus('error')}>
        <Canvas
          shadows
          dpr={lowPerformance ? 1 : [1, 2]}
          camera={{ fov: 28, near: 0.1, far: 100, position: [4.4, 1.55, -5.4] }}
          // Khronos PBR Neutral tone mapping: filmic highlight roll-off without shifting hues, so the
          // Nismo red and paint colours still match their swatches.
          gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.95 }}
        >
          {!tracing && <PerformanceMonitor onDecline={() => setLowPerformance(true)} />}
          {/* Path-traced photo mode when the view is still (exterior, mouse devices, not in low-performance mode). */}
          {photoEnabled && !lowPerformance && !inside && status === 'ready' && <PhotoMode />}
          {/* Sky/ground fill: cool from above, warm bounce from the floor (replaces flat ambient light). */}
          <hemisphereLight args={['#eef3ff', '#d9cfc2', 0.45]} userData={{ rasterOnly: true }} />
          {/* Key: slightly warm, nearly overhead like a studio top light, so its soft shadow pools under the car. */}
          <directionalLight
            position={[1.5, 10, -2.5]}
            intensity={1.7}
            color="#fff8f0"
            userData={{ rasterOnly: true }}
            castShadow
            shadow-mapSize={lowPerformance ? [1024, 1024] : [2048, 2048]}
            shadow-radius={5}
            shadow-bias={-0.0003}
            shadow-normalBias={0.02}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={5}
            shadow-camera-bottom={-5}
          />
          {/* Rim: cool, low from behind, to separate the car's edges from the backdrop. */}
          <directionalLight position={[-7, 3, 5]} intensity={0.9} color="#dbe5ff" userData={{ rasterOnly: true }} />
          <Studio resolution={lowPerformance ? 256 : 512} />
          {/* Supplied GLB; if it cannot load, fall back to the procedural placeholder car. */}
          <ViewerErrorBoundary
            onError={() => {
              markReady();
              notify('warning', 'The vehicle model could not be loaded, so a simplified placeholder is shown.');
            }}
            fallback={<ProceduralCar vehicle={vehicle} selections={selections} />}
          >
            <Suspense fallback={null}>
              <GlbCar vehicle={vehicle} selections={selections} onReady={markReady} />
            </Suspense>
          </ViewerErrorBoundary>
          {/* Studio floor: 10 cm tiles with a slightly stronger line every 50 cm, fading into the backdrop. */}
          <Grid
            position={[0, 0.001, 0]}
            infiniteGrid
            cellSize={0.1}
            cellThickness={0.5}
            cellColor="#e3a6ab"
            sectionSize={0.5}
            sectionThickness={0.8}
            sectionColor="#c3002f"
            fadeDistance={14}
            fadeStrength={1.6}
            followCamera={false}
            // Draw the floor first so the shadows always sit on top of it.
            renderOrder={-1}
            userData={{ rasterOnly: true }}
          />
          {/* Invisible floor that only shows the key light's soft shadow of the car. */}
          <mesh rotation-x={-Math.PI / 2} position-y={0.003} receiveShadow renderOrder={1} userData={{ rasterOnly: true }}>
            <planeGeometry args={[24, 24]} />
            <shadowMaterial transparent opacity={0.32} depthWrite={false} />
          </mesh>
          <GroundOcclusion />
          <CameraRig />
        </Canvas>
      </ViewerErrorBoundary>
    </div>
  );
}
