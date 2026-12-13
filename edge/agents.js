import catalog from '../public/catalog.json';
import { SITE_NAME, SITE_URL } from '../lib/seo/site';
import { catalogTools, lookup } from '../lib/tool-discovery';

const version = '1.0.0';
const protocolVersion = '2025-11-25';
const statelessVersion = '2026-07-28';
const supportedVersions = [statelessVersion, protocolVersion];
const serverInfo = { name: 'com.openutilitytools/catalog', title: SITE_NAME, version };
const capabilities = { tools: { listChanged: false }, resources: { listChanged: false } };
const endpoint = SITE_URL + '/mcp';
const description = 'Search public utility names, descriptions and links. Send only keywords or a tool slug.';

export const mcpCard = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  ...serverInfo,
  remotes: [{ type: 'streamable-http', url: endpoint, supportedProtocolVersions: supportedVersions }],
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

function mcp({ id, method, params }, headers) {
  const version = headers.get('MCP-Protocol-Version');
  const declared = params?._meta?.['io.modelcontextprotocol/protocolVersion'];
  if (version && !supportedVersions.includes(version)) {
    return Response.json({ jsonrpc: '2.0', id, error: {
      code: -32022, message: 'Unsupported protocol version', data: { requested: version, supported: supportedVersions },
    } }, { status: 400 });
  }
  // Modern clients send a self-contained request. Older clients initialize first.
  const modern = version === statelessVersion;
  if (modern || declared) {
    const name = method === 'tools/call' ? params?.name : method === 'resources/read' ? params?.uri : null;
    if (version !== declared || headers.get('Mcp-Method') !== method || headers.get('Mcp-Name') !== name) {
      return error(id, -32020, 'MCP headers must match the request body', 400);
    }
    if (!params._meta['io.modelcontextprotocol/clientInfo'] || !params._meta['io.modelcontextprotocol/clientCapabilities']) {
      return error(id, -32602, 'Missing MCP client metadata', 400);
    }
  }
  const complete = value => result(id, modern ? { resultType: 'complete', ...value } : value);
  switch (method) {
    case 'server/discover':
      return complete({ supportedVersions, capabilities, _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo } });
    case 'initialize':
      return result(id, { protocolVersion, serverInfo, capabilities, instructions: description });
    case 'ping':
      return complete({});
    case 'tools/list':
      return complete({ tools: catalogTools });
    case 'tools/call': {
      if (!catalogTools.some(t => t.name === params?.name)) return error(id, -32602, 'Unknown tool');
      try {
        const matches = lookup(catalog.tools, params.name, params.arguments);
        return complete({ content: [{ type: 'text', text: JSON.stringify(matches) }] });
      } catch (e) {
        return error(id, -32602, e.message);
      }
    }
    case 'resources/list':
      return complete({ resources: [resource] });
    case 'resources/templates/list':
      return complete({ resourceTemplates: [] });
    case 'resources/read':
      if (params?.uri !== resource.uri) return error(id, -32002, 'Resource not found');
      return complete({ contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: JSON.stringify(catalog) }] });
    default:
      return error(id, -32601, 'Method not found', modern ? 404 : 200);
  }
}

function a2a({ id, method, params }) {
  // A single synchronous reply, with no persisted tasks or conversations.
  if (method === 'GetTask' || method === 'CancelTask') return error(id, -32001, 'Task not found');
  if (method !== 'SendMessage') return error(id, -32601, 'Method not found');
  const message = params?.message;
  if (message?.taskId) return error(id, -32001, 'Task not found');
  if (message?.contextId !== undefined &&
      (typeof message.contextId !== 'string' || !message.contextId.trim())) {
    return error(id, -32602, 'Provide a nonempty contextId or omit it');
  }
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
    messageId: crypto.randomUUID(), contextId: message.contextId ?? crypto.randomUUID(), role: 'ROLE_AGENT',
    parts: [{ mediaType: 'text/plain', text: text || 'No matches. Try a shorter search term.' }],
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
  const version = request.headers.get('A2A-Version');
  if (!isMcp && version && version !== '1.0') {
    return error(null, -32009, 'Unsupported protocol version', 400);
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
  return isMcp ? mcp(rpc, request.headers) : a2a(rpc);
}
