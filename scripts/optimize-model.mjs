/**
 * Optimise the source vehicle GLB for the web.
 *
 *   npm run optimize:model
 *
 * assets-src/gtr-nismo.source.glb  →  public/models/gtr-nismo.glb
 *
 * - Converts legacy spec/gloss materials to metal/rough (three.js no longer reads spec/gloss).
 * - Dedupes data, drops unused nodes/textures, welds and reorders vertices.
 * - Resizes textures to ≤1024px and re-encodes them as WebP.
 * - Quantises and compresses geometry with EXT_meshopt_compression.
 *
 * Material names are preserved — the viewer binds paint, rims and mirrors by material name.
 * Meshes are NOT joined or simplified, so the per-material parts stay addressable.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, metalRough, meshopt, prune, reorder, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const input = process.argv[2] ?? 'assets-src/gtr-nismo.source.glb';
const output = process.argv[3] ?? 'public/models/gtr-nismo.glb';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(input);

await doc.transform(
  metalRough(),
  dedup(),
  prune(),
  weld(),
  reorder({ encoder: MeshoptEncoder }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024] }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);

await io.write(output, doc);

const mb = (p) => (statSync(p).size / 1024 / 1024).toFixed(2) + ' MB';
console.log(`${input} (${mb(input)}) → ${output} (${mb(output)})`);
console.log('materials:', doc.getRoot().listMaterials().map((m) => m.getName()).join(', '));
