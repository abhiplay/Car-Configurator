import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useCallback, useState, type ReactNode } from 'react';
import { useConfigStore } from '../state/configStore';
import { CameraRig } from './CameraRig';
import { GlbCar, preloadGtrModel } from './GlbCar';
import { GTR_MODEL } from './gtrModel';
import { ProceduralCar } from './ProceduralCar';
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

class ViewerErrorBoundary extends Component<
  { children: ReactNode; onError: () => void; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('3D viewer failed', error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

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
      onDoubleClick={() => setPreset('hero')}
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
          <directionalLight position={[3, 8, 4]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />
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
          <ContactShadows position={[0, 0.002, 0]} opacity={0.6} scale={12} blur={2.2} far={2.5} resolution={lowPerformance ? 256 : 512} />
          <CameraRig />
        </Canvas>
      </ViewerErrorBoundary>
      <p className="stage__credit">
        3D model:{' '}
        <a href={GTR_MODEL.credit.source} target="_blank" rel="noreferrer">
          “{GTR_MODEL.credit.title}”
        </a>{' '}
        by {GTR_MODEL.credit.author},{' '}
        <a href={GTR_MODEL.credit.licenseUrl} target="_blank" rel="noreferrer">
          {GTR_MODEL.credit.license}
        </a>
        , material colours modified
      </p>
    </div>
  );
}
