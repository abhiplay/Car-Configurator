import { CameraControls, Dialogs, Header, Toasts } from './ui/Chrome';
import { Dock } from './ui/Dock';
import { VehicleViewer } from './viewer/VehicleViewer';

/**
 * Three layers: (1) full-screen 3D stage, (2) floating controls and cards,
 * (3) the sticky pricing bar inside the dock.
 */
export default function App() {
  return (
    <div className="app">
      <VehicleViewer />
      <Header />
      <CameraControls />
      <Dock />
      <Dialogs />
      <Toasts />
    </div>
  );
}
