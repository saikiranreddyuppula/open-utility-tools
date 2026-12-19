// Keep large, optional runtimes out of the app bundle. No downloads during build.
// Bump the asset path when updating the pinned versions or the worker (SW cache).
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile } from 'node:fs/promises';
import { kokoroAssets } from '../lib/speech/voices';
import { assets } from '../lib/speech/text';

const outdir = 'public' + assets;
await mkdir(outdir, { recursive: true });
for (const [from, to] of [
  ['@echogarden/flite-wasi/flite.wasm', 'flite.wasm'],
  ['@echogarden/flite-wasi/COPYING', 'flite-license.txt'],
  ['@bjorn3/browser_wasi_shim/LICENSE-MIT', 'wasi-license.txt'],
  ['@wllama/wllama/esm/wasm/wllama.wasm', 'wllama.wasm'],
  ['@wllama/wllama-compat/wasm/wllama.wasm', 'compat.wasm'],
  ['@wllama/wllama/LICENCE', 'wllama-license.txt'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.mjs'],
  ['pdfjs-dist/cmaps', 'cmaps'],
  ['pdfjs-dist/LICENSE', 'pdfjs-license.txt'],
]) {
  await cp('node_modules/' + from, outdir + '/' + to, { recursive: true });
}
const built = await Bun.build({
  entrypoints: ['lib/speech/voice-worker.ts'],
  naming: 'flite-speed.js',
  target: 'browser',
  outdir,
  minify: true,
});
if (!built.success) throw new AggregateError(built.logs, 'Voice worker failed to build');

// Compare the six npm pieces to the published ONNX file before serving any.
const dir = 'public' + kokoroAssets;
await mkdir(dir, { recursive: true });
const hash = createHash('sha256');
for (let i = 0; i < 6; i++) {
  const name = 'kokoro-q8.part' + i + '.bin';
  const file = 'node_modules/kokoro-q8-shards/' + name;
  hash.update(await readFile(file));
  await cp(file, dir + name);
}
if (hash.digest('hex') !== 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478')
  throw Error('Unexpected Kokoro Q8 weights');
for (const name of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  await cp('node_modules/onnxruntime-web/dist/' + name, dir + name);
for (const name of ['data', 'licenses', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md'])
  await cp('node_modules/misaki-js/' + name, dir + name, { recursive: true });
const natural = await Bun.build({
  entrypoints: ['lib/speech/natural-worker.ts'],
  target: 'browser',
  outdir: dir,
  minify: true,
});
if (!natural.success) throw new AggregateError(natural.logs, 'Natural voice worker failed to build');
