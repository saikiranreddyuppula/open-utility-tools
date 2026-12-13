import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { GET as robots } from '../app/robots.txt/route';
import { CONTENT_SIGNAL, SITE_URL } from '../lib/seo/site';
import catalog from '../public/catalog.json';
import worker from '../worker.js';

const apex = 'https://openutilitytools.com';
const env = {
  ASSETS: {
    fetch(request: Request) {
      const path = new URL(request.url).pathname;
      if (path === '/robots.txt') return robots();
      if (path === '/tools/unknown/' || path.endsWith('missing.md')) return new Response('missing', { status: 404 });
      const page = path.endsWith('/');
      const data = page ? '<html />' : readFileSync(new URL('../public' + path, import.meta.url));
      return new Response(request.method === 'HEAD' ? null : data, {
        headers: { 'Content-Type': page ? 'text/html' : 'text/plain', Vary: 'Accept-Encoding' },
      });
    },
  },
};
const get = (path: string, accept = '*/*', method = 'GET', host = SITE_URL) =>
  worker.fetch(new Request(host + path, { method, headers: { Accept: accept } }), env);
const post = (path: string, body: unknown, headers = {}) => worker.fetch(new Request(SITE_URL + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
}), env);
const rpc = async (path: string, method: string, params = {}) =>
  (await post(path, { id: 1, jsonrpc: '2.0', method, params })).json();

test('robots preserves excluded pages and sets public use preferences', async () => {
  const body = await (await get('/robots.txt')).text();
  expect(body).toContain('User-agent: *\nContent-Signal: ai-train=no, search=yes, ai-input=yes');
  for (const slug of ['favorites', 'recent', 'offline']) expect(body).toContain('Disallow: /' + slug + '/');
  expect(body).toContain('Sitemap: ' + SITE_URL + '/sitemap.xml');
});

test('both origins describe anonymous access without requiring credentials', async () => {
  for (const origin of [apex, SITE_URL]) {
    const response = await get('/auth.md', 'text/markdown', 'GET', origin);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toStartWith('text/markdown');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    const body = await response.text();
    expect(body).toMatch(/^# .*auth\.md/);
    expect(body).toContain('No sign-in or account is required');
    const api = await (await get('/openapi.json', 'application/json', 'GET', origin)).json();
    expect(api.security).toEqual([]);
    for (const path of Object.keys(api.paths)) expect(body).toContain(path);
    const head = await get('/auth.md', '*/*', 'HEAD', origin);
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  }
});

test('homepage links and RFC 9727 relations resolve on both origins', async () => {
  for (const host of [SITE_URL, apex]) {
    const links = (await get('/', '*/*', 'GET', host)).headers.get('link');
    for (const rel of ['api-catalog', 'service-desc', 'service-doc', 'describedby']) {
      expect(links).toContain(`rel="${rel}"`);
    }
    const res = await get('/.well-known/api-catalog', '*/*', 'GET', host);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/linkset+json');
    const { linkset } = await res.json();
    const api = await (await get('/openapi.json')).json();
    expect(linkset.length).toBe(Object.keys(api.paths).length);
    for (const entry of linkset) {
      expect(api.paths[new URL(entry.anchor).pathname]).toBeDefined();
      for (const rel of ['service-desc', 'service-doc']) {
        expect((await get(new URL(entry[rel][0].href).pathname)).status).toBe(200);
      }
    }
  }
});

test('Markdown is opt-in, varies alongside HTML and respects quality and HEAD', async () => {
  for (const accept of ['*/*', 'text/html,*/*', 'text/markdown;q=0', 'text/markdown;q=0.1, text/html']) {
    const response = await get('/', accept);
    expect(response.headers.get('content-type')).toBe('text/html');
    expect(response.headers.get('vary')).toMatch(/Accept-Encoding, Accept/i);
  }
  for (const path of ['/', '/categories/image/', '/developers/', '/tools/roman-numerals/', '/favorites/']) {
    const res = await get(path, 'text/markdown, text/html;q=0.8');
    expect(res.headers.get('content-type')).toContain('text/markdown');
    expect(res.headers.get('vary')).toContain('Accept');
    expect(res.headers.get('content-signal')).toBe(CONTENT_SIGNAL);
    const body = await res.text();
    expect(body).toStartWith('---\nagent:\n');
    expect(body).toContain('endpoint: "' + SITE_URL + '/.well-known/search?q={query}"');
    expect(body).toContain('\n---\n# ');
    const head = await get(path, 'text/markdown', 'HEAD');
    expect(await head.text()).toBe('');
    expect(head.headers.get('content-type')).toContain('text/markdown');
  }
  expect((await get('/tools/unknown/', 'text/markdown')).status).toBe(404);
  expect((await get('/llms/missing.md')).status).toBe(404);
  expect((await get('/catalog.json', 'text/markdown')).headers.get('content-type')).toContain('application/json');
});

test('all advertised tool pages have their own Markdown', async () => {
  for (const tool of catalog.tools) {
    const res = await get(new URL(tool.url).pathname, 'text/markdown');
    expect(await res.text()).toContain('\n# ' + tool.name + '\n');
  }
});

test('skill digests cover the published bytes and match frontmatter', async () => {
  const index = await (await get('/.well-known/agent-skills/index.json')).json();
  expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  expect(index.skills.length).toBeGreaterThan(0);
  for (const skill of index.skills) {
    expect(skill.type).toBe('skill-md');
    const doc = await get(new URL(skill.url).pathname);
    const bytes = Buffer.from(await doc.arrayBuffer());
    expect(skill.digest).toBe('sha256:' + createHash('sha256').update(bytes).digest('hex'));
    expect(bytes.toString()).toContain('name: ' + skill.name + '\n');
  }
});

test('MCP supports public search, exact lookup and catalog reads', async () => {
  const card = await (await get('/.well-known/mcp/server-card.json')).json();
  const path = new URL(card.endpoint).pathname;
  const info = (await rpc(path, 'initialize')).result;
  expect(info.serverInfo).toEqual(card.serverInfo);
  expect(info.capabilities).toEqual(card.capabilities);
  expect((await post(path, { jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
  expect((await rpc(path, 'tools/list')).result.tools).toHaveLength(2);
  const response = await rpc(path, 'tools/call', { name: 'search_tools', arguments: { query: 'merge pdf' } });
  expect(JSON.parse(response.result.content[0].text)[0].slug).toBe('merge-pdf');
  const getTool = await rpc(path, 'tools/call', { name: 'get_tool', arguments: { slug: 'merge-pdf' } });
  expect(JSON.parse(getTool.result.content[0].text)[0].url).toBe(SITE_URL + '/tools/merge-pdf/');
  const { uri } = (await rpc(path, 'resources/list')).result.resources[0];
  const resource = await rpc(path, 'resources/read', { uri });
  expect(JSON.parse(resource.result.contents[0].text).toolCount).toBe(catalog.toolCount);
  expect((await rpc(path, 'tools/call', { name: 'open_tool' })).error.code).toBe(-32602);
  expect((await post(path, {}, { Origin: 'https://elsewhere.invalid' })).status).toBe(403);
  expect((await post(path, 'x'.repeat(9000))).status).toBe(413);
  expect((await get(path)).status).toBe(405);
});

test('A2A and keyword search expose the same public results', async () => {
  const card = await (await get('/.well-known/agent-card.json')).json();
  const path = new URL(card.supportedInterfaces[0].url).pathname;
  const message = { messageId: 'example', role: 'ROLE_USER', parts: [{ text: 'merge pdf' }] };
  const response = await rpc(path, 'SendMessage', { message });
  expect(response.result.message.role).toBe('ROLE_AGENT');
  expect(response.result.message.parts[0].text).toContain(SITE_URL + '/tools/merge-pdf/');
  expect((await rpc(path, 'SendMessage')).error.code).toBe(-32602);
  const search = await get('/.well-known/search?q=merge%20pdf');
  expect(await search.text()).toContain(SITE_URL + '/tools/merge-pdf/');
  expect((await get('/.well-known/search?q=')).status).toBe(400);
});

test('A2A replies identify related searches without creating a task', async () => {
  const send = (extra: object = {}) => rpc('/a2a', 'SendMessage', {
    message: { messageId: crypto.randomUUID(), role: 'ROLE_USER', parts: [{ text: 'json formatter' }], ...extra },
  });
  const first = (await send()).result.message;
  expect(first.contextId).toBeTruthy();
  expect(first.parts[0].mediaType).toBe('text/plain');
  const next = (await send({ contextId: first.contextId })).result.message;
  expect(next.contextId).toBe(first.contextId);
  expect(next.messageId).not.toBe(first.messageId);
  expect((await send()).result.message.contextId).not.toBe(first.contextId);
  expect((await send({ contextId: 42 })).error.code).toBe(-32602);
  expect((await send({ taskId: 'no-task' })).error.code).toBe(-32001);
});

test('stateless MCP supports the WebMCP bridge and checks mirrored headers', async () => {
  const version = '2026-07-28';
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': {},
  };
  const send = async (method: string, params = {}, headers = {}) => post('/mcp',
    { id: 1, jsonrpc: '2.0', method, params: { _meta, ...params } },
    { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...headers });
  const info = await (await send('server/discover')).json();
  expect(info.result.supportedVersions).toContain(version);
  const list = await (await send('tools/list')).json();
  expect(list.result.resultType).toBe('complete');
  expect(list.result.tools).toHaveLength(2);
  const params = { name: 'search_tools', arguments: { query: 'merge pdf' } };
  const response = await send('tools/call', params, { 'Mcp-Name': 'search_tools' });
  expect((await response.json()).result.content[0].text).toContain('merge-pdf');
  expect((await send('tools/call', params, { 'Mcp-Name': 'get_tool' })).status).toBe(400);
});
