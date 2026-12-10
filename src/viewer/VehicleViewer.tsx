import { ContactShadows, Environment, Grid, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useCallback, useState } from 'react';
import { useConfigStore } from '../state/configStore';
import { CameraRig } from './CameraRig';
import { GlbCar, preloadGtrModel } from './GlbCar';
import { ProceduralCar } from './ProceduralCar';
import { preloadStarRim } from './StarRims';
import { ViewerErrorBoundary } from './ViewerErrorBoundary';
import { useViewerStore } from './viewerStore';

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

preloadGtrModel();
preloadStarRim();


/** Studio lighting rendered locally — no HDR downloads. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#d9d9d9']} />
      <Lightformer form="rect" intensity={2.4} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 4, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[0, 2, -7]} scale={[12, 2, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[0, 2, 7]} rotation-y={Math.PI} scale={[12, 2, 1]} />
      <Lightformer form="ring" intensity={0.8} position={[0, 0.3, 0]} rotation-x={-Math.PI / 2} scale={8} color="#bfbfbf" />
    </Environment>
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
          gl={{ antialias: true }}
        >
          <PerformanceMonitor onDecline={() => setLowPerformance(true)} />
          <ambientLight intensity={0.25} />
          <directionalLight
            position={[2, 9, 3]}
            intensity={1.2}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-radius={6}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={5}
            shadow-camera-bottom={-5}
          />
          <Studio />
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
          />
          {/* Invisible floor that only shows the key light's shadow of the car. */}
          <mesh rotation-x={-Math.PI / 2} position-y={0.003} receiveShadow renderOrder={1}>
            <planeGeometry args={[24, 24]} />
            <shadowMaterial transparent opacity={0.28} depthWrite={false} />
          </mesh>
          {/* Car shadow: a crisp contact shadow under the tyres and body, plus a wide soft one around it. */}
          <ContactShadows position={[0, 0.002, 0]} opacity={0.9} scale={9} blur={1.4} far={1.2} resolution={lowPerformance ? 256 : 1024} color="#000000" />
          <ContactShadows position={[0, 0.0025, 0]} opacity={0.45} scale={14} blur={3.5} far={3} resolution={lowPerformance ? 256 : 512} color="#1a1a1a" />
          <CameraRig />
        </Canvas>
      </ViewerErrorBoundary>
    </div>
  );
}
