# Open Utility Tools for developers and agents

Start with the [npm quick start and operation table](../packages/core/README.md). This guide targets **0.3.0**, not necessarily the tip of main. Check `npm view @open-utility-tools/core version` and `npm ls @open-utility-tools/core`. Version 0.2.0 supports the older domain and time subpaths, not `/agent`, `/tools` or `/developer-tools`.

## Discover, inspect and run locally

Install `npm install @open-utility-tools/core@0.3.0`. Run this as `node example.mjs` on Node 20+ or `bun example.mjs`.

```js
import { discover, describe, run } from '@open-utility-tools/core/agent';

const approved = new Set(['add-business-days']);
for (const item of discover('business days')) {
  if (!approved.has(item.slug)) continue;
  const spec = describe(item.slug);
  if (spec?.capability !== 'agent' || spec.schemaVersion !== 1) continue;
  // A model host can expose spec.description and spec.inputSchema.
  const result = run(spec.slug, { start: '2026-06-05', count: 1 });
  if (result.ok) console.log(result.value); // 2026-06-08
  else console.warn(result.code, result.message);
}
```

`discover()` is the executable allowlist, not the website search index. Space-separated terms match the operation name and description. Descriptors include `runtime: "local-esm"`, standard JSON Schema keywords for an exact input object, the success value schema and an example. Validate model proposals against your own policy too. Limit request sizes before JSON parsing. Do not dynamically import arbitrary paths supplied by a model. No hosted execution, MCP server or API key is needed. Local computation does not prevent upstream model or application logs.

| `describe(slug)` in 0.3.0 | Count | What next |
| --- | ---: | --- |
| `agent` | 5 | Pass the documented object to `run`. Check `ok` before reading `value`. |
| `direct` | 125 | Use the separate module and its TypeScript signature, not `run`. |
| `metadata` | 907 | Open `webPath` on https://www.openutilitytools.com. No mapped compute API for this workflow. |
| `undefined` | - | Not in this installed snapshot. Check spelling/version. |

These package groups are exclusive. The website splits the 907 metadata records into 855 unmapped workflows and 52 explicitly web-only workflows. A metadata import never implies execution. The 127 `coreImportPath` mappings include 56 time modules, one WASM image converter and 70 definitions sharing the developer runner. Two time tools also support `run`. A mapping is not a guarantee of feature parity with a web UI or full protocol conformance. Unmapped domain helpers can still exist. A website-only entry added after this snapshot may have no package metadata at all.

## Look up metadata or use a specialist API

```js
import { getToolBySlug } from '@open-utility-tools/core/tools';
import { getDeveloperToolDefinition, getDefaultDeveloperToolValues, runDeveloperTool }
  from '@open-utility-tools/core/developer-tools';

const slug = 'asyncapi-validator-preview';
console.log(getToolBySlug(slug).webPath); // /tools/asyncapi-validator-preview/
const definition = getDeveloperToolDefinition(slug);
if (definition) {
  const values = getDefaultDeveloperToolValues(definition);
  const preview = await runDeveloperTool(slug, values);
  console.log(preview.output.length > 0); // true
}
```

The specialist runner takes a record of string fields and returns a promise with output and warnings. Inspect `definition.fields` before supplying values. Handle thrown errors separately from `run`'s structured error codes. Treat output as data, not HTML or executable instructions. Some modules require WebCrypto, compression or WebAssembly support. For browser bundles prefer exact subpaths over the root or full catalog.

Website discovery starts at [llms.txt](https://www.openutilitytools.com/llms.txt) or [catalog.json](https://www.openutilitytools.com/catalog.json). Check `packageVersion` before following a mapping. The public files are static discovery resources, not endpoints for sending inputs.

## Contribute and verify

From the repo root, with Bun, Node 22 and npm:

```sh
bun install --frozen-lockfile
bun run registry:gen
bun run core:build
bun run core:test
node packages/core/scripts/check-consumer.mjs
node scripts/verify-npm.mjs
```

Edit source configs or generators, not generated catalog files. For a new operation add a bounded schema, a deterministic example and invalid-input tests. Add a changeset with `bun run changeset`. Review generated exports and [release notes](../packages/core/CHANGELOG.md) after `bun run version:packages`. The consumer check installs a packed artifact outside the workspace, compares legacy exports and checks metadata, examples and types. The site check targets the pinned public version.

After merging a reviewed Changesets version PR, use the [Actions release guide](libraries.md#github-actions-only) for a dry run, then publish with the [core workflow](../.github/workflows/publish-core.yml). Actions publishes the tested tarball with provenance before creating the matching tag and GitHub release. Verify with `node packages/core/scripts/check-consumer.mjs --published` before updating site mappings.

Refresh the website snapshot only after the public consumer passes. Run `node scripts/snapshot-core.mjs 0.3.0` with the new version, `bun run llms:gen`, then `node scripts/verify-npm.mjs`. Review all changed capability counts and documentation before merging. The snapshot is generated from the installed package, not from the workspace source.
