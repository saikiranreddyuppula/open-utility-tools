import { toRoman } from '../../../lib/math/roman';
import { cases } from '../../../lib/text/case';
import { addBusinessDays } from './time/add-business-days';
import { isGregorianLeapYear } from './time/leap-year-checker';
import { getToolBySlug } from './tools';

export type AgentResult =
  | { ok: true; value: string | boolean }
  | { ok: false; code: 'UNKNOWN_TOOL' | 'UNSUPPORTED_TOOL' | 'INVALID_INPUT'; message: string };

type Field =
  | { type: 'integer'; minimum: number; maximum: number }
  | { type: 'string'; maxLength: number; pattern?: string };

type Operation = {
  slug: string;
  description: string;
  fields: Record<string, Field>;
  example: { input: Record<string, string | number>; output: string | boolean };
  compute: (input: Record<string, unknown>) => string | boolean;
};

// Fixed dispatch only. Never resolve paths or execute code from caller input.
const operations: Operation[] = [
  {
    slug: 'roman-numerals',
    description: 'Convert an integer to a canonical Roman numeral.',
    fields: { value: { type: 'integer', minimum: 1, maximum: 3999 } },
    example: { input: { value: 42 }, output: 'XLII' },
    compute: ({ value }) => toRoman(value as number),
  },
  {
    slug: 'case-converter',
    description: 'Convert a label or identifier to kebab-case.',
    fields: { text: { type: 'string', maxLength: 4096 } },
    example: { input: { text: 'Open Utility Tools' }, output: 'open-utility-tools' },
    compute: ({ text }) => cases.kebab(text as string),
  },
  {
    slug: 'json-formatter',
    description: 'Minify JSON text using JS parsing. Duplicate keys collapse and numeric precision follows JS Number.',
    fields: { text: { type: 'string', maxLength: 65536 } },
    example: { input: { text: '{ "a": 1 }' }, output: '{"a":1}' },
    compute: ({ text }) => JSON.stringify(JSON.parse(text as string)),
  },
  {
    slug: 'leap-year-checker',
    description: 'Check whether a Gregorian year is a leap year.',
    fields: { year: { type: 'integer', minimum: 1, maximum: 9999 } },
    example: { input: { year: 2000 }, output: true },
    compute: ({ year }) => isGregorianLeapYear(year as number),
  },
  {
    slug: 'add-business-days',
    description: 'Shift a local calendar date (YYYY-MM-DD, years 1000-8999) by weekdays. Excludes weekends only.',
    fields: {
      start: { type: 'string', maxLength: 10, pattern: '^[1-8][0-9]{3}-[0-9]{2}-[0-9]{2}$' },
      count: { type: 'integer', minimum: -1000, maximum: 1000 },
    },
    example: { input: { start: '2026-06-05', count: 1 }, output: '2026-06-08' },
    compute: ({ start, count }) => addBusinessDays(start as string, count as number).date,
  },
];

function descriptor(op: Operation) {
  return {
    schemaVersion: 1 as const,
    capability: 'agent' as const,
    runtime: 'local-esm' as const,
    slug: op.slug,
    description: op.description,
    inputSchema: {
      type: 'object' as const, required: Object.keys(op.fields), additionalProperties: false,
      properties: structuredClone(op.fields),
    },
    outputSchema: { type: typeof op.example.output === 'boolean' ? 'boolean' as const : 'string' as const },
    example: structuredClone(op.example),
  };
}

export type AgentDescriptor = ReturnType<typeof descriptor>;

/** Search only the supported execution surface. No network calls. */
export function discover(query = ''): AgentDescriptor[] {
  const terms = query.toLowerCase().split(/[\s-]+/);
  return operations.filter(op => {
    const text = (op.slug + ' ' + op.description).toLowerCase();
    return terms.every(term => text.includes(term));
  }).map(descriptor);
}

/** Return undefined for unknown slugs, or an explicit non-agent capability. */
export function describe(slug: string) {
  const op = operations.find(entry => entry.slug === slug);
  if (op) return descriptor(op);
  const tool = getToolBySlug(slug);
  if (!tool) return undefined;
  return tool.coreImportPath
    ? { schemaVersion: 1, slug, capability: 'direct', importPath: tool.coreImportPath, webPath: tool.webPath } as const
    : { schemaVersion: 1, slug, capability: 'metadata', webPath: tool.webPath } as const;
}

function valid(field: Field, value: unknown) {
  if (field.type === 'integer') {
    return typeof value === 'number' && Number.isInteger(value) &&
      value >= field.minimum && value <= field.maximum;
  }
  return typeof value === 'string' && Array.from(value.slice(0, field.maxLength * 2 + 1)).length <= field.maxLength &&
    (!field.pattern || new RegExp(field.pattern).test(value));
}

/** Run a bounded operation on a JSON object. Never include input data in errors. */
export function run(slug: string, input: unknown): AgentResult {
  const op = operations.find(entry => entry.slug === slug);
  if (!op) return getToolBySlug(slug)
    ? { ok: false, code: 'UNSUPPORTED_TOOL', message: 'Not available through run. See describe(slug).' }
    : { ok: false, code: 'UNKNOWN_TOOL', message: 'No such tool in this version.' };
  const invalid = (message: string): AgentResult => ({ ok: false, code: 'INVALID_INPUT', message });
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== Object.keys(op.fields).length) {
    return invalid('Expected exactly the fields in inputSchema.');
  }
  const data = input as Record<string, unknown>;
  for (const [key, field] of Object.entries(op.fields)) {
    if (!Object.hasOwn(data, key) || !valid(field, data[key])) return invalid('Check field: ' + key);
  }
  try {
    return { ok: true, value: op.compute(data) };
  } catch {
    return invalid('Check the format in the operation description.');
  }
}
