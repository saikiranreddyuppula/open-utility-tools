# Open Utility Tools developer guide

Use the [API catalog](https://www.openutilitytools.com/.well-known/api-catalog) and [OpenAPI description](https://www.openutilitytools.com/openapi.json) to discover the public interfaces. [Anonymous access](https://www.openutilitytools.com/auth.md) requires no registration or credentials. Keep files and utility inputs on your device.

## Find a tool

- [Search for merge PDF](https://www.openutilitytools.com/.well-known/search?q=merge%20pdf) with a short, URL-encoded `q` parameter. Search terms appear in the URL. Use only public keywords.
- [Download the catalog](https://www.openutilitytools.com/catalog.json) to filter by category, slug, tags or package capability on your device.
- Request a tool, category, home or developer page with `Accept: text/markdown`. Browsers receive HTML by default.

## Connect an agent

[Try a live MCP search](https://www.openutilitytools.com/developers/#mcp) in the browser. To connect an assistant, add a remote server using Streamable HTTP, paste `https://www.openutilitytools.com/mcp` and leave authentication off. Ask “Find a tool to merge PDFs.” Opening the server URL directly in a browser sends a GET request and returns HTTP 405.

[Skill index](https://www.openutilitytools.com/.well-known/agent-skills/index.json) lists Markdown instructions and SHA-256 digests. Verify the raw bytes before using a skill.

For [MCP](https://www.openutilitytools.com/.well-known/mcp/server-card.json), use Streamable HTTP at `https://www.openutilitytools.com/mcp`. Clients using `2026-07-28` can call `server/discover` and send [per-request metadata and headers](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).

For `2025-11-25`, send JSON-RPC requests using POST with `Content-Type: application/json` and `Accept: application/json, text/event-stream`. After initialization, call `tools/list` or `resources/list`. Read the catalog with `resources/read` or search it with the following call.

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_tools","arguments":{"query":"merge pdf"}}}
```

For [A2A](https://www.openutilitytools.com/.well-known/agent-card.json), POST a JSON-RPC 2.0 message to `https://www.openutilitytools.com/a2a` using `Content-Type: application/json` and `A2A-Version: 1.0`. Send one text part with search keywords. The response is a single message. Reuse its `contextId` to group related searches. Each search runs independently without stored conversation history or tasks.

```json
{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"role":"ROLE_USER","messageId":"example-1","parts":[{"text":"merge pdf"}]}}}
```

Both endpoints accept up to 8 KiB per request. Queries and slugs are limited to 128 characters. Search returns up to ten matching utilities. No utility runs on these endpoints.

In browsers with WebMCP, call `local_search_tools` with a query, `local_get_tool` with a slug or `open_tool` with a slug to navigate. These use the local index. The separate MCP tools `search_tools` and `get_tool` send public keywords and slugs to the server.

## Run tools locally

Follow the [library installation instructions](https://www.openutilitytools.com/developers/#install) for JavaScript and TypeScript, or choose a [Python, Rust, Java or Go library](https://www.openutilitytools.com/developers/#libraries). For npm, install `@open-utility-tools/core` at the version listed in the catalog.

```js
import { discover, run } from '@open-utility-tools/core/agent';
console.log(discover('roman'));
const result = run('roman-numerals', { value: 42 });
if (result.ok) console.log(result.value); // XLII
```

Use `run` for agent entries and the named module for direct entries. Open the linked page for metadata and web-only tools. See the [full package guide](https://www.openutilitytools.com/developers/) for examples.
