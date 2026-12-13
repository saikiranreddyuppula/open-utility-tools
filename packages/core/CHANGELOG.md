# @open-utility-tools/core

## 0.3.0

### Minor Changes

- Add local agent discovery, typed execution results and JSON Schema examples. Check the packed package against 0.2.0 in clean Node and Bun consumers.
- 2ce4759: Match the curated website catalog while retaining existing time imports for compatibility.
- 22fcdd1: Add developer protocol tool metadata and a direct `developer-tools` runner for SAML, SOAP, OpenAPI, DNS, TLS, email, webhook, GraphQL, gRPC, and schema diagnostics.
- 8bd3328: Expose typed npm catalog entries for every browser tool under `@open-utility-tools/core/tools/*/*`, plus catalog lookup helpers and direct-core import metadata for extracted tools.

## 0.2.0

### Minor Changes

- 4481d2e: Extract the full **time** category — 62 additional tools (age, durations, cron, ISO-8601/week dates, timezones, timestamps, zodiac/astronomy, and more) — into typed, isomorphic per-tool modules under `@open-utility-tools/core/time/<tool>`, each with a golden test suite (466 tests). Adds export-map codegen + tsup/TypeDoc auto-discovery so per-tool subpaths scale without hand-maintenance.
- 215400e: Add per-tool deep subpath exports and the first WASM-backed, isomorphic raster image tools (`./image/convert`, `./image/probe`) that run identically in the browser, Node, and Bun. Adds the extracted `./time/add-business-days` tool. Wires cross-runtime E2E tests (Node + Bun) and TypeDoc API docs.
