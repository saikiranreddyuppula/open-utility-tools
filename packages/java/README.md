# Open Utility Tools for Java

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and Java 17+ and Maven. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

Add [Open Utility Tools 0.3.0 from Maven Central](https://central.sonatype.com/artifact/io.github.saikiranreddyuppula/open-utility-tools/0.3.0) to `<dependencies>` in your application's `pom.xml`:

```xml
<dependency>
  <groupId>io.github.saikiranreddyuppula</groupId>
  <artifactId>open-utility-tools</artifactId>
  <version>0.3.0</version>
</dependency>
```

Maven resolves the dependency without a local build. To test a source checkout instead, run `mvn -f packages/java/pom.xml install` from the [repository](https://github.com/saikiranreddyuppula/open-utility-tools) root.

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
