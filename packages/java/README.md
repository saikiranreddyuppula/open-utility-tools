# Open Utility Tools for Java

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and Java 17+ and Maven. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

From the [repository](https://github.com/saikiranreddyuppula/open-utility-tools) root:

```sh
mvn -f packages/java/pom.xml install
```

Then depend on `io.github.saikiranreddyuppula:open-utility-tools:0.3.0` in your application's Maven project.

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

Five operations support the agent contract. Direct utilities use positional arguments. The catalog includes non-executable website metadata; inspect `binding` before dispatch. The [guide](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/docs/libraries.md) covers direct calls, errors, limitations and release status.

MIT license.
