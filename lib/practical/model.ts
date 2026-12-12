import type { ToolCategory } from '../registry/types';

export type Field = {
  label: string;
  example: string;
  type: 'text' | 'area' | 'date' | 'time' | 'number' | 'select';
  choices?: string[];
  min?: number;
  max?: number;
  whole?: boolean;
  optional?: boolean;
};
export type Values = Record<string, string>;
export type Utility = {
  slug: string;
  name: string;
  category: ToolCategory;
  description: string;
  tags: string[];
  help: string;
  fields: Record<string, Field>;
  run: (values: Values) => string;
  extension?: string;
};

export const line = (label: string, example: string): Field => ({ label, example, type: 'text' });
export const area = (label: string, example: string): Field => ({ label, example, type: 'area' });
export const num = (label: string, value: number, min = 0, max = 1e9, whole = false): Field => ({
  label,
  example: String(value),
  type: 'number',
  min,
  max,
  whole,
});
export const count = (label: string, value: number, max = 10000, min = 1) =>
  num(label, value, min, max, true);
export const pick = (label: string, ...choices: string[]): Field => ({
  label,
  example: choices[0]!,
  choices,
  type: 'select',
});
export const clock = (example: string, label = 'Start time'): Field => ({
  label,
  example,
  type: 'time',
});
export const day = (label: string, example: string): Field => ({ label, example, type: 'date' });
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function evaluate(tool: Utility, raw: Values) {
  const values: Values = {};
  for (const [key, f] of Object.entries(tool.fields)) {
    const value = raw[key] ?? '';
    check(value.trim() || f.optional, 'Enter ' + f.label.toLowerCase() + '.');
    check(value.length <= 200000, 'Limit each field to 200,000 characters.');
    if (f.type === 'text') check(value.length <= 2000, 'Limit text to 2,000 characters.');
    if (f.type === 'number') {
      check(
        Number.isFinite(+value) &&
          +value >= f.min! &&
          +value <= f.max! &&
          (!f.whole || Number.isInteger(+value)),
        f.label +
          ' needs ' +
          (f.whole ? 'a whole number' : 'a number') +
          ' from ' +
          f.min +
          ' to ' +
          f.max +
          '.',
      );
    }
    if (f.type === 'date')
      check(
        /^\d{4}-\d\d-\d\d$/.test(value) &&
          Number.isFinite(Date.parse(value)) &&
          new Date(value).toISOString().startsWith(value),
        'Choose a valid calendar date.',
      );
    if (f.type === 'time') check(/^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'Choose a valid time.');
    if (f.choices) check(f.choices.includes(value), 'Choose ' + f.label + '.');
    values[key] = value;
  }
  const result = tool.run(values);
  check(result.length <= 2000000, 'Result too large. Reduce the input.');
  return result;
}
export const examples = (tool: Utility) =>
  Object.fromEntries(Object.entries(tool.fields).map(([k, f]) => [k, f.example]));
export function rows(s: string, limit = 1000) {
  const items = s
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  check(items.length > 0 && items.length <= limit, 'Enter 1 to ' + limit + ' non-empty lines.');
  return items;
}
export function unique(items: string[]) {
  check(new Set(items).size === items.length, 'Names must be unique.');
  return items;
}
export function quantity(s: string, zero = false) {
  const match = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
  const n = match ? Number(match[1] || 0) + Number(match[2]) / Number(match[3]) : Number(s);
  check(
    (match || /^(?:\d+\.?\d*|\.\d+)$/.test(s)) && n <= 1e9 && (zero ? n >= 0 : n > 0),
    'Check quantity "' +
      s.slice(0, 32) +
      '". Use ' +
      (zero ? 'nonnegative' : 'positive') +
      ' numbers or fractions.',
  );
  return n;
}
export function pairs(s: string, zero = false): [string, number][] {
  return rows(s).map((x, i) => {
    const at = x.lastIndexOf(',');
    check(at > 0, 'Line ' + (i + 1) + ' needs a name, then a comma and number.');
    return [x.slice(0, at).trim(), quantity(x.slice(at + 1).trim(), zero)];
  });
}
export const fmt = (x: number) =>
  Number(x.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 });
export const money = (n: number) => n.toFixed(2);
export const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export const pad = (n: number) => String(n).padStart(2, '0');
export function time(n: number) {
  const d = Math.floor(n / 1440),
    m = n - d * 1440;
  return (
    pad(Math.floor(m / 60)) + ':' + pad(m % 60) + (d ? ' (' + (d > 0 ? '+' : '') + d + 'd)' : '')
  );
}
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export function define<K extends string>(
  category: ToolCategory,
  slug: string,
  name: string,
  tags: string,
  description: string,
  help: string,
  fields: Record<K, Field>,
  run: (data: Record<K, string>) => string,
  extension?: string,
): Utility {
  return {
    category,
    slug,
    name,
    tags: tags.split(' '),
    description,
    help,
    fields,
    run: (values) => run(values as Record<K, string>),
    extension,
  };
}
