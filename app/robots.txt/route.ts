import { CONTENT_SIGNAL, SITE_URL } from '@/lib/seo/site';

// Next's structured robots metadata cannot represent Content-Signal.
export const dynamic = 'force-static';

export function GET() {
  return new Response([
    'User-agent: *',
    `Content-Signal: ${CONTENT_SIGNAL}`,
    'Allow: /',
    'Disallow: /favorites/',
    'Disallow: /recent/',
    'Disallow: /offline/',
    '',
    `Host: ${SITE_URL}`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    `Agentmap: ${SITE_URL}/.well-known/ai-catalog.json`,
    '',
  ].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
