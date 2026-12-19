import { zipSync } from 'fflate';
import { check, line, pick, type Field, type Values } from '../practical/model';
import { parseCsv, toCsv } from './csv';

export type Result = {
  filename: string;
  data: string | Uint8Array;
  summary: string;
  preview: string;
};
export type Task = {
  help: string;
  example: string;
  sample: () => File[];
  min: number;
  max: number;
  mib: number;
  csv?: boolean;
  fields: Record<string, Field & { when?: string }>;
  process: (files: File[], options: Values, onHeaders?: (names: string[]) => void) => Promise<Result>;
};

export async function prepare(
  task: Task,
  files: File[],
  options: Values,
  onHeaders?: (names: string[]) => void,
) {
  check(
    files.length >= task.min && files.length <= task.max,
    task.max === 1 ? 'Choose one file.' : `Choose ${task.min} to ${task.max} files.`,
  );
  check(
    files.reduce((n, file) => n + file.size, 0) <= task.mib * 1024 ** 2,
    `Choose smaller files, up to ${task.mib} MiB in total.`,
  );
  for (const [key, field] of Object.entries(task.fields)) {
    if (field.when && field.when !== options.mode) continue;
    const value = options[key] ?? '';
    check(
      value.length <= 256 && (!field.choices || field.choices.includes(value)),
      `Check the ${field.label} field.`,
    );
  }
  return task.process(files, options, onHeaders);
}

const encoder = new TextEncoder();
const bytesLabel = (n: number) => (n === 1 ? '1 byte' : n + ' bytes');
const number = (i: number) => String(i + 1).padStart(3, '0');
const sample = (name: string, text: string) => new File([text], name);

export const rename: Task = {
  min: 1,
  max: 200,
  mib: 32,
  help: 'Select files together. Numbering and replacement keep the final extension. Lowercase applies to the whole name.',
  example: 'Turn MAY.TXT and JUNE.TXT into may.txt and june.txt.',
  sample: () => [sample('MAY.TXT', 'May'), sample('JUNE.TXT', 'June')],
  fields: {
    mode: pick('Rename rule', 'Lowercase', 'Number in order', 'Replace text'),
    prefix: { ...line('Prefix', 'photo-'), when: 'Number in order' },
    find: { ...line('Find (case sensitive)', ''), when: 'Replace text' },
    replace: { ...line('Replace with (blank removes)', ''), when: 'Replace text' },
  },
  async process(files, { mode, prefix, find, replace }) {
    const entries: Record<string, Uint8Array> = Object.create(null);
    const used = new Set<string>();
    const changes = [];
    for (const [i, file] of files.entries()) {
      const dot = file.name.lastIndexOf('.');
      const end = dot > 0 ? dot : file.name.length;
      const stem = file.name.slice(0, end);
      const ext = file.name.slice(end);
      let name = file.name.toLowerCase();
      if (mode === 'Number in order') name = prefix + number(i) + ext;
      if (mode === 'Replace text') {
        check(find, 'Enter the text to find.');
        const next = stem.replaceAll(find, () => replace ?? '');
        check(next.trim(), 'Replacement would leave an empty name.');
        name = next + ext;
      }
      const key = name.normalize('NFC').toUpperCase();
      check(
        !/[<>:"/\\|?*\p{Cc}\p{Bidi_Control}]|[. ]$/u.test(name) &&
          !/^(con|prn|aux|nul|com\d|lpt\d|__proto__) *(\.|$)/i.test(name) &&
          encoder.encode(name).length <= 240,
        `File ${i + 1} needs a shorter, portable name. Try numbering with a simple prefix.`,
      );
      check(!used.has(key), `Two files would be named “${name}”. Try numbering instead.`);
      used.add(key);
      entries[name] = new Uint8Array(await file.arrayBuffer());
      changes.push(`${file.name} → ${name}`);
    }
    return {
      filename: 'renamed.zip',
      data: zipSync(entries, { level: 0 }),
      summary: `${files.length} ${files.length === 1 ? 'file' : 'files'} in ZIP`,
      preview: changes.join('\n'),
    };
  },
};

export const duplicates: Task = {
  min: 2,
  max: 200,
  mib: 32,
  fields: {},
  help: 'Select files together to compare their contents. The report numbers files in selection order. Review matches before removing any copies.',
  example: 'Three files have the same size. Only a.txt and c.txt contain the same five bytes.',
  sample: () => [sample('a.txt', 'hello'), sample('b.txt', 'world'), sample('c.txt', 'hello')],
  async process(files) {
    const groups = new Map<string, { bytes: Uint8Array; names: string[] }>();
    let extra = 0,
      bytes = 0;
    for (const [i, file] of files.entries()) {
      const data = new Uint8Array(await file.arrayBuffer());
      const digest = await crypto.subtle.digest('SHA-256', data);
      const key = Array.from(new Uint8Array(digest)).join(',');
      const match = groups.get(key);
      const name = `#${i + 1}  ${JSON.stringify(file.name)}`;
      if (match) {
        check(
          data.length === match.bytes.length && data.every((v, j) => v === match.bytes[j]),
          'Could not verify a match. Compare the files separately.',
        );
        match.names.push(name);
        extra++;
        bytes += data.length;
      } else groups.set(key, { bytes: data, names: [name] });
    }
    const summary = extra
      ? `${extra} extra ${extra === 1 ? 'copy' : 'copies'} · ${bytesLabel(bytes)}`
      : 'No identical files found';
    const matches = [...groups.values()].filter((g) => g.names.length > 1);
    const preview = [
      `${files.length} files checked`,
      ...matches.map((g, i) => `Group ${i + 1} · ${bytesLabel(g.bytes.length)} each\n${g.names.join('\n')}`),
    ].join('\n\n');
    return { filename: 'duplicates.txt', data: summary + '\n' + preview, summary, preview };
  },
};

function decode(bytes: Uint8Array, source: string) {
  const [a, b, c, d] = bytes;
  check(
    !(a === 255 && b === 254 && c === 0 && d === 0) && !(a === 0 && b === 0 && c === 254 && d === 255),
    'UTF-32 files are unsupported.',
  );
  const bom =
    a === 255 && b === 254
      ? 'UTF-16LE'
      : a === 254 && b === 255
      ? 'UTF-16BE'
      : a === 239 && b === 187 && c === 191
      ? 'UTF-8'
      : '';
  const encoding = source === 'Use BOM or UTF-8' ? bom || 'UTF-8' : source;
  check(!bom || encoding === bom, `The byte order mark indicates ${bom}. Choose that encoding.`);
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`Invalid ${encoding} bytes. Check the source encoding.`);
  }
  check(text.length, 'Choose a file containing text.');
  check(!text.includes('\0'), 'Found null bytes. Check the encoding or choose a text file.');
  return { text, encoding };
}

export const utf8: Task = {
  min: 1,
  max: 1,
  mib: 4,
  help: 'Without a byte order mark (BOM), the default assumes UTF-8. For other files choose the known encoding and check the preview. Line breaks stay intact.',
  example: 'Convert a UTF-16LE file containing Café to five UTF-8 bytes.',
  sample: () => [new File([new Uint8Array([255, 254, 67, 0, 97, 0, 102, 0, 233, 0])], 'menu.txt')],
  fields: {
    source: pick('Source encoding', 'Use BOM or UTF-8', 'UTF-8', 'UTF-16LE', 'UTF-16BE', 'Windows-1252'),
    output: pick('UTF-8 output', 'Without BOM', 'With BOM'),
  },
  async process(files, { source, output }) {
    const file = files[0]!;
    const { text, encoding } = decode(new Uint8Array(await file.arrayBuffer()), source!);
    const data = encoder.encode((output === 'With BOM' ? '\uFEFF' : '') + text);
    return {
      filename: /\.csv$/i.test(file.name) ? 'utf8.csv' : 'utf8.txt',
      data,
      summary: `${encoding} → UTF-8 · ${bytesLabel(data.length)}`,
      preview: text,
    };
  },
};

async function readTable(file: File, remaining = 200000) {
  try {
    const { text } = decode(new Uint8Array(await file.arrayBuffer()), 'UTF-8');
    const [headers, ...rows] = parseCsv(text, ',', { maxCells: remaining });
    check(
      headers?.length && headers.every((h) => h.trim()) && new Set(headers).size === headers.length,
      'Give each column a unique, nonempty header.',
    );
    check(
      headers.every((h) => h.length <= 256),
      'Limit each column name to 256 characters.',
    );
    check(headers.length <= 500 && rows.length > 0, 'Use up to 500 columns and at least one data row.');
    const bad = rows.findIndex((row) => row.length !== headers.length);
    check(bad === -1, `Record ${bad + 2} must have ${headers.length} fields.`);
    return { headers, rows };
  } catch (error) {
    throw new Error(file.name + ' — ' + (error instanceof Error ? error.message : 'Check this file.'));
  }
}

// Keep a one-column empty record distinct from a trailing newline.
function writeTable(headers: string[], rows: string[][]) {
  return [headers, ...rows]
    .map((row) => (row.length === 1 && row[0] === '' ? '""' : toCsv([row])))
    .join('\r\n');
}

export const merge: Task = {
  min: 2,
  max: 50,
  mib: 4,
  csv: true,
  fields: {},
  help: 'Select exports together. Each must have the same exact header names. The first file sets column order. All rows, including duplicates, are kept.',
  example: 'Stack May and June sales. June lists units first, so its columns move to match May.',
  sample: () => [sample('may.csv', 'month,units\nMay,4'), sample('june.csv', 'units,month\n7,June')],
  async process(files) {
    const { headers, rows } = await readTable(files[0]!);
    for (const file of files.slice(1)) {
      const next = await readTable(file, 200000 - (rows.length + 1) * headers.length);
      const positions = new Map(next.headers.map((h, i) => [h, i]));
      check(
        headers.length === positions.size && headers.every((h) => positions.has(h)),
        `${file.name} — match the header names in ${files[0]!.name}, including spaces and case.`,
      );
      const order = headers.map((h) => positions.get(h)!);
      for (const row of next.rows) rows.push(order.map((i) => row[i]!));
    }
    const data = writeTable(headers, rows);
    return {
      filename: 'merged.csv',
      data,
      summary: `${rows.length} data rows · ${headers.length} ${headers.length === 1 ? 'column' : 'columns'}`,
      preview: data,
    };
  },
};

export const split: Task = {
  min: 1,
  max: 1,
  mib: 4,
  csv: true,
  help: 'Keep up to 200 parts. Column values match exactly, including case and spaces. The first row of each part contains the original headers.',
  example: 'Split three orders into East and West files. The two East orders stay together.',
  sample: () => [sample('orders.csv', 'region,id\nEast,01\nWest,02\nEast,03')],
  fields: {
    mode: pick('Split by', 'Column value', 'Row count'),
    column: { ...line('Column name', ''), when: 'Column value' },
    rows: { ...line('Data rows per file', '1000'), when: 'Row count' },
  },
  async process(files, options, onHeaders) {
    const { headers, rows } = await readTable(files[0]!);
    const byColumn = options.mode === 'Column value';
    onHeaders?.(headers);
    const column = options.column ? headers.indexOf(options.column) : 0;
    const size = Number(options.rows);
    if (byColumn)
      check(
        column >= 0,
        'Use an exact column name from the header. Available names include ' +
          headers.slice(0, 10).join(', ').slice(0, 250) +
          '.',
      );
    else
      check(
        /^[1-9]\d*$/.test(options.rows ?? '') && size <= 200000,
        'Enter a whole number from 1 to 200,000.',
      );
    const parts = new Map<string, string[][]>();
    for (const [i, row] of rows.entries()) {
      const key = byColumn ? row[column]! : String(Math.floor(i / size));
      if (!parts.has(key)) parts.set(key, []);
      check(parts.size <= 200, 'Over 200 parts. Increase the row count or pick another column.');
      parts.get(key)!.push(row);
    }
    check(
      encoder.encode(toCsv([headers])).length * parts.size <= 4 * 1024 ** 2,
      'Repeated headers are too large. Use fewer parts or shorter headers.',
    );
    const entries: Record<string, Uint8Array> = {};
    const preview: string[] = [];
    for (const [key, group] of parts) {
      const suffix = byColumn ? '-' + (key.slice(0, 40).replace(/[^a-z0-9_-]+/gi, '_') || 'empty') : '';
      const path = `part-${number(preview.length)}${suffix}.csv`;
      entries[path] = encoder.encode(writeTable(headers, group));
      preview.push(
        `${path} · ${group.length} ${group.length === 1 ? 'row' : 'rows'}` +
          (byColumn ? ' · ' + JSON.stringify(key.slice(0, 80)) : ''),
      );
    }
    return {
      filename: 'parts.zip',
      data: zipSync(entries, { level: 0 }),
      summary: `${rows.length} data ${rows.length === 1 ? 'row' : 'rows'} · ${parts.size} ${
        parts.size === 1 ? 'part' : 'parts'
      }`,
      preview: preview.join('\n'),
    };
  },
};
