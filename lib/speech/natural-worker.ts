import { fromUrl } from 'misaki-js';
import { kokoroAssets, profiles } from './voices';
import { utterances, wave } from './narration';

// Cache only static files, never the script or its recording. A page may
// have no controlling service worker yet. Private tabs can lack storage.
const store = self.caches?.open('speech-kokoro-v1').catch(() => undefined);
async function asset(url: URL | string) {
  const cache = await store;
  const saved = await cache?.match(url).catch(() => undefined);
  if (saved) return saved;
  const response = await fetch(url);
  if (response.status !== 200) throw Error('Voice file unavailable');
  await cache?.put(url, response.clone()).catch(() => undefined);
  return response;
}

async function bytes(url: string) {
  return new Uint8Array(await (await asset(url)).arrayBuffer());
}

async function weights() {
  // Each part fits the hosting limit. Avoid buffering a second full copy.
  const model = new Uint8Array(92361116);
  let offset = 0;
  for (let i = 0; i < 6; i++) {
    self.postMessage('Loading voice model · ' + (i + 1) + ' of 6');
    const part = await bytes(kokoroAssets + 'kokoro-q8.part' + i + '.bin');
    model.set(part, offset);
    offset += part.length;
  }
  if (offset !== model.length) throw Error('Incomplete voice model');
  return model;
}

self.onmessage = async ({ data }: MessageEvent<{ script: string; speed: number; voice: string }>) => {
  try {
    const { script, speed, voice } = data;
    const root = self.location.origin + kokoroAssets;
    const ort: typeof import('onnxruntime-web') = await import(root + 'ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = root;
    const [model, style, phonemize, wasm] = await Promise.all([
      weights(),
      bytes(profiles + voice + '.bin'),
      fromUrl(root + 'data/', { fetch: asset })(voice.startsWith('b') ? 'gb' : 'us'),
      bytes(root + 'ort-wasm-simd-threaded.wasm'),
    ]);
    ort.env.wasm.wasmBinary = wasm;
    self.postMessage('Preparing pronunciation…');
    const chunks = utterances(script, phonemize);
    const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
    const output: Float32Array[] = [];
    for (const [i, ids] of chunks.entries()) {
      self.postMessage('Recording passage ' + (i + 1) + ' of ' + chunks.length + '…');
      // The style vector is indexed by length before boundary tokens.
      const tensor = new Float32Array(style.buffer, ids.length * 256 * 4, 256);
      const tokens = BigInt64Array.from([0, ...ids, 0], BigInt);
      const result = await session.run({
        input_ids: new ort.Tensor('int64', tokens, [1, tokens.length]),
        style: new ort.Tensor('float32', tensor, [1, 256]),
        speed: new ort.Tensor('float32', [speed], [1]),
      });
      const pcm = result.waveform?.data;
      if (!(pcm instanceof Float32Array) || !pcm.length) throw Error('Empty voice');
      output.push(pcm);
    }
    self.postMessage(wave(output));
  } catch {
    self.postMessage(null);
  }
};
