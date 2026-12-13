---
name: run-local-utility
description: Check whether a utility supports local execution and run a supported operation with the Open Utility Tools JavaScript package.
---

# Run a local utility

1. Find the slug in [catalog.json](https://www.openutilitytools.com/catalog.json) and check the installed version of `@open-utility-tools/core` against `packageVersion`.
2. For an `agent` entry, import `discover`, `describe` and `run` from `@open-utility-tools/core/agent`. Confirm the slug with `discover()` and validate the proposed input against `describe(slug).inputSchema`.
3. Run the operation locally and check `ok` before using the result. For example:

```js
import { run } from '@open-utility-tools/core/agent';
const result = run('roman-numerals', { value: 42 });
if (result.ok) console.log(result.value); // XLII
```

4. For a `direct` entry, consult the [package guide](https://www.openutilitytools.com/developers/) for the function signature. Use the listed web page for metadata and web-only entries.
5. Do not send utility inputs or files to the discovery endpoints.
