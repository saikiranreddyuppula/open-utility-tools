'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

const version = '2026-07-28';
const method = 'tools/call';
const name = 'search_tools';
const query = 'merge pdf';

async function searchCatalog() {
  const response = await fetch('/mcp', {
    method: 'POST',
    credentials: 'omit',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'Mcp-Protocol-Version': version,
      'Mcp-Method': method,
      'Mcp-Name': name,
    },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method,
      params: {
        name, arguments: { query },
        _meta: {
          'io.modelcontextprotocol/protocolVersion': version,
          'io.modelcontextprotocol/clientInfo': { name: 'open-utility-tools-docs', version: '1.0.0' },
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    }),
  });
  if (!response.ok) throw new Error('MCP request failed');
  const { result } = await response.json();
  const [match] = JSON.parse(result.content[0].text);
  if (typeof match?.slug !== 'string' || !/^[a-z0-9-]+$/.test(match.slug) || typeof match.name !== 'string') {
    throw new Error('Missing catalog entry');
  }
  return { slug: match.slug, name: match.name };
}

export function McpExample() {
  const [result, setResult] = useState<'idle' | 'pending' | 'error' | { name: string; slug: string }>('idle');

  async function run() {
    setResult('pending');
    try {
      setResult(await searchCatalog());
    } catch {
      setResult('error');
    }
  }

  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <code className="font-medium">{name}</code>
          <pre className="mt-1 text-xs text-muted-foreground">{JSON.stringify({ query })}</pre>
        </div>
        <Button type="button" onClick={run} disabled={result === 'pending'}>
          <Play aria-hidden />
          {result === 'pending' ? 'Searching…' : result === 'error' ? 'Try again' : 'Run example'}
        </Button>
      </div>
      <div role="status">
        {result === 'error' && (
          <p className="mt-3 text-sm">Couldn’t reach the catalog. Check your connection and try again.</p>
        )}
        {typeof result === 'object' && (
          <p className="mt-3 flex items-center gap-2 border-t pt-3 text-sm">
            Top result
            <Link className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4" href={`/tools/${result.slug}/`}>
              {result.name} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
