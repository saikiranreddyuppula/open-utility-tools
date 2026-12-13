# Open Utility Tools for Go

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and Go 1.21+. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

Install the [tagged submodule](https://pkg.go.dev/github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0):

```sh
go get github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0
```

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

Five operations support the agent contract. Direct utilities use positional arguments. The catalog includes non-executable website metadata; inspect `binding` before dispatch. The [guide](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/docs/libraries.md) covers direct calls, errors, limitations and release status.

MIT license.
