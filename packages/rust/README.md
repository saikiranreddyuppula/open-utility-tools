# Open Utility Tools for Rust

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and stable Rust and Cargo. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

The Rust binding is available from GitHub source only. Publication to crates.io is paused. Run this in your Cargo project:

```sh
cargo add --git https://github.com/saikiranreddyuppula/open-utility-tools.git --rev 30e669857e1fe2f1e247fe39410161ecf2814eb1 open-utility-tools
```

For a local checkout, use `cargo add --path /absolute/path/to/open-utility-tools/packages/rust` instead.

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
