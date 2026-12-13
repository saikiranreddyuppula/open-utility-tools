import catalog from '../public/catalog.json';
import { SITE_NAME, SITE_URL } from '../lib/seo/site';
import { catalogTools, lookup } from '../lib/tool-discovery';

const version = '1.0.0';
const protocolVersion = '2025-11-25';
const serverInfo = { name: 'com.openutilitytools/catalog', title: SITE_NAME, version };
const capabilities = { tools: { listChanged: false }, resources: { listChanged: false } };
const endpoint = SITE_URL + '/mcp';
const description = 'Search public utility names, descriptions and links. Send only keywords or a tool slug.';

export const mcpCard = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  ...serverInfo,
  remotes: [{ type: 'streamable-http', url: endpoint, supportedProtocolVersions: [protocolVersion] }],
  serverInfo, description, protocolVersion, capabilities, endpoint,
  transport: { type: 'streamable-http', endpoint },
};

export const agentCard = {
  name: SITE_NAME, description, version,
  supportedInterfaces: [{ url: SITE_URL + '/a2a', protocolBinding: 'JSONRPC', protocolVersion: '1.0' }],
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ['text/plain'], defaultOutputModes: ['text/plain'],
  skills: [{
    id: 'search-tools', name: 'Search utilities', description,
    tags: ['search', 'catalog'], examples: ['merge pdf', 'json formatter'],
  }],
};

const resource = { uri: SITE_URL + '/catalog.json', name: 'Tool catalog', mimeType: 'application/json' };
const result = (id, value) => Response.json({ jsonrpc: '2.0', id, result: value });
const error = (id, code, message, status = 200) =>
  Response.json({ jsonrpc: '2.0', id, error: { code, message } }, { status });

function mcp({ id, method, params }) {
  switch (method) {
    case 'initialize':
      return result(id, { protocolVersion, serverInfo, capabilities, instructions: description });
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, { tools: catalogTools });
    case 'tools/call': {
      if (!catalogTools.some(t => t.name === params?.name)) return error(id, -32602, 'Unknown tool');
      try {
        const matches = lookup(catalog.tools, params.name, params.arguments);
        return result(id, { content: [{ type: 'text', text: JSON.stringify(matches) }] });
      } catch (e) {
        return error(id, -32602, e.message);
      }
    }
    case 'resources/list':
      return result(id, { resources: [resource] });
    case 'resources/templates/list':
      return result(id, { resourceTemplates: [] });
    case 'resources/read':
      if (params?.uri !== resource.uri) return error(id, -32002, 'Resource not found');
      return result(id, { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: JSON.stringify(catalog) }] });
    default:
      return error(id, -32601, 'Method not found');
  }
}

function a2a({ id, method, params }) {
  // A single synchronous reply, with no persisted tasks or conversations.
  if (method === 'GetTask' || method === 'CancelTask') return error(id, -32001, 'Task not found');
  if (method !== 'SendMessage') return error(id, -32601, 'Method not found');
  const message = params?.message;
  if (message?.role !== 'ROLE_USER' || typeof message.messageId !== 'string' || !message.messageId ||
      !Array.isArray(message.parts) || message.parts.length !== 1 ||
      typeof message.parts[0]?.text !== 'string') {
    return error(id, -32602, 'Send one user text part and a messageId');
  }
  let matches;
  try {
    matches = lookup(catalog.tools, 'search_tools', { query: message.parts[0].text });
  } catch (e) {
    return error(id, -32602, e.message);
  }
  const text = matches.map(t => `${t.name} — ${t.description}\n${t.url}`).join('\n\n');
  return result(id, { message: {
    messageId: crypto.randomUUID(), role: 'ROLE_AGENT',
    parts: [{ text: text || 'No matches. Try a shorter search term.' }],
  } });
}

const MAX_BODY = 8192;
export async function handleAgent(request, url) {
  const isMcp = url.pathname === '/mcp';
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin && origin !== SITE_URL) return new Response(null, { status: 403 });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return new Response(null, { status: 415 });
  const version = request.headers.get(isMcp ? 'MCP-Protocol-Version' : 'A2A-Version');
  if (version && version !== (isMcp ? protocolVersion : '1.0')) {
    return error(null, isMcp ? -32600 : -32009, 'Unsupported protocol version', 400);
  }

  // Check streamed bytes too, including requests with no Content-Length.
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return error(null, -32700, 'Missing body', 400);
  const bytes = new Uint8Array(MAX_BODY);
  let offset = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.length > MAX_BODY) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  let rpc;
  try {
    rpc = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch {
    return error(null, -32700, 'Invalid JSON', 400);
  }
  if (rpc?.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return error(null, -32600, 'Invalid JSON-RPC request', 400);
  }
  if (isMcp && rpc.id === undefined && rpc.method.startsWith('notifications/')) {
    return new Response(null, { status: 202 });
  }
  if (typeof rpc.id !== 'string' && !Number.isSafeInteger(rpc.id)) {
    return error(null, -32600, 'Invalid request ID', 400);
  }
  return isMcp ? mcp(rpc) : a2a(rpc);
}
