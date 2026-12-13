import { expect, it } from 'vitest';
import { describe, discover, run } from '../src/agent';

it('round trips every machine-readable example', () => {
  expect(discover()).toHaveLength(5);
  for (const tool of discover()) {
    expect(describe(tool.slug)).toEqual(tool);
    expect(run(tool.slug, tool.example.input)).toEqual({ ok: true, value: tool.example.output });
    expect(typeof tool.example.output).toBe(tool.outputSchema.type);
  }
});

it('separates discovery, direct imports and metadata', () => {
  expect(discover('ROMAN integer').map(d => d.slug)).toEqual(['roman-numerals']);
  expect(describe('age-calculator')?.capability).toBe('direct');
  expect(describe('polynomial-evaluator')?.capability).toBe('metadata');
  expect(describe('not-a-real-tool')).toBeUndefined();
  expect(run('age-calculator', {})).toMatchObject({ code: 'UNSUPPORTED_TOOL' });
  expect(run('constructor', {})).toMatchObject({ code: 'UNKNOWN_TOOL' });
});

it.each([
  ['roman-numerals', { value: 0 }], ['roman-numerals', { value: 3.5 }],
  ['roman-numerals', { value: '7' }], ['case-converter', { text: 'a'.repeat(4097) }],
  ['leap-year-checker', { year: 2000, extra: true }], ['case-converter', null],
  ['json-formatter', { text: 'private-invalid' }], ['add-business-days', { start: '2025-02-29', count: 2 }],
  ['add-business-days', { start: '2026-01-01', count: 1001 }],
] as const)('rejects malformed %s input', (slug, input) => {
  const result = run(slug, input);
  expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  expect(JSON.stringify(result)).not.toContain('private-invalid');
});
