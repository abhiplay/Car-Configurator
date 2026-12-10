import * as THREE from 'three';
import type { InteriorSurface, MirrorFinish, PaintFinish } from '../domain/types';

/** Physical parameters for each paint finish. Metallic is a material difference, not only a colour. */
export function paintParams(finish: PaintFinish) {
  return finish === 'metallic'
    ? { metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 }
    : { metalness: 0.05, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 };
}

export function applyPaint(material: THREE.MeshPhysicalMaterial, color: string, finish: PaintFinish) {
  material.color.set(color);
  Object.assign(material, paintParams(finish));
  material.needsUpdate = true;
}

let carbonTexture: THREE.CanvasTexture | null = null;

/** Small procedural twill weave so carbon fibre reads as a material, without any downloaded asset. */
export function getCarbonTexture(): THREE.CanvasTexture {
  if (carbonTexture) return carbonTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#101113';
  ctx.fillRect(0, 0, size, size);
  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const even = ((x + y) / cell) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, even ? x + cell : x, even ? y : y + cell);
      g.addColorStop(0, '#2a2c30');
      g.addColorStop(0.5, '#4a4d52');
      g.addColorStop(1, '#1c1d20');
      ctx.fillStyle = g;
      ctx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }
  carbonTexture = new THREE.CanvasTexture(canvas);
  carbonTexture.wrapS = carbonTexture.wrapT = THREE.RepeatWrapping;
  carbonTexture.repeat.set(3, 3);
  carbonTexture.colorSpace = THREE.SRGBColorSpace;
  return carbonTexture;
}

/** Mirror caps either share the body paint material or get their own finish. */
export function createMirrorFinishMaterial(finish: Exclude<MirrorFinish, 'body-colour'>) {
  if (finish === 'carbon-fibre') {
    return new THREE.MeshPhysicalMaterial({
      map: getCarbonTexture(),
      metalness: 0.3,
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: '#0c0c0d',
    metalness: 0.1,
    roughness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
  });
}

/** Surface response for interior trims; alcantara gets a soft fabric sheen. */
export function applyInterior(material: THREE.MeshPhysicalMaterial, color: string, surface: InteriorSurface) {
  material.color.set(color);
  const params: Record<InteriorSurface, Partial<THREE.MeshPhysicalMaterialParameters>> = {
    alcantara: { roughness: 0.95, metalness: 0, sheen: 1, sheenRoughness: 0.6, clearcoat: 0 },
    leather: { roughness: 0.5, metalness: 0, sheen: 0, clearcoat: 0.25, clearcoatRoughness: 0.4 },
    gloss: { roughness: 0.08, metalness: 0.1, sheen: 0, clearcoat: 1, clearcoatRoughness: 0.03 },
    satin: { roughness: 0.6, metalness: 0, sheen: 0, clearcoat: 0 },
  };
  material.setValues(params[surface]);
  material.sheenColor.set(color).offsetHSL(0, 0, 0.15);
  material.needsUpdate = true;
}
