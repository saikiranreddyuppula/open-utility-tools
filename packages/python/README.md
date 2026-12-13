# Open Utility Tools for Python

Local bindings to `@open-utility-tools/core@0.3.0`. Requires **Node.js 20+** on PATH and Python 3.9+. No runtime npm installation, uploads or service account. Each call starts a Node process with the bundled JavaScript and WASM.

In a virtual environment, install from [PyPI](https://pypi.org/project/open-utility-tools/0.3.0/):

```sh
python3 -m pip install open-utility-tools==0.3.0
```

```python
import open_utility_tools as utility

print(utility.to_roman(42))  # XLII
print(utility.run("leap-year-checker", {"year": 2000})["value"])  # True
```

Five operations support the agent contract. Direct utilities use positional arguments. The catalog includes non-executable website metadata; inspect `binding` before dispatch. The [guide](https://github.com/saikiranreddyuppula/open-utility-tools/blob/main/docs/libraries.md) covers direct calls, errors, limitations and release status.

MIT license.
