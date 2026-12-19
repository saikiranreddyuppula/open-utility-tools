// The only filesystem visible to Flite is two in-memory files. Terminating
// this worker also cancels synchronous synthesis and frees the WASM heap.
import { File, OpenFile, PreopenDirectory, WASI } from '@bjorn3/browser_wasi_shim';
import { assets } from './text';

self.onmessage = async ({ data }: MessageEvent<{ voice: 'slt' | 'rms'; script: string; speed: number }>) => {
  try {
    const response = await fetch(assets + '/flite.wasm');
    if (!response.ok) throw Error();
    const synth = await WebAssembly.compile(await response.arrayBuffer());
    const output = new File([]);
    const files = new Map([
      ['in.txt', new File(new TextEncoder().encode(data.script))],
      ['out.wav', output],
    ]);
    const wasi = new WASI(
      [
        'flite',
        '-voice',
        data.voice,
        '--setf',
        'duration_stretch=' + 1 / data.speed,
        '-f',
        'in.txt',
        '-o',
        'out.wav',
      ],
      [],
      [
        new OpenFile(new File([])),
        new OpenFile(new File([])),
        new OpenFile(new File([])),
        new PreopenDirectory('.', files),
      ],
      { debug: false },
    );
    const instance = await WebAssembly.instantiate(synth, { wasi_snapshot_preview1: wasi.wasiImport });
    const status = wasi.start(instance as Parameters<WASI['start']>[0]);
    if (status || output.data.length <= 44) throw Error();
    self.postMessage(new Blob([output.data as BlobPart], { type: 'audio/wav' }));
  } catch {
    self.postMessage(null);
  }
};
