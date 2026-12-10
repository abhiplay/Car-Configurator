import { CameraControls, Dialogs, Header, Toasts } from './ui/Chrome';
import { Dock } from './ui/Dock';
import { useConfigStore } from './state/configStore';
import { VehicleViewer } from './viewer/VehicleViewer';

/**
 * Three layers: (1) full-screen 3D stage, (2) floating controls and cards,
 * (3) the sticky pricing bar inside the dock.
 */
export default function App() {
  // Inside the cabin the scene is dark and busy, so the header gets its own bar.
  const inside = useConfigStore((s) => s.activeTab) === 'interior';
  return (
    <div className={`app${inside ? ' app--interior' : ''}`}>
      <VehicleViewer />
      <Header />
      <CameraControls />
      <Dock />
      <Dialogs />
      <Toasts />
    </div>
  );
}
