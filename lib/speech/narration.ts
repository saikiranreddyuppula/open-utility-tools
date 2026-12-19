import vocab from './vocab.json';
import { passages } from './text';

// Kokoro is most consistent around 100–200 phonemes. Group short sentences
// and split expanded numbers at word boundaries, well below its 510-token cap.
export function utterances(script: string, phonemize: (text: string) => string) {
  const groups: string[] = [];
  const table: Record<string, number> = vocab;
  for (const sentence of passages(script)) {
    let part = phonemize(sentence).trim();
    if (!part) continue;
    while (part.length > 240) {
      const split = part.lastIndexOf(' ', 220);
      if (split < 1) throw Error('Word too long');
      groups.push(part.slice(0, split));
      part = part.slice(split).trimStart();
    }
    const last = groups.at(-1);
    if (last && last.length + part.length < 200) groups[groups.length - 1] += ' ' + part;
    else groups.push(part);
  }
  const chunks = groups.map((s) =>
    Array.from(s, (c) => table[c]).filter((id): id is number => id !== undefined),
  );
  if (!chunks.length || chunks.some((ids) => !ids.length)) throw Error('No speech');
  return chunks;
}

export function wave(samples: Float32Array[]) {
  const count = samples.reduce((n, chunk) => n + chunk.length, 0);
  if (!count) throw Error('Empty audio');
  const buffer = new ArrayBuffer(44 + 2 * count);
  const view = new DataView(buffer);
  for (const [offset, value] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data'],
  ] as const) {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  }
  view.setUint32(4, buffer.byteLength - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, count * 2, true);
  let pos = 44;
  for (const chunk of samples) {
    for (const sample of chunk) {
      view.setInt16(pos, Math.max(-32768, Math.min(32767, Math.round(sample * 32768))), true);
      pos += 2;
    }
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
