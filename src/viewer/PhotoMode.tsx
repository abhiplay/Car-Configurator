import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WebGLPathTracer } from 'three-gpu-pathtracer';
import { useConfigStore } from '../state/configStore';
import { useViewerStore } from './viewerStore';

/** Traced floor size (m); the raster grid fades out within about this distance. */
const FLOOR_SIZE = 24;
/** How long the view must stay still before path tracing starts. */
const IDLE_MS = 700;
/** Samples per pixel after which the image counts as done and the GPU rests. */
const MAX_SAMPLES = 300;

/**
 * The studio lighting (drei <Environment>) is a cube map. The path tracer wants an equirectangular
 * HDR panorama with CPU-readable pixels (for importance sampling), and its own cube converter uses a
 * shader chunk removed in three r187, so convert here: render the cube into a float target and read
 * it back into a DataTexture.
 */
function cubeToEquirect(renderer: THREE.WebGLRenderer, cube: THREE.Texture, width = 1024): THREE.DataTexture {
  const height = width / 2;
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType, depthBuffer: false });
  const material = new THREE.ShaderMaterial({
    uniforms: { envMap: { value: cube } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    // Inverse of three's equirectUv(): u = atan(z, x) / 2π + 0.5, v = asin(y) / π + 0.5.
    fragmentShader: /* glsl */ `
      uniform samplerCube envMap;
      varying vec2 vUv;
      void main() {
        float theta = (vUv.x - 0.5) * 6.28318530718;
        float phi = (vUv.y - 0.5) * 3.14159265359;
        vec3 dir = vec3(cos(phi) * cos(theta), sin(phi), cos(phi) * sin(theta));
        gl_FragColor = vec4(textureCube(envMap, dir).rgb, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(quad, new THREE.Camera());
  const data = new Float32Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, data);
  renderer.setRenderTarget(previous);
  target.dispose();
  material.dispose();
  quad.geometry.dispose();

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The GLBs are meshopt-compressed with quantized (normalized 16-bit integer) positions, normals and
 * UVs. The rasterizer de-normalizes those on the GPU, but the path tracer merges raw attribute
 * arrays into its BVH, so quantized parts come out at the wrong size. Convert each geometry to
 * plain floats once (shared geometries such as the cloned rims only once); the fast render is
 * unchanged by this.
 */
const dequantized = new WeakSet<THREE.BufferGeometry>();
function dequantize(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const geometry = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!(o as THREE.Mesh).isMesh || !geometry || dequantized.has(geometry)) return;
    dequantized.add(geometry);
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const a = attribute as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
      if (a.array instanceof Float32Array && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
      const out = new Float32Array(a.count * a.itemSize);
      // getComponent() returns de-normalized values for normalized integer attributes.
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
      geometry.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
    }
  });
}

/**
 * Objects tagged `userData.rasterOnly` (grid shader, shadow catcher, contact footprint, the raster key
 * and fill lights) are fakes the path tracer doesn't need: it computes real shadows and bounce light.
 * Objects tagged `userData.traceOnly` (the traced floor) exist only for the path tracer.
 */
function withTraceScene(scene: THREE.Scene, environment: THREE.Texture | null, build: () => void) {
  const changed: [THREE.Object3D, boolean][] = [];
  scene.traverse((o) => {
    if (o.userData.rasterOnly && o.visible) changed.push([o, true]);
    if (o.userData.traceOnly && !o.visible) changed.push([o, false]);
  });
  changed.forEach(([o, wasVisible]) => (o.visible = !wasVisible));
  const rasterEnvironment = scene.environment;
  if (environment) scene.environment = environment;
  try {
    build();
  } finally {
    changed.forEach(([o, wasVisible]) => (o.visible = wasVisible));
    scene.environment = rasterEnvironment;
  }
}

/**
 * Photo mode. While the camera moves, the normal fast (rasterized) render is shown. Once the view
 * has been still for IDLE_MS, the scene is path traced with three-gpu-pathtracer and the
 * physically based image fades in, refining sample by sample. Any camera move, option change or new
 * model content drops straight back to the fast render. Mounted only where photo mode is enabled;
 * the library is loaded on demand so phones and the prerender never download or run it.
 */
export function PhotoMode() {
  const { gl, scene, camera } = useThree();
  const setPhoto = useViewerStore((s) => s.setPhoto);
  const tracer = useRef<WebGLPathTracer | null>(null);
  const st = useRef({ lastChange: 0, dirty: true, active: false, warmup: 0, last: new Float64Array(32) });
  /** Equirect copy of the studio environment, converted once per environment texture. */
  const env = useRef<{ source: THREE.Texture; equirect: THREE.DataTexture } | null>(null);

  const markDirty = useMemo(
    () => () => {
      st.current.dirty = true;
      st.current.active = false;
      st.current.warmup = 0;
      st.current.lastChange = performance.now();
      const { photo, setPhoto: set } = useViewerStore.getState();
      if (photo !== 'off' && photo !== 'raster') set('raster');
    },
    [],
  );

  // Load and set up the path tracer on demand; fail closed (stay on the fast render) if anything breaks.
  useEffect(() => {
    let cancelled = false;
    import('three-gpu-pathtracer')
      .then(({ WebGLPathTracer }) => {
        if (cancelled) return;
        const pt = new WebGLPathTracer(gl);
        pt.minSamples = 3;
        pt.fadeDuration = 600;
        pt.renderDelay = 0;
        pt.bounces = 6;
        pt.filterGlossyFactor = 0.5;
        pt.tiles.set(2, 2);
        // Trace at no more than ~1.5 device pixels per CSS pixel; the result is upscaled smoothly.
        pt.renderScale = Math.min(1, 1.5 / gl.getPixelRatio());
        pt.rasterizeSceneCallback = (s, c) => gl.render(s, c);
        tracer.current = pt;
        if (import.meta.env.DEV) (window as unknown as { __photo: unknown }).__photo = { pt, scene };
        markDirty();
        setPhoto('raster');
      })
      .catch((err) => {
        console.warn('Photo mode unavailable; staying on the fast render.', err);
        setPhoto('off');
      });
    return () => {
      cancelled = true;
      tracer.current?.dispose();
      tracer.current = null;
      env.current?.equirect.dispose();
      env.current = null;
      setPhoto('off');
    };
  }, [gl, scene, markDirty, setPhoto]);

  // Option changes (paint, parts, ride height…) and late-loading models invalidate the traced scene.
  useEffect(() => {
    const unsubConfig = useConfigStore.subscribe((s, prev) => {
      if (s.selections !== prev.selections) markDirty();
    });
    const unsubViewer = useViewerStore.subscribe((s, prev) => {
      if (s.sceneVersion !== prev.sceneVersion) markDirty();
    });
    return () => {
      unsubConfig();
      unsubViewer();
    };
  }, [markDirty]);

  // Priority 1 takes over rendering from R3F: every frame is either the fast render or a traced sample.
  useFrame(() => {
    const pt = tracer.current;
    const s = st.current;
    const now = performance.now();

    // Any change to the camera (orbit, zoom, preset flight, dock resize) counts as movement.
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements;
    const p = camera.projectionMatrix.elements;
    let moved = false;
    // Orbit damping keeps nudging the camera by invisible amounts long after a drag; ignore those.
    for (let i = 0; i < 16; i++) {
      if (Math.abs(s.last[i] - m[i]) > 1e-4 || Math.abs(s.last[16 + i] - p[i]) > 1e-4) moved = true;
      s.last[i] = m[i];
      s.last[16 + i] = p[i];
    }
    if (moved) {
      s.lastChange = now;
      s.warmup = 0;
      if (s.active || useViewerStore.getState().photo === 'preparing') {
        s.active = false;
        setPhoto('raster');
      }
    }

    if (!pt || !s.active) {
      gl.render(scene, camera);
      const idle = now - s.lastChange > IDLE_MS && document.visibilityState === 'visible';
      if (!pt || !idle) {
        s.warmup = 0;
        return;
      }
      // Rebuilding the traced scene stalls one frame (~0.7 s). Announce 'preparing' first so the
      // performance monitor unmounts and doesn't count that frame against the device.
      if (s.dirty && s.warmup < 3) {
        if (s.warmup++ === 0) setPhoto('preparing');
        return;
      }
      s.warmup = 0;
      try {
        if (s.dirty) {
          const t0 = performance.now();
          const source = scene.environment;
          if (source && env.current?.source !== source) {
            env.current?.equirect.dispose();
            env.current = { source, equirect: cubeToEquirect(gl, source) };
          }
          dequantize(scene);
          withTraceScene(scene, env.current?.equirect ?? null, () => pt.setScene(scene, camera));
          if (import.meta.env.DEV) console.info(`Photo mode: scene built in ${Math.round(performance.now() - t0)} ms`);
          s.dirty = false;
        } else {
          pt.updateCamera();
        }
        pt.pausePathTracing = false;
        s.active = true;
        setPhoto('refining', 0);
      } catch (err) {
        console.warn('Photo mode failed to build the scene; staying on the fast render.', err);
        tracer.current = null;
        setPhoto('off');
      }
      return;
    }

    pt.renderSample();
    // isCompiling exists at runtime but is missing from the library's typings.
    if ((pt as WebGLPathTracer & { isCompiling: boolean }).isCompiling) {
      // The first trace compiles a very large shader (tens of seconds on some GPUs); the fast render shows meanwhile.
      setPhoto('preparing');
    } else if (pt.samples >= MAX_SAMPLES) {
      pt.pausePathTracing = true;
      setPhoto('ready', 1);
    } else {
      // Rounded to whole percent so the store (and the button label) updates at most ~100 times.
      setPhoto('refining', Math.floor((pt.samples / MAX_SAMPLES) * 100) / 100);
    }
  }, 1);

  return <TracedFloor />;
}

/**
 * The studio floor as the path tracer sees it: the same red grid (10 cm tiles, a Nismo-red line
 * every 50 cm) on a slightly glossy surface, fading out with distance like the raster grid. It
 * receives real shadows and reflections. Hidden from the fast render (`traceOnly`).
 */
function TracedFloor() {
  const { map, alphaMap, footprint } = useMemo(() => {
    // One 50 cm section, tiled.
    const tile = document.createElement('canvas');
    tile.width = tile.height = 500;
    const t = tile.getContext('2d')!;
    t.fillStyle = '#ffffff';
    t.fillRect(0, 0, 500, 500);
    // Physical line widths (2.5 / 4 mm): thinner lines average out to nearly nothing once traced.
    t.strokeStyle = '#e3a6ab';
    t.lineWidth = 2.5;
    for (let i = 100; i < 500; i += 100) {
      t.beginPath();
      t.moveTo(i, 0);
      t.lineTo(i, 500);
      t.moveTo(0, i);
      t.lineTo(500, i);
      t.stroke();
    }
    t.strokeStyle = '#c3002f';
    t.lineWidth = 4;
    t.strokeRect(0, 0, 500, 500);
    const map = new THREE.CanvasTexture(tile);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;

    // Opaque near the car, fading to transparent (the CSS backdrop) with distance.
    const fade = document.createElement('canvas');
    fade.width = fade.height = 512;
    const f = fade.getContext('2d')!;
    const g = f.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.35, '#fff');
    g.addColorStop(1, '#000');
    f.fillStyle = g;
    f.fillRect(0, 0, 512, 512);
    const alphaMap = new THREE.CanvasTexture(fade);
    map.repeat.set(FLOOR_SIZE / 0.5, FLOOR_SIZE / 0.5);

    // Soft footprint under the car (same falloff as the raster ground occlusion), used as a
    // matte-black decal's alpha: an even studio environment lights the floor from all around,
    // so the real occlusion alone reads too faint for a grounded studio look.
    const foot = document.createElement('canvas');
    foot.width = foot.height = 256;
    const c = foot.getContext('2d')!;
    const r = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    // The tracer reads alpha maps through an sRGB→linear curve, so the stops are pre-encoded
    // (value = alpha^(1/2.2)) to land on the raster footprint's alphas: 0.85, 0.6, 0.22, 0.
    const stop = (at: number, alpha: number) => {
      const v = Math.round(255 * Math.pow(alpha, 1 / 2.2));
      r.addColorStop(at, `rgb(${v},${v},${v})`);
    };
    stop(0, 0.85);
    stop(0.5, 0.6);
    stop(0.78, 0.22);
    stop(1, 0);
    c.fillStyle = r;
    c.fillRect(0, 0, 256, 256);
    const footprint = new THREE.CanvasTexture(foot);
    return { map, alphaMap, footprint };
  }, []);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0} visible={false} userData={{ traceOnly: true }}>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial color="#e2e2e2" map={map} alphaMap={alphaMap} transparent roughness={0.55} metalness={0} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.002}
        scale={[6.1, 3.0, 1]}
        visible={false}
        userData={{ traceOnly: true }}
      >
        <planeGeometry />
        {/* No specular: at grazing angles a dielectric would mirror the bright studio and cancel the darkening. */}
        <meshPhysicalMaterial
          color="#000"
          alphaMap={footprint}
          transparent
          opacity={1}
          roughness={1}
          metalness={0}
          specularIntensity={0}
        />
      </mesh>
    </>
  );
}
