import { test, expect } from 'bun:test';
import { TOOLS } from '../lib/registry';
import { searchTools } from '../lib/search';
import { runDeveloperTool } from '../lib/developer-tools/core';

const queries = {
  'horner calculator': 'polynomial-evaluator',
  'pdf to text': TOOLS.find((t) => t.slug === 'pdf-to-text')?.slug,
  'merge pdf': 'merge-pdf',
  'roman numeral converter': 'roman-numerals',
  'combine PDFs': 'merge-pdf',
  'SHA-3': 'crypto-sha3-keccak-hash',
  'number lines': 'number-lines',
  'csv to json': 'csv-to-json',
  'JSON to CSV': 'json-to-csv',
  'hue-rotate calculator': 'hue-rotate-calculator',
  'graphql introspection viewer': 'graphql-introspection-viewer',
  'iso week date': 'iso-week-date-converter',
  'indent text': 'indent-text',
  'env to shell': 'env-to-shell-exports',
  'async api validator': 'asyncapi-validator-preview',
  'rgb to lab': 'rgb-to-lab-converter',
  jwt: 'jwt-decoder',
  uuid: 'uuid-generator',
  'pretty print json': 'json-formatter',
  base64: 'base64-text',
  'text wrap': 'text-wrap',
  'color blend modes': 'color-blend-modes-calculator',
  'percent change': 'percent-change',
  'black and white image': 'image-threshold-bw',
  unrelatedmissingtool: undefined,
};
for (const [query, slug] of Object.entries(queries))
  test(query, () => {
    expect(searchTools(TOOLS, query)[0]?.slug).toBe(slug);
  });
const preview = (input?: string) =>
  runDeveloperTool('asyncapi-validator-preview', input ? { input } : {});
test('v3 sample and references', async () => {
  const result = JSON.parse((await preview()).output);
  expect(result.operations[0]).toMatchObject({
    id: 'publishUser',
    action: 'send',
    channel: '#/channels/users',
  });
  expect(result.messages).toContain('users.UserCreated');
  const custom = JSON.parse(
    (
      await preview(
        JSON.stringify({
          asyncapi: '3.0.0',
          info: { title: 'News', version: '1' },
          channels: { news: {} },
          operations: {
            read: {
              action: 'receive',
              channel: { $ref: '#/channels/news' },
              messages: [{ $ref: '#/channels/news/messages/article' }],
            },
          },
        }),
      )
    ).output,
  );
  expect(custom.operations[0].messages).toEqual(['#/channels/news/messages/article']);
});
test('v2 simple YAML', async () => {
  const v2 = await preview(
    'asyncapi: 2.6.0\ninfo:\n  title: News\n  version: "1"\nchannels:\n  events:\n    publish:\n      message:\n        name: Hello',
  );
  expect(JSON.parse(v2.output).messages).toEqual(['Hello']);
});
test('reject malformed JSON and unsupported versions', async () => {
  await expect(preview('{"asyncapi":"3.0.0"')).rejects.toThrow();
  await expect(preview('{"asyncapi":"1.0.0"}')).rejects.toThrow();
});
