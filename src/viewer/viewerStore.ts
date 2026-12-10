import { create } from 'zustand';

/** View-only state for the 3D stage. Deliberately separate from configuration and pricing. */
export type CameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'interior' | 'seats' | 'wheel';

export const isInteriorPreset = (p: CameraPreset) => p === 'interior' || p === 'seats';
export type ViewerStatus = 'loading' | 'ready' | 'error' | 'unsupported';

interface ViewerState {
  preset: CameraPreset;
  /** Bumped on every request so re-selecting the same preset still re-frames the car. */
  presetNonce: number;
  autoRotate: boolean;
  status: ViewerStatus;
  lowPerformance: boolean;
  /** Pixels of the stage covered by the bottom dock; the camera frames the car above it. */
  insetBottom: number;
  /**
   * Modification components the loaded model could not show (no matching geometry found).
   * The UI uses this to say "not shown in 3D" instead of pretending a change was rendered.
   */
  missingComponents: string[];
  setMissingComponents: (ids: string[]) => void;
  setPreset: (preset: CameraPreset) => void;
  toggleAutoRotate: () => void;
  stopAutoRotate: () => void;
  setStatus: (status: ViewerStatus) => void;
  setLowPerformance: (low: boolean) => void;
  setInsetBottom: (px: number) => void;
}

export const useViewerStore = create<ViewerState>()((set) => ({
  preset: 'hero',
  presetNonce: 0,
  autoRotate: false,
  status: 'loading',
  lowPerformance: false,
  insetBottom: 0,
  missingComponents: [],
  setMissingComponents: (missingComponents) => set({ missingComponents }),
  setPreset: (preset) => set((s) => ({ preset, presetNonce: s.presetNonce + 1, autoRotate: false })),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  stopAutoRotate: () => set({ autoRotate: false }),
  setStatus: (status) => set({ status }),
  setLowPerformance: (lowPerformance) => set({ lowPerformance }),
  setInsetBottom: (insetBottom) => set({ insetBottom }),
}));
