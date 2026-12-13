# @open-utility-tools/core

Published version 0.2.0 provides selected ESM utilities. The [website catalog](https://www.openutilitytools.com/catalog.json) contains metadata and verified callable mappings. The repository also contains generated catalog modules and a developer workbench runner that are absent from this release.

## Per-tool subpaths

Extracted compute APIs are importable on their own subpaths — pull in exactly one:

```ts
import { calculateAge }     from '@open-utility-tools/core/time/age-calculator';
import { addBusinessDays }  from '@open-utility-tools/core/time/add-business-days';
import { parseCron }        from '@open-utility-tools/core/time/cron-parser';
import { convert }          from '@open-utility-tools/core/image/convert';
```

## Install

```sh
npm install @open-utility-tools/core@0.2.0
```

Requires **Node ≥ 20** (the `crypto` and `generators` entries use the global WebCrypto API).

## Usage

Import a domain via its subpath (recommended — keeps bundles small):

```ts
import { cases, diffLines } from '@open-utility-tools/core/text';
import { convertUnit, evaluateExpression } from '@open-utility-tools/core/math';
import { parseColor, contrastRatio } from '@open-utility-tools/core/color';
import { csvToJson, jsonToYaml } from '@open-utility-tools/core/data';
import { parseCron, nextRuns } from '@open-utility-tools/core/time';
import { HTTP_STATUSES, MIME_TYPES } from '@open-utility-tools/core/web';
import { uuidV7, generatePassword } from '@open-utility-tools/core/generators';
import { signJwt, hotp } from '@open-utility-tools/core/crypto';
```

Or grab everything as namespaces from the root entry:

```ts
import { text, math, color } from '@open-utility-tools/core';
text.cases.kebab('Hello World'); // "hello-world"
```

## Subpath exports

| Import | Contents |
| --- | --- |
| `…/text` | case conversion, line diff, line ops, markdown→html, morse |
| `…/math` | safe expression eval, gcd/lcm/primes/stats, roman numerals, unit conversion |
| `…/color` | hex/rgb/hsl/hsv/cmyk/oklch conversion, luminance, WCAG contrast |
| `…/data` | CSV ↔ JSON, JSON → TypeScript, YAML ↔ JSON |
| `…/time` | legacy cron helpers plus namespaced access to extracted time tools |
| `…/web` | HTTP status code + MIME type reference tables |
| `…/generators` | lorem ipsum, fake records, .gitignore templates, UUID/ULID/nanoid, passwords |
| `…/crypto` | JWT signing, HOTP, base32 decode, base64url (WebCrypto) |
| `…/image` | WASM-backed raster `convert` + `probe` (browser/Node/Bun) |
| `…/time/*` | date/time tools, each on its own subpath (age, durations, cron, ISO-8601, timezones, …) |

## Notes

- **Randomness.** `generators/lorem`, `fake`, and `gitignore` use `Math.random` (not cryptographically secure). `generators/ids`, `generators/password`, and everything in `crypto` use `globalThis.crypto` and are suitable for secrets.
- **ESM only.** The package ships ES modules with type declarations.

## License

[MIT](./LICENSE) © Sai Kiran Reddy Uppula
