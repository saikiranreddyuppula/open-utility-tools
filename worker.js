import { SITE_URL } from './lib/seo/site';
import { handleAgent } from './edge/agents';
import { homeLinks, serveContent } from './edge/discovery';

const canonical = new URL(SITE_URL);

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const rpc = path === '/mcp' || path === '/a2a';
    // Discovery is origin-scoped. Serve these directly on both HTTPS hosts,
    // including POST endpoints where a 301 could lose the request body.
    const discovery = rpc || path.startsWith('/.well-known/') ||
      ['/robots.txt', '/catalog.json', '/openapi.json', '/developers.md', '/auth.md'].includes(path);
    if (url.hostname === 'openutilitytools.com' || url.hostname === canonical.hostname) {
      const original = url.href;
      url.protocol = 'https:';
      if (!discovery) url.hostname = canonical.hostname;
      if (/^\/(?:(?:tools|categories)\/[a-z0-9-]+|developers|favorites|recent|offline)$/.test(path)) {
        url.pathname += '/';
      }
      if (url.pathname === '/tools/web-markdown-table-generator/') {
        url.pathname = '/tools/generate-markdown-table/';
      }
      if (original !== url.href) {
        const headers = new Headers({ Location: url.href });
        if (path === '/') headers.set('Link', homeLinks);
        return new Response(null, { status: rpc ? 308 : 301, headers });
      }
    }
    if (rpc) return handleAgent(request, url);
    return serveContent(request, env, url);
  },
};

export default worker;
