import { expect, test } from 'bun:test';
import { unzipSync } from 'fflate';
import { prepare, rename, duplicates, utf8, merge, split, type Task } from '../lib/data/file-tasks';
import { parseCsv } from '../lib/data/csv';
import { getRelatedTools, getToolMeta, TOOLS } from '../lib/registry';
import { searchTools } from '../lib/search';

const file = (name: string, value = 'x') => new File([value], name);
const csv = (data: string) => file('data.csv', data);
function run(task: Task, files: File[], options = {}) {
  const defaults = Object.fromEntries(Object.entries(task.fields).map(([k, f]) => [k, f.example]));
  return prepare(task, files, { ...defaults, ...options });
}
const unzip = (data: string | Uint8Array) => {
  if (typeof data === 'string') throw Error('Expected archive');
  return Object.fromEntries(
    Object.entries(unzipSync(data)).map(([k, v]) => [k, new TextDecoder().decode(v)]),
  );
};

test('discoverable by task, with working inbound and onward links', () => {
  for (const [query, slug, from] of [
    ['bulk rename files', 'batch-file-renamer', 'image-thumbnail-batch'],
    ['find duplicate files', 'duplicate-file-finder', 'file-hash'],
    ['text file to utf8', 'text-file-to-utf8', 'encoding-utf8-byte-inspector'],
    ['utf-16 to utf-8', 'text-file-to-utf8', 'csv-delimiter-converter'],
    ['combine csv', 'merge-csv-files', 'csv-delimiter-converter'],
    ['combine csv files', 'merge-csv-files', 'csv-dedupe'],
    ['split csv file', 'split-csv-file', 'csv-delimiter-converter'],
  ]) {
    expect(searchTools(TOOLS, query)[0]?.slug).toBe(slug);
    expect(getRelatedTools(from).map((t) => t.slug)).toContain(slug);
    expect(getRelatedTools(slug).map((t) => t.slug)).toEqual(getToolMeta(slug)?.relatedTools);
  }
});

test('rename keeps bytes and last extension, checks portable names and collisions', async () => {
  expect(
    unzip(
      (await run(rename, [file('A.TXT'), file('B.bin', '')], { mode: 'Number in order', prefix: 'é-' })).data,
    ),
  ).toEqual({ 'é-001.TXT': 'x', 'é-002.bin': '' });
  expect(
    unzip((await run(rename, [file('foo.TXT')], { mode: 'Replace text', find: 'oo', replace: '$&' })).data),
  ).toEqual({ 'f$&.TXT': 'x' });
  for (const name of ['../a', 'CON.txt', 'a\\b', '__proto__', 'file.', 'folder:x']) {
    await expect(run(rename, [file(name)])).rejects.toThrow(/portable/);
  }
  await expect(run(rename, [file('É.txt'), file('e\u0301.txt')])).rejects.toThrow(/Two files/);
});

test('same names and sizes do not imply equality, empty files count', async () => {
  const { data } = await run(duplicates, [
    file('a'),
    file('a', 'y'),
    file('b'),
    file('c', ''),
    file('d', ''),
  ]);
  expect(data).toContain('2 extra copies · 1 byte');
  expect(data).not.toContain('#2');
  expect(data).toContain('#5  "d"');
  await expect(run(duplicates, [file('a')])).rejects.toThrow(/Choose 2/);
  await expect(run(rename, Array(201).fill(file('a')))).rejects.toThrow(/200 files/);
});

test('strict decoding, BOM handling, nulls and input byte budget', async () => {
  const bytes = (...b: number[]) => [new File([new Uint8Array(b)], 't.txt')];
  expect((await run(utf8, bytes(254, 255, 0, 65), { output: 'With BOM' })).data).toEqual(
    new Uint8Array([239, 187, 191, 65]),
  );
  expect((await run(utf8, bytes(239, 187, 191, 65))).data).toEqual(new Uint8Array([65]));
  for (const bad of [bytes(), bytes(255), bytes(255, 254, 65), bytes(65, 0), bytes(0, 0, 254, 255)]) {
    await expect(run(utf8, bad)).rejects.toThrow();
  }
  await expect(run(utf8, utf8.sample(), { source: 'UTF-8' })).rejects.toThrow(/mark/);
  await expect(run(utf8, [file('huge', 'a'.repeat(4194305))])).rejects.toThrow(/4 MiB/);
});

test('align reordered columns, preserve whitespace, escaped quotes, CRLF and leading zeros', async () => {
  const { data } = await run(merge, [csv('\ufeffid,city\r\n01,"A, B"\r\n'), csv('city,id\n"x""y\r\nz", 2 ')]);
  expect(data).toBe('id,city\r\n01,"A, B"\r\n 2 ,"x""y\r\nz"');
  expect((await run(merge, [csv('id\r""'), csv('id\n0')])).data).toBe('id\r\n""\r\n0');
  for (const bad of ['id', 'id,\n1,2', 'id,id\nx,y', 'ID\nx', 'id\nx,y', 'id\nx"y"', 'id\n"x"y', 'id\n"x']) {
    await expect(run(merge, [csv('id\n1'), csv(bad)])).rejects.toThrow(/data.csv/);
  }
  expect(() => parseCsv('a,b,', ',', { maxCells: 2 })).toThrow(/cells/);
  expect(parseCsv('a\n"open')).toEqual([['a'], ['open']]);
});

test('split by logical records or exact values, never by unsafe paths', async () => {
  const input = [csv('region,n\n../,1\n/,2\n,3\n../,"a\nb"')];
  const parts = unzip((await run(split, input)).data);
  expect(Object.keys(parts)).toEqual(['part-001-_.csv', 'part-002-_.csv', 'part-003-empty.csv']);
  expect(parts['part-001-_.csv']).toBe('region,n\r\n../,1\r\n../,"a\nb"');
  const rows = { mode: 'Row count', rows: '2' };
  expect(unzip((await run(split, input, rows)).data)['part-002.csv']).toBe('region,n\r\n,3\r\n../,"a\nb"');
  await expect(run(split, input, { ...rows, rows: '1.2' })).rejects.toThrow(/whole/);
  await expect(run(split, input, { column: 'missing' })).rejects.toThrow(/region/);
  await expect(
    run(split, [csv('region\n' + Array.from({ length: 201 }, (_, i) => i).join('\n'))]),
  ).rejects.toThrow(/200 parts/);
});
