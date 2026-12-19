// Keep large, optional runtimes out of the app bundle. No downloads during build.
// Bump the asset path when updating the pinned versions or the worker (SW cache).
import { cp, mkdir } from 'node:fs/promises';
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
  target: 'browser',
  outdir,
  minify: true,
});
if (!built.success) throw new AggregateError(built.logs, 'Voice worker failed to build');
