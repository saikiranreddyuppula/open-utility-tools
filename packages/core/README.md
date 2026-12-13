# @open-utility-tools/core

Run utilities locally in JavaScript or TypeScript. No React, service key, hosted API or runtime npm dependencies. Use a specific import for the smallest bundle, or discover a bounded set of operations for an AI agent.

[Developer guide](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/docs/agents.md) | [Website](https://www.openutilitytools.com/) | [Source](https://github.com/saikiranreddyuppula/open-utility-tools/tree/main/packages/core) | [Release notes](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/packages/core/CHANGELOG.md)

## Get a result

```sh
npm install @open-utility-tools/core@0.3.0
```

Use Node 20+ with a `.mjs` file, Bun or a modern browser bundler. ESM only. Types ship in the package.

```js
import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
console.log(addBusinessDays('2026-06-01', 10).date); // 2026-06-15
```

## Give an agent a tool

```js
import { discover, describe, run } from '@open-utility-tools/core/agent';

const [tool] = discover('roman');
console.log(tool.slug); // roman-numerals
console.log(describe(tool.slug).inputSchema.required); // ['value']
console.log(run(tool.slug, { value: 42 })); // { ok: true, value: 'XLII' }
```

`discover()` returns only supported operations, including JSON input and output schemas, local runtime, schema version and executable examples. `run` is synchronous. Pass a JSON object with exactly the required fields. The output schema describes the success value.

| Slug | Input | Success value |
| --- | --- | --- |
| roman-numerals | `{ value: 42 }`, integer 1-3999 | `"XLII"` |
| case-converter | `{ text: "Order ID" }`, max 4096 characters | `"order-id"` |
| json-formatter | `{ text: '[1, 2]' }`, max 65536 characters | `"[1,2]"` |
| leap-year-checker | `{ year: 2000 }`, integer 1-9999 | `true` |
| add-business-days | `{ start: "2026-06-05", count: 1 }`, years 1000-8999, integer +/-1000 | `"2026-06-08"` |

Dates use local calendar days, skipping Saturday and Sunday, not holidays. JSON minification uses JavaScript parsing and serialization: duplicate keys collapse and large numbers can lose precision. Character limits count Unicode code points.

```ts
import { run, type AgentResult } from '@open-utility-tools/core/agent';
const result: AgentResult = run('roman-numerals', { value: 0 });
if (!result.ok) console.log(result.code); // INVALID_INPUT
```

## Choose an import

| Subpath after `@open-utility-tools/core` | Use |
| --- | --- |
| `/agent` | Discover and run the five operations above. Check `describe(slug)?.capability` first. |
| `/tools` | Read `TOOL_CATALOG` or `getToolBySlug`. Entries are data, not functions. |
| `/tools/data/json-formatter` | Example metadata module: `import { tool }` for name, slug, tags and web path. |
| `/developer-tools` | Separate async `runDeveloperTool(slug, values)` workflow with string fields. See the guide. |
| `/text`, `/math`, `/data`, `/color`, `/web` | Case transforms, arithmetic, formats, contrast, HTTP and MIME references. |
| `/time`, `/time/add-business-days` | Cron helpers and individual calendar functions. |
| `/image/convert`, `/image/probe` | Raster conversion and metadata using the shipped WASM assets. |
| `/generators`, `/crypto` | Selected helpers require global WebCrypto. |

`describe` returns `undefined` for an unknown slug. `direct` indicates a separate compute module; `metadata` means use the website for that workflow. Neither is accepted by `run`. The 1,037 catalog records in 0.3.0 are not 1,037 executable agent tools.

## Troubleshooting

- `ERR_PACKAGE_PATH_NOT_EXPORTED`: check `npm ls @open-utility-tools/core`. The agent and catalog paths require 0.3.0. Use exact subpaths without `.js` or `/dist`.
- `UNKNOWN_TOOL`: check the installed version and slug. `UNSUPPORTED_TOOL`: use the indicated direct API or website. `INVALID_INPUT`: inspect `inputSchema` and the example. Do not retry unchanged.
- Local operations do not send data to a server. Your agent host may still log or transmit inputs. Use synthetic examples and avoid passing sensitive content to model providers.

MIT licensed.
