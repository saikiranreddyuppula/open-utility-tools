import { assets } from './text';

// Built-in AI is still missing from some DOM type libraries.
type BrowserSummary = {
  availability(options: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options: object): Promise<{
    summarize(text: string, options: { signal: AbortSignal }): Promise<string>;
    destroy(): void;
  }>;
};

const options = {
  type: 'tldr',
  length: 'short',
  format: 'plain-text',
  expectedInputLanguages: ['en'],
  outputLanguage: 'en',
};
const builtin = () => (window as Window & { Summarizer?: BrowserSummary }).Summarizer;
type Report = (progress: string) => void;

export async function availability() {
  try {
    return (await builtin()?.availability(options)) ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function chromeSummary(text: string, signal: AbortSignal, report: Report) {
  const api = builtin();
  if (!api) throw Error('Browser AI is unavailable. Try the small model instead.');
  // Call create directly from the click to preserve transient user activation.
  const session = await api.create({
    ...options,
    signal,
    monitor(m: EventTarget) {
      m.addEventListener('downloadprogress', (e) =>
        report('Browser model ' + Math.round((e as ProgressEvent).loaded * 100) + '%'),
      );
    },
  });
  try {
    signal.throwIfAborted();
    report('Writing a summary on this device…');
    return await session.summarize(text, { signal });
  } finally {
    session.destroy();
  }
}

export const modelUrl =
  'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf';
const sha256 = '2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d';
const size = 105_454_432;
const cacheName = 'speech-smol-v1';

export async function hasModel() {
  return !!(await (await caches.open(cacheName)).match(modelUrl));
}

export async function removeModel() {
  await caches.delete(cacheName);
}

async function weights(signal: AbortSignal, report: Report, file?: File) {
  if (file && file.size !== size) throw Error('Choose the exact SmolLM2 Q4_K_M file linked below.');
  if (!window.isSecureContext) throw Error('Open the HTTPS version of this tool to verify a local model.');
  const cache = await window.caches?.open(cacheName).catch(() => undefined);
  const stored = file ? undefined : await cache?.match(modelUrl).catch(() => undefined);
  // Only this fixed asset URL goes to the model host. No source, filename or referrer.
  const response = file
    ? new Response(file)
    : stored ??
      (await fetch(modelUrl, {
        signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }).catch(() => {
        throw Error('Model download failed. Try loading the linked file from your device.');
      }));
  const reader = response.body?.getReader();
  if (!response.ok || !reader)
    throw Error('Could not download the model. Check your connection and try again.');
  const data = new Uint8Array(size);
  let written = 0;
  let previous = -1;
  while (true) {
    signal.throwIfAborted();
    const { value, done } = await reader.read();
    if (done) break;
    if (written + value.length > size) {
      await reader.cancel();
      throw Error('The model exceeds the expected size.');
    }
    data.set(value, written);
    written += value.length;
    const percent = Math.floor((written / size) * 100);
    if (previous !== percent)
      report((stored || file ? 'Reading' : 'Downloading') + ' model · ' + percent + '%');
    previous = percent;
  }
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (written !== size || hex !== sha256) {
    if (stored) await cache?.delete(modelUrl);
    throw Error('The model failed verification. Please retry the download.');
  }
  signal.throwIfAborted();
  const blob = new Blob([data]);
  if (!stored) await cache?.put(modelUrl, new Response(blob)).catch(() => {});
  return blob;
}

export async function gpuAvailable() {
  try {
    const adapter = await navigator.gpu?.requestAdapter();
    return !!adapter && !adapter.info?.isFallbackAdapter;
  } catch {
    return false;
  }
}

export async function smallSummary(
  text: string,
  signal: AbortSignal,
  report: Report,
  useGPU: boolean,
  file?: File,
) {
  const { Wllama, CacheManager } = await import('@wllama/wllama');
  // We supply a verified Blob and manage the optional cache above. The default
  // Wllama backend requires OPFS even when loading a Blob (unavailable in some browsers).
  const cacheManager = new CacheManager([
    {
      isSupported: () => true,
      read: async () => null,
      getSize: async () => -1,
      list: async () => [],
      write: async () => {
        throw Error('Model storage is managed by the reader.');
      },
      delete: async () => {},
    },
  ]);
  const model = await weights(signal, report, file);
  async function run(gpu: boolean) {
    signal.throwIfAborted();
    const llm = new Wllama({ default: assets + '/wllama.wasm' }, { suppressNativeLog: true, cacheManager });
    llm.setCompat({ wasm: assets + '/compat.wasm' });
    const stop = () => {
      void llm.exit().catch(() => {});
    };
    signal.addEventListener('abort', stop, { once: true });
    try {
      report(gpu ? 'Starting with WebGPU…' : 'Starting on CPU…');
      await llm.loadModel([model], { n_ctx: 2048, n_threads: 1, n_gpu_layers: gpu ? 99 : 0 });
      signal.throwIfAborted();
      const content =
        'What is the main point of this text? Answer in one sentence, fewer than 15 words.\n\n' + text;
      if ((await llm.tokenize(content)).length > 1850)
        throw Error('Select a shorter passage for this model.');
      report('Writing a summary on this device…');
      const answer = await llm.createChatCompletion({
        messages: [{ role: 'user', content }],
        stream: false,
        temperature: 0,
        max_tokens: 64,
        abortSignal: signal,
      });
      const choice = answer.choices[0];
      if (choice?.finish_reason !== 'stop') return '';
      return choice.message.content?.trim() ?? '';
    } finally {
      signal.removeEventListener('abort', stop);
      if (!signal.aborted) await llm.exit();
    }
  }
  try {
    return await run(useGPU);
  } catch (e) {
    if (!useGPU || signal.aborted) throw e;
    return run(false);
  }
}
