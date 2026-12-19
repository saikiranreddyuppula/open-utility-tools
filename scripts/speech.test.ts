import { expect, test } from 'bun:test';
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
