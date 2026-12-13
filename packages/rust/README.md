# Open Utility Tools for Rust

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and stable Rust and Cargo. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

From the [repository](https://github.com/saikiranreddyuppula/open-utility-tools) root, substituting an absolute package path from your application:

```sh
cargo add --path ./packages/rust
```

```rust
use open_utility_tools::{json, run, to_roman};

fn main() -> open_utility_tools::Result<()> {
    println!("{}", to_roman(42)?); // XLII
    println!("{}", run("leap-year-checker", json!({"year": 2000}))?["value"]); // true
    Ok(())
}
```

Five operations support the agent contract. Direct utilities use positional arguments. The catalog includes non-executable website metadata; inspect `binding` before dispatch. The [guide](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/docs/libraries.md) covers direct calls, errors, limitations and release status.

MIT license.
