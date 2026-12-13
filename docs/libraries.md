# Open Utility Tools language libraries

Use [JavaScript](agents.md) directly, or call the same pinned npm 0.3.0 implementation from Python, Rust, Java or Go. All four are **local bindings, not standalone native rewrites**. Install Node.js 20+ on PATH on the machine running your program. No npm install, web service, React or network is required at runtime. These bindings do not run in a browser, WASM-only sandbox or environment without subprocess support.

## Installation

The [repository](https://github.com/saikiranreddyuppula/open-utility-tools) contains complete sources and bundled runtimes. Use the source instructions below for Python, Rust and Java until their public registry releases are confirmed. The Go submodule is released as `packages/go/v0.3.0`. For a local checkout, use `replace` as shown below.

| Language | Requirements | Install from the checked-out repository |
| --- | --- | --- |
| [Python](../packages/python) | Python 3.9+ in a virtual environment | `python -m pip install ./packages/python` |
| [Rust](../packages/rust) | Stable Cargo | From your Rust app: `cargo add --path /absolute/path/to/open-utility-tools/packages/rust` |
| [Java](../packages/java) | Java 17+ and Maven | `mvn -f packages/java/pom.xml install` then add the dependency below |
| [Go](../packages/go) | Go 1.21+ | From your Go module: `go mod edit -replace=github.com/saikiranreddyuppula/open-utility-tools/packages/go=/absolute/path/to/open-utility-tools/packages/go` then `go get github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0` |

```xml
<dependency>
  <groupId>io.github.saikiranreddyuppula</groupId>
  <artifactId>open-utility-tools</artifactId>
  <version>0.3.0</version>
</dependency>
```

### Install without cloning

From a virtual environment for Python, an existing Cargo project for Rust, or a Go module for Go:

```sh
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

Release from the reviewed main commit only. Verify registry ownership first. Never move an existing release tag.

- Go: tag `packages/go/v0.3.0` and verify `node bindings/parity.mjs --released-go` using a clean module cache.
- Python: after email and account verification, configure a [pending trusted publisher](https://pypi.org/manage/account/publishing/) for `open-utility-tools`, owner `saikiranreddyuppula`, repository `open-utility-tools`, workflow `publish-python.yml`, environment `pypi`. Run [Publish Python](https://github.com/saikiranreddyuppula/open-utility-tools/actions/workflows/publish-python.yml) on main.
- Rust: verify the account and authorize Cargo privately with `cargo login`. Run `cargo publish --manifest-path packages/rust/Cargo.toml --locked`.
- Java: configure a published GPG signing key and Maven server `central` for the verified namespace following [Central's guide](https://central.sonatype.org/publish/publish-portal-maven/). Run `mvn -f packages/java/pom.xml -Pcentral clean deploy`.

Only advertise registry installation after a fresh consumer can install that exact public version.
