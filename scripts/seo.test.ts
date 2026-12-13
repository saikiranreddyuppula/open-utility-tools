import { expect, test } from 'bun:test';
import worker from '../worker.js';
import { RELATED_TASKS } from '../lib/registry/related';
import { getRelatedTools, getToolMeta } from '../lib/registry';
import sitemap from '../app/sitemap';
import { buildHomeGraph } from '../lib/seo/jsonld';

const origin = 'https://www.openutilitytools.com';
const serve = (url: string) => worker.fetch(new Request(url), {
  ASSETS: { fetch: () => new Response('asset') },
});

test('single permanent redirect preserving query and path', async () => {
  for (const host of ['http://openutilitytools.com', 'http://www.openutilitytools.com', 'https://openutilitytools.com', origin]) {
    for (const path of ['/developers', '/tools/polynomial-evaluator', '/categories/math']) {
      const response = await serve(host + path + '?example=a%20b');
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(origin + path + '/?example=a%20b');
      expect((await serve(origin + path + '/')).status).toBe(200);
    }
  }
});

test('assets, previews and agent docs remain accessible', async () => {
  for (const url of ['http://localhost/tools/a', 'https://preview.workers.dev/developers',
    origin + '/tools/example/__next._tree.txt', origin + '/og/home.png']) {
    expect((await serve(url)).status).toBe(200);
  }
  expect((await serve(origin + '/catalog.json')).headers.get('Access-Control-Allow-Origin')).toBe('*');
});

test('brand and canonical sitemap', () => {
  expect(buildHomeGraph(1)['@graph'][0]).toMatchObject({ name: 'Open Utility Tools', alternateName: 'OpenUtilityTools' });
  for (const entry of sitemap()) {
    expect(entry.url.startsWith(origin + '/')).toBe(true);
    expect(entry.url.endsWith('/')).toBe(true);
    expect(entry.lastModified).toBeUndefined();
  }
});

test('all follow-up tasks are distinct and routable', () => {
  for (const [slug, targets] of RELATED_TASKS) {
    expect(getToolMeta(slug)).toBeDefined();
    expect(new Set([slug, ...targets]).size).toBe(4);
    expect(getRelatedTools(slug).map(t => t.slug)).toEqual(targets);
  }
});

test('retired Markdown generator has an equivalent, not a catch-all fallback', async () => {
  expect(getToolMeta('generate-markdown-table')?.name).toBe('Markdown Table Generator');
  const response = await serve('http://openutilitytools.com/tools/web-markdown-table-generator?example=1');
  expect(response.headers.get('location')).toBe(origin + '/tools/generate-markdown-table/?example=1');
  expect((await serve(origin + '/tools/fullwidth-text/')).headers.has('location')).toBe(false);
});
