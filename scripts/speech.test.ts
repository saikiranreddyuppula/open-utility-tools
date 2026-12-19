import { expect, test } from 'bun:test';
import { utterances, wave } from '../lib/speech/narration';
import { readNotes, readPdf } from '../lib/speech/document';
import { englishScript, pageRange, passages, sample, validateText } from '../lib/speech/text';
import { getRelatedTools, getToolMeta, TOOLS } from '../lib/registry';
import { searchTools } from '../lib/search';

test('speech readers can be found from search and existing tools', () => {
  for (const [query, slug, parent] of [
    ['text to speech', 'text-to-speech', 'reading-time-estimator'],
    ['pdf to speech', 'pdf-to-speech', 'split-pdf'],
  ]) {
    expect(searchTools(TOOLS, query)[0]?.slug).toBe(slug);
    expect(getToolMeta(slug)?.websiteOnly).toBe(true);
    expect(getRelatedTools(parent).map((t) => t.slug)).toContain(slug);
    expect(getRelatedTools(slug).map((t) => t.slug)).toEqual(getToolMeta(slug)?.relatedTools);
  }
});

test('short utterances preserve order, paragraph breaks and Unicode', () => {
  expect(passages(sample)).toHaveLength(4);
  expect(passages('Hello!\nA second line. “Really?” Yes.')).toEqual([
    'Hello!',
    'A second line.',
    '“Really?”',
    'Yes.',
  ]);
  const text = 'a'.repeat(199) + '🦊'.repeat(201) + '你好。';
  const parts = passages(text);
  expect(parts.join('')).toBe(text);
  expect(parts.every((p) => p.length <= 200 && !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(p))).toBe(true);
  expect(passages('  ')).toEqual([]);
});

test('English WAV normalization does not silently drop unsupported scripts or truncate', () => {
  expect(englishScript('Café’s — “menu”')).toBe('Cafe\'s  -  "menu"');
  expect(() => englishScript('Hello 世界')).toThrow('English');
  expect(() => englishScript('ab '.repeat(2001))).toThrow('6,000');
  expect(() => englishScript('b'.repeat(201))).toThrow('200');
  expect(validateText('English తెలుగు 漢字')).toBeUndefined();
  expect(validateText('z'.repeat(75001))).toContain('75,000');
});

test('ranges are inclusive, bounded and ordered', () => {
  expect(pageRange('2', '31', 33)).toEqual({ first: 2, last: 31 });
  for (const [a, b] of [
    ['2', '1'],
    ['', '2'],
    ['0', '2'],
    ['1.5', '2'],
    ['2', '51'],
    ['1', '31'],
  ]) {
    expect(() => pageRange(a, b, 50)).toThrow();
  }
});

test('file readers reject binary, oversized, empty and invalid inputs', async () => {
  const f = (body: BlobPart) => new File([body], 'sample');
  expect(await readNotes(f('\uFEFFRésumé'))).toBe('Résumé');
  await expect(readNotes(f(' '))).rejects.toThrow('words');
  await expect(readNotes(f('A\0B'))).rejects.toThrow('control');
  await expect(readNotes(f(new Uint8Array([255])))).rejects.toThrow('UTF-8');
  await expect(readNotes(f('a'.repeat(300001)))).rejects.toThrow('300 KB');
  await expect(readPdf(f('broken'), new AbortController().signal)).rejects.toThrow('valid PDF');
});

test('Kokoro respects vocabulary IDs and bounds long pronunciations without truncation', () => {
  expect(utterances('Hello. Yes!', (s) => (s === 'Hello.' ? 'a.' : 'b!'))).toEqual([[43, 4, 16, 44, 5]]);
  const groups = utterances('123', () => 'a '.repeat(601));
  expect(groups.every((g) => g.length <= 240)).toBe(true);
  expect(groups.flat().filter((id) => id === 43)).toHaveLength(601);
  expect(() => utterances('x', () => '')).toThrow('No speech');
  expect(() => utterances('z', () => 'a'.repeat(500))).toThrow('Word too long');
});

test('24 kHz mono WAV preserves chunk order and clips out-of-range PCM', async () => {
  const file = wave([new Float32Array([-2, -0.5]), new Float32Array([0, 0.5, 2])]);
  const bytes = new DataView(await file.arrayBuffer());
  expect(bytes.getUint32(4, true)).toBe(46);
  expect(bytes.getUint32(24, true)).toBe(24000);
  expect(bytes.getUint32(40, true)).toBe(10);
  expect(Array.from({ length: 5 }, (_, i) => bytes.getInt16(44 + 2 * i, true))).toEqual([
    -32768, -16384, 0, 16384, 32767,
  ]);
  expect(() => wave([])).toThrow('Empty audio');
});
