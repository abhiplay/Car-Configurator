import { create } from 'zustand';
import type { PartShot } from '../domain/types';

/** View-only state for the 3D stage. Deliberately separate from configuration and pricing. */
export type CameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'interior' | 'seats' | 'wheel' | 'mirror' | PartShot;

const PART_SHOTS: readonly CameraPreset[] = [
  'splitter', 'canards', 'bodykit', 'wing', 'skirts', 'diffuser', 'exhaust', 'suspension', 'brakes', 'engine',
];
/** Close-ups of one part (wheel, mirror, performance parts); switching tabs returns to the full car. */
export const isPartShot = (p: CameraPreset) => p === 'wheel' || p === 'mirror' || PART_SHOTS.includes(p);

export const isInteriorPreset = (p: CameraPreset) => p === 'interior' || p === 'seats';
export type ViewerStatus = 'loading' | 'ready' | 'error' | 'unsupported';

/**
 * Photo mode: when the view is still, the scene is path traced (true reflections, soft shadows,
 * light bouncing under the car) and refines over a second or two; any interaction returns to the
 * fast render. 'raster' = waiting for the view to settle, 'preparing' = compiling the tracer (first time only), 'refining' = tracing, 'ready' = converged.
 */
export type PhotoState = 'off' | 'raster' | 'preparing' | 'refining' | 'ready';

/** Path tracing is heavy: offer it on mouse/trackpad devices with a reasonably large screen only. */
export const photoSupported = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 768;

/**
 * On Windows browsers WebGL runs through ANGLE on Direct3D, whose compiler needs about a minute for
 * the path tracer's shader the first time and then freezes the page for ~15 s while it finishes.
 * Photo mode is therefore opt-in there (later uses hit the browser's shader cache and are quick).
 */
export const slowShaderCompile = (() => {
  let cached: boolean | undefined;
  return () => {
    if (cached !== undefined) return cached;
    cached = false;
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      cached = /direct3d|d3d1\d/i.test(renderer);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // unknown: assume fast
    }
    return cached;
  };
})();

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
  /** The user's photo-mode switch (on by default where supported). */
  photoEnabled: boolean;
  photo: PhotoState;
  /** Path-tracing progress 0–1 while refining. */
  photoProgress: number;
  /** Bumped when 3D content changes outside the selections (e.g. the Star rim model finished loading). */
  sceneVersion: number;
  setMissingComponents: (ids: string[]) => void;
  setPhotoEnabled: (on: boolean) => void;
  setPhoto: (photo: PhotoState, progress?: number) => void;
  bumpSceneVersion: () => void;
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
  photoEnabled: photoSupported() && !slowShaderCompile(),
  photo: 'off',
  photoProgress: 0,
  sceneVersion: 0,
  setMissingComponents: (missingComponents) => set({ missingComponents }),
  setPhotoEnabled: (photoEnabled) => set({ photoEnabled }),
  setPhoto: (photo, photoProgress = 0) =>
    set((s) => (s.photo === photo && s.photoProgress === photoProgress ? s : { photo, photoProgress })),
  bumpSceneVersion: () => set((s) => ({ sceneVersion: s.sceneVersion + 1 })),
  setPreset: (preset, options) =>
    set((s) => ({ preset, presetNonce: s.presetNonce + 1, presetKick: !!options?.kick, autoRotate: false })),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  stopAutoRotate: () => set({ autoRotate: false }),
  setStatus: (status) => set({ status }),
  setLowPerformance: (lowPerformance) => set({ lowPerformance }),
  setInsetBottom: (insetBottom) => set({ insetBottom }),
}));
