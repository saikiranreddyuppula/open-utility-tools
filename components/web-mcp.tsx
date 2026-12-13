'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TOOLS } from '@/lib/registry';
import { catalogTools, lookup, slugSchema } from '@/lib/tool-discovery';

type WebTool = {
  name: string;
  description: string;
  inputSchema: object;
  execute: (input: unknown) => Promise<{ content: { type: 'text'; text: string }[] }>;
};
type WebMcpHost = {
  modelContext?: {
    registerTool(tool: WebTool, options: { signal: AbortSignal }): void | Promise<void>;
  };
};

export function WebMcp() {
  const router = useRouter();
  useEffect(() => {
    // The original browser API lived on navigator. Newer drafts use document.
    const context = (navigator as WebMcpHost).modelContext ?? (document as WebMcpHost).modelContext;
    if (typeof context?.registerTool !== 'function') return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const tools = [...catalogTools, {
      name: 'open_tool',
      description: 'Navigate this tab to a public utility using its exact slug.',
      inputSchema: slugSchema,
    }];
    for (const tool of tools) {
      const register = async () => {
        await context.registerTool({
          ...tool,
          // Cloudflare can also register the server's MCP tools on this page.
          // Distinguish these on-device actions from their remote counterparts.
          name: tool.name === 'open_tool' ? tool.name : 'local_' + tool.name,
          description: tool.description + ' Uses the local browser index.',
          async execute(input) {
            controller.signal.throwIfAborted();
            const navigate = tool.name === 'open_tool';
            const results = lookup(TOOLS, navigate ? 'get_tool' : tool.name, input);
            if (navigate) router.push(`/tools/${results[0]!.slug}/`);
            return { content: [{ type: 'text', text: JSON.stringify(results) }] };
          },
        }, options);
      };
      register().catch((error) => {
        if (!controller.signal.aborted) console.warn('WebMCP registration failed', tool.name, error);
      });
    }
    return () => controller.abort();
  }, [router]);
  return null;
}
