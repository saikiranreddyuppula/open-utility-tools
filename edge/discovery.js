import catalog from '../public/catalog.json';
import { AGENT_SEARCH, CONTENT_SIGNAL, SITE_NAME, SITE_URL } from '../lib/seo/site';
import { lookup } from '../lib/tool-discovery';
import { agentCard, mcpCard } from './agents';

const markdown = 'text/markdown; charset=utf-8';
const json = 'application/json';
const linkset = 'application/linkset+json';
const frontMatter = [
  '---', 'agent:',
  ...Object.entries(AGENT_SEARCH).map(([key, value]) => `  ${key}: ${JSON.stringify(value)}`),
  '---', '',
].join('\n');
const links = {
  'api-catalog': { href: SITE_URL + '/.well-known/api-catalog', type: linkset },
  'service-desc': { href: SITE_URL + '/openapi.json', type: json },
  'service-doc': { href: SITE_URL + '/developers.md', type: 'text/markdown' },
  describedby: { href: SITE_URL + '/catalog.json', type: json },
};
export const homeLinks = Object.entries(links)
  .map(([rel, { href, type }]) => `<${href}>; rel="${rel}"; type="${type}"`).join(', ');

const apiCatalog = {
  linkset: ['/catalog.json', '/.well-known/search', '/mcp', '/a2a'].map(path => ({
    anchor: SITE_URL + path,
    'service-desc': [links['service-desc']],
    'service-doc': [links['service-doc']],
  })),
};
const aiCatalog = {
  specVersion: '0.9',
  host: { displayName: SITE_NAME, identifier: new URL(SITE_URL).hostname, documentationUrl: SITE_URL + '/developers.md' },
  entries: [
    {
      identifier: 'urn:air:www.openutilitytools.com:server:catalog',
      displayName: 'Utility catalog MCP server', type: 'application/mcp-server-card+json',
      url: SITE_URL + '/.well-known/mcp/server-card.json',
      representativeQueries: ['Search for PDF tools', 'Look up the json-formatter utility'],
    },
    {
      identifier: 'urn:air:www.openutilitytools.com:agent:search',
      displayName: 'Utility search agent', type: 'application/a2a-agent-card+json',
      url: SITE_URL + '/.well-known/agent-card.json',
      representativeQueries: ['Merge PDF', 'Convert CSV to JSON'],
    },
  ],
};
const documents = new Map([
  ['/.well-known/ai-catalog.json', [json, aiCatalog]],
  ['/.well-known/api-catalog', [linkset, apiCatalog]],
  ['/.well-known/agent-card.json', [json, agentCard]],
  ['/.well-known/mcp/server-card.json', [json, mcpCard]],
  ['/mcp/server-card', [json, mcpCard]],
]);

function agentDocType(path) {
  if (path === '/robots.txt') return 'text/plain; charset=utf-8';
  if (['/catalog.json', '/openapi.json', '/.well-known/agent-skills/index.json'].includes(path)) return json;
  if (['/llms.txt', '/llms-full.txt', '/developers.md', '/auth.md'].includes(path) ||
      /^\/llms\/[a-z-]+\.md$/.test(path) ||
      /^\/\.well-known\/agent-skills\/[a-z0-9-]+\/SKILL\.md$/.test(path)) return markdown;
}

// Wildcards alone never opt a browser in to Markdown.
export function wantsMarkdown(accept) {
  let md = 0;
  let html = 0;
  for (const range of (accept || '').toLowerCase().split(',')) {
    const [type, ...params] = range.trim().split(';').map(s => s.trim());
    const weight = params.find(p => /^q\s*=/.test(p));
    const q = weight ? Number(weight.split('=')[1]) : 1;
    if (!(q > 0 && q <= 1)) continue;
    if (type === 'text/markdown') md = Math.max(md, q);
    if (type === 'text/html') html = Math.max(html, q);
  }
  return md > 0 && md >= html;
}

const pages = new Map([
  ['/', '/llms.txt'],
  ['/developers/', '/developers.md'],
  ...catalog.categories.map(c => [`/categories/${c.id}/`, `/llms/${c.id}.md`]),
]);
const personalPages = new Map([
  ['/favorites/', '# Favorites\n\nFavorite tools are stored in your browser.'],
  ['/recent/', '# Recent tools\n\nRecent tools are stored in your browser.'],
  ['/offline/', '# Offline\n\nReopen a previously cached utility in your browser.'],
]);

function toolMarkdown(tool) {
  const lines = [
    '# ' + tool.name, '', tool.description, '',
    `[Open ${tool.name}](${tool.url}) · [Category](${SITE_URL}/categories/${tool.category}/)`,
    '', 'This tool runs in your browser. Keep files and inputs on your device.',
  ];
  if (tool.packageImportPath) {
    lines.push('', '## Local JavaScript', '',
      `Use \`${tool.packageExport}\` from \`${tool.packageImportPath}\` (v${catalog.packageVersion}).`);
    const operation = catalog.agentOperations.find(op => op.slug === tool.slug);
    if (operation) lines.push('', '~~~js', `import { run } from '${tool.packageImportPath}';`,
      `run('${tool.slug}', ${JSON.stringify(operation.example.input)});`, '~~~');
    lines.push('', `[Developer guide](${SITE_URL}/developers/)`);
  }
  return lines.join('\n') + '\n';
}

function inline(request, body, type) {
  const headers = new Headers({ 'Content-Type': type, 'Cache-Control': 'public, max-age=300' });
  if (type === markdown) {
    // Consistent with the approximate four bytes per token used for budgeting.
    headers.set('x-markdown-tokens', String(Math.ceil(new TextEncoder().encode(body).length / 4)));
  }
  return new Response(request.method === 'HEAD' ? null : body, { headers });
}

export async function serveContent(request, env, url) {
  const path = url.pathname;
  if (path === '/.well-known/search') {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const query = url.searchParams.get('q')?.trim();
    if (!query || query.length > 128) {
      return new Response('Supply 1 to 128 characters in q.', { status: 400 });
    }
    const matches = lookup(catalog.tools, 'search_tools', { query });
    const results = matches.map(t => `- [${t.name}](${t.url}) — ${t.description}`).join('\n');
    const title = query.replace(/[^\p{L}\p{N} .-]/gu, ' ');
    const body = `# Search results for: "${title}"\n\n${results || 'No matches. Try fewer words.'}\n`;
    const response = inline(request, body, markdown);
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Content-Signal', CONTENT_SIGNAL);
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('X-Robots-Tag', 'noindex');
    return response;
  }
  const doc = documents.get(path);
  const docType = agentDocType(path);
  const isPage = pages.has(path) || personalPages.has(path) || /^\/tools\/[a-z0-9-]+\/$/.test(path);
  if (!doc && !docType && !isPage) return env.ASSETS.fetch(request);
  if (!['GET', 'HEAD'].includes(request.method)) {
    if (!doc) return env.ASSETS.fetch(request);
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  let response;
  if (doc) {
    response = inline(request, JSON.stringify(doc[1]), doc[0]);
  } else if (isPage && wantsMarkdown(request.headers.get('Accept'))) {
    const asset = pages.get(path);
    if (asset) {
      // These are bounded, generated Markdown files. Read only this fixed set
      // so the negotiated page can have its own body, length and validators.
      const source = await env.ASSETS.fetch(new Request(new URL(asset, url)));
      if (source.ok) response = inline(request, frontMatter + await source.text(), markdown);
    } else {
      const tool = catalog.tools.find(t => path === `/tools/${t.slug}/`);
      const body = tool ? toolMarkdown(tool) : personalPages.get(path);
      if (body) response = inline(request, frontMatter + body, markdown);
    }
  }
  response ??= await env.ASSETS.fetch(request);
  if (!response.ok && response.status !== 304) return response;
  const headers = new Headers(response.headers);
  if (docType) headers.set('Content-Type', docType);
  if (doc || docType) {
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Cache-Control', 'public, max-age=300');
  }
  if (docType === markdown && headers.has('Content-Length')) {
    headers.set('x-markdown-tokens', String(Math.ceil(Number(headers.get('Content-Length')) / 4)));
  }
  if (isPage) headers.append('Vary', 'Accept');
  if (path === '/') headers.append('Link', homeLinks);
  headers.set('Content-Signal', CONTENT_SIGNAL);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
