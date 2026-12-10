import { create } from 'zustand';
import type { PartShot } from '../domain/types';

/** View-only state for the 3D stage. Deliberately separate from configuration and pricing. */
export type CameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'interior' | 'seats' | 'wheel' | PartShot;

const PART_SHOTS: readonly CameraPreset[] = [
  'splitter', 'canards', 'bodykit', 'wing', 'skirts', 'diffuser', 'exhaust', 'suspension', 'brakes', 'engine',
];
/** Close-ups of performance parts (including the brake wheel view); only meaningful on the Performance tab. */
export const isPartShot = (p: CameraPreset) => p === 'wheel' || PART_SHOTS.includes(p);

export const isInteriorPreset = (p: CameraPreset) => p === 'interior' || p === 'seats';
export type ViewerStatus = 'loading' | 'ready' | 'error' | 'unsupported';

interface ViewerState {
  preset: CameraPreset;
  /** Bumped on every request so re-selecting the same preset still re-frames the car. */
  presetNonce: number;
  /**
   * Swing out and back when the camera is already at the requested view, so picking a part
   * always shows visible camera movement.
   */
  presetKick: boolean;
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
  setPreset: (preset: CameraPreset, options?: { kick?: boolean }) => void;
  toggleAutoRotate: () => void;
  stopAutoRotate: () => void;
  setStatus: (status: ViewerStatus) => void;
  setLowPerformance: (low: boolean) => void;
  setInsetBottom: (px: number) => void;
}

export const useViewerStore = create<ViewerState>()((set) => ({
  preset: 'hero',
  presetNonce: 0,
  presetKick: false,
  autoRotate: false,
  status: 'loading',
  lowPerformance: false,
  insetBottom: 0,
  missingComponents: [],
  setMissingComponents: (missingComponents) => set({ missingComponents }),
  setPreset: (preset, options) =>
    set((s) => ({ preset, presetNonce: s.presetNonce + 1, presetKick: !!options?.kick, autoRotate: false })),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  stopAutoRotate: () => set({ autoRotate: false }),
  setStatus: (status) => set({ status }),
  setLowPerformance: (lowPerformance) => set({ lowPerformance }),
  setInsetBottom: (insetBottom) => set({ insetBottom }),
}));
