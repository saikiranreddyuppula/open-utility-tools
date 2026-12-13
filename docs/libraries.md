# Open Utility Tools language libraries

Use [JavaScript](agents.md) directly, or call the same pinned npm 0.3.0 implementation from Python, Rust, Java or Go. All four are **local bindings, not standalone native rewrites**. Install Node.js 20+ on PATH on the machine running your program. No npm install, web service, React or network is required at runtime. These bindings do not run in a browser, WASM-only sandbox or environment without subprocess support.

## Installation

The [repository](https://github.com/saikiranreddyuppula/open-utility-tools) contains complete sources and bundled runtimes. Install [Python 0.3.0 from PyPI](https://pypi.org/project/open-utility-tools/0.3.0/) in a virtual environment with `python3 -m pip install open-utility-tools==0.3.0`. Rust is available from GitHub source only; publication to crates.io is paused. The Go submodule is released as `packages/go/v0.3.0`. For a local checkout, use `replace` as shown below.

### Java from Maven Central

Use Java 17+, Maven and Node.js 20+ on PATH. Add [Open Utility Tools 0.3.0](https://central.sonatype.com/artifact/io.github.saikiranreddyuppula/open-utility-tools/0.3.0) to `<dependencies>` in your application's `pom.xml`:

```xml
<dependency>
  <groupId>io.github.saikiranreddyuppula</groupId>
  <artifactId>open-utility-tools</artifactId>
  <version>0.3.0</version>
</dependency>
```

Maven resolves the artifact directly. The public release passed all 17 comparisons against npm in a fresh Maven consumer with an empty local repository. To reproduce this check from the repository root, run `npm ci --prefix bindings --ignore-scripts` then `node bindings/parity.mjs --released-java`.

### Optional local builds

| Language | Requirements | Install from the checked-out repository |
| --- | --- | --- |
| [Python](../packages/python) | Python 3.9+ in a virtual environment | `python -m pip install ./packages/python` |
| [Rust](../packages/rust) | Stable Cargo | From your Rust app: `cargo add --path /absolute/path/to/open-utility-tools/packages/rust` |
| [Java](../packages/java) | Java 17+ and Maven | `mvn -f packages/java/pom.xml install` then use the same dependency as above |
| [Go](../packages/go) | Go 1.21+ | From your Go module: `go mod edit -replace=github.com/saikiranreddyuppula/open-utility-tools/packages/go=/absolute/path/to/open-utility-tools/packages/go` then `go get github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0` |

### Python, Rust and Go without a local checkout

From a virtual environment for Python, an existing Cargo project for Rust, or a Go module for Go:

```sh
python3 -m pip install open-utility-tools==0.3.0
# Alternative: install the same Python binding from pinned source
python3 -m pip install "open-utility-tools @ git+https://github.com/saikiranreddyuppula/open-utility-tools.git@30e669857e1fe2f1e247fe39410161ecf2814eb1#subdirectory=packages/python"
cargo add --git https://github.com/saikiranreddyuppula/open-utility-tools.git --rev 30e669857e1fe2f1e247fe39410161ecf2814eb1 open-utility-tools
go get github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0
```

## Run a calculation

### Python

```python
import open_utility_tools as utility

print(utility.to_roman(42))  # XLII
print(utility.run("leap-year-checker", {"year": 2000})["value"])  # True
```

### Rust

```rust
use open_utility_tools::{json, run, to_roman};

fn main() -> open_utility_tools::Result<()> {
    println!("{}", to_roman(42)?); // XLII
    println!("{}", run("leap-year-checker", json!({"year": 2000}))?["value"]); // true
    Ok(())
}
```

### Go

```go
package main

import (
    "fmt"
    utility "github.com/saikiranreddyuppula/open-utility-tools/packages/go"
)

func main() {
    value, err := utility.ToRoman(42)
    if err != nil { panic(err) }
    fmt.Println(value) // XLII
    result, err := utility.Run("leap-year-checker", utility.Object{"year": 2000})
    if err != nil || !result.OK { panic("operation failed") }
    fmt.Println(result.Value) // true
}
```

### Java

```java
import io.github.saikiranreddyuppula.utility.Utility;
import java.util.Map;

class Example {
    public static void main(String[] args) {
        System.out.println(Utility.toRoman(42)); // XLII
        System.out.println(Utility.run("leap-year-checker", Map.of("year", 2000)).get("value")); // true
    }
}
```

## Discover and dispatch

| Task | Python / Rust | Java | Go |
| --- | --- | --- | --- |
| Search agent tools | `discover(query)` | `discover(query)` | `Discover(query)` |
| npm capability | `describe(slug)` | `describe(slug)` | `Describe(slug)` |
| Agent | `run(slug, input)` | `run(slug, input)` | `Run(slug, input)` |
| Site + binding metadata | `catalog()` | `catalog()` | `Catalog()` |
| Binding support index | `exports()` | `exports()` | `Exports()` |
| Direct function | `call` | `call` | `Call[T]` |
| Developer form and execution | `definition`, `developer` | `definition`, `developer` | `Definition`, `Developer` |
| Image bytes | `probe`, `convert` | `probe`, `convert` | `Probe`, `Convert` |

`discover("")` lists five operations with JSON schemas and examples. Pass the example input unchanged to `run`. An invalid request returns `ok: false` and `INVALID_INPUT`, `UNKNOWN_TOOL` or `UNSUPPORTED_TOOL`. A valid result has `ok: true` and `value`. Unknown descriptions are null. A direct call instead raises an exception (Python/Java) or returns a language error (Rust/Go). Never log sensitive inputs or errors from a direct function.

`catalog()` includes 1,037 entries. The `capability` field mirrors the site snapshot (5 agent, 125 other direct, 855 metadata, 52 web-only). Use **binding** to decide what the installed client can run:

- `agent`: same five operations and inputs as [npm](../packages/core/README.md).
- `direct`: 54 additional time workflows plus the image converter. Use the core import suffix and `packageExport` for a positional call.
- `developer`: 22 selected local developer workflows. Inspect `definition(slug)` for string fields. Example: `developer("asyncapi-validator-preview", {})` returns an object with `output` and `warnings`.
- `unsupported`: 48 other specialist workflows are not exposed by the bindings. In particular, authentication, credential handling and security diagnostics are outside this surface.
- `metadata` or `web-only`: use the website. A metadata module is never an executable API.

`describe` deliberately retains the original **npm** labels. It is not a binding support check. Use `exports` for the exact 172 method paths (including aliases), seven data references and specialist slugs. This includes all 63 published time subpaths, even ones without current website routes. Root namespaces use their shorter domain names. Lookup example: `call("tools", "getToolBySlug", "merge-pdf")`. For all operations use trusted, bounded inputs only.

| Direct example | Output |
| --- | --- |
| Python: `utility.call("text/cases", "kebab", "Main List")` | `main-list` |
| Rust: `open_utility_tools::call("math", "gcd", &[json!(12), json!(18)])?` | `6` |
| Java: `Utility.call("math", "fromRoman", "XLII").getAsInt()` | `42` |
| Go: `utility.Call[int]("math", "gcd", 12, 18)` | `6, nil` |

## Data contract

Each call starts a fresh Node process. Allow startup overhead; prefer the JS package for high-throughput loops. There is a 30-second execution timeout. Data travels through local pipes, not shell arguments or a hosted service. Images and the catalog are buffered in memory. The native image helpers accept bytes and conversion options such as `format: "png"` and `maxWidth: 40` (Python takes the format separately). Direct functions take the npm argument order; dates use local timezone rules unless otherwise specified.

Use JSON-compatible values. For direct calls only, singleton objects `{"$date":"2026-06-01T00:00:00Z"}`, `{"$bytes":"AQI="}`, `{"$bigint":"123"}` and `{"$undefined":true}` represent special JS arguments. Output dates become ISO strings, sets become arrays, maps become objects and binary/bigint results use the corresponding tagged objects. Missing top-level results become null. JS number precision applies; functions, callbacks and object identity are not portable.

## Verify and release

At the repo root with the language toolchains, Python build frontend and Node 22:

```sh
npm ci --prefix bindings --ignore-scripts
npm --prefix bindings run build
python -m build packages/python
cargo package --manifest-path packages/rust/Cargo.toml --locked
go -C packages/go test ./...
npm --prefix bindings test
```

The [CI workflow](../.github/workflows/bindings.yml) compares four isolated consumers against the locked npm artifact. Rebuild and commit the four identical compressed runtimes together. The generator reuses the published JS, replacing the file-relative WASM loader to embed the image module. The original package and website are not modified by this build.

### GitHub Actions only

**Release status:** New releases of the four Node.js-dependent bindings are paused. The workflows below describe the release process, not a list of published packages.

Use [Actions](https://github.com/saikiranreddyuppula/open-utility-tools/actions) > the workflow below > **Run workflow** on `main`. The default `dry-run` builds and tests without publishing or using registry credentials. Review the commit and run results. Dispatch that same workflow again with the indicated release mode only for a new version. No local uploads, manual tags or automatic publication on push or GitHub Release.

Each job checks for a current merged PR commit, reads the version from the reviewed manifests and rejects existing versions or tags before publishing. The bindings track the exact npm dependency in `bindings/package.json`; update the lock, language manifests and generated runtimes together. Keep each [environment](https://github.com/saikiranreddyuppula/open-utility-tools/settings/environments) restricted to the branch `main` with no tag rules. Use environment secrets only, never workflow inputs, shell arguments or issue comments.

| Workflow | Environment | Release mode and authorization |
| --- | --- | --- |
| [Publish Python](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-python.yml) | `pypi` | `publish`: PyPI trusted publishing of the tested wheel and sdist. No API token. |
| [Publish Rust](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-rust.yml) | `crates-io` | `first-release` only for an unregistered crate, then `trusted` via OIDC. Cargo dry run included in verification. |
| [Publish Java](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-java.yml) | `maven-central` | `publish`: sign and deploy `io.github.saikiranreddyuppula:open-utility-tools`. The dry run verifies unsigned artifacts only. |
| [Publish Go](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-go.yml) | `go-tags` | `publish`: create only the submodule tag `packages/go/vX.Y.Z` at the tested SHA. |
| [Publish core](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-core.yml) | `npm` | `publish`: npm trusted publishing with provenance, then create `core-vX.Y.Z` and a GitHub release. |

**One-time setup** for GitHub owner `saikiranreddyuppula`, repository `open-utility-tools`:

- Python: verify the primary email, then use [PyPI pending publishers](https://pypi.org/manage/account/publishing/) with project `open-utility-tools`, workflow `publish-python.yml` and environment `pypi`.
- Rust: [crates.io requires an initial token](https://crates.io/docs/trusted-publishing). Use a [short-lived token](https://crates.io/settings/tokens/new) restricted to `publish-new` and the crate name `open-utility-tools` as `CARGO_REGISTRY_TOKEN`. After the first successful release revoke the token and remove the secret. Configure the crate's trusted publisher for `publish-rust.yml` and environment `crates-io`. Trusted mode never falls back to the bootstrap token.
- Java: use the [Central Portal user token](https://central.sonatype.com/usertoken) pair as `MAVEN_USERNAME` and `MAVEN_PASSWORD`, not account login credentials. Set `GPG_PRIVATE_KEY` (ASCII-armored, passphrase-protected signing key) and `GPG_PASSPHRASE` with the corresponding [public key published](https://central.sonatype.org/publish/requirements/gpg/). The Maven GPG plugin's BC signer reads both from the job environment.
- npm: retain the [trusted publisher](https://docs.npmjs.com/trusted-publishers/) for `publish-core.yml`. If an environment is specified on npm it must be `npm`. Go needs no registry credentials.

**After publishing:** allow registry propagation, then run `node bindings/parity.mjs --released-python`, substituting `--released-rust`, `--released-java` or `--released-go` as appropriate. These install from the registry or module tag in a new consumer project. For npm use `node packages/core/scripts/check-consumer.mjs --published` after building core. If a release job fails, check registry state and tags before retrying. Never move a tag or reissue a published version. Only advertise an install command after a clean consumer passes.
