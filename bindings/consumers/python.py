import json
from pathlib import Path
import open_utility_tools as u

data = Path("sample.png").read_bytes()
try:
    u.call("math", "toRoman", 4000)
    raise AssertionError("accepted invalid input")
except u.CoreError:
    pass
print(json.dumps([
    u.discover(), u.describe("polynomial-evaluator"),
    *[u.run(item["slug"], item["example"]["input"]) for item in u.discover()],
    u.run("roman-numerals", {"value": 0}), u.run("unknown", {}),
    u.run("age-calculator", {}), u.to_roman(42),
    u.add_business_days("2026-06-05", 1, holidays=["2026-06-08"]),
    u.call("text/cases", "kebab", "Main List"),
    u.developer("asyncapi-validator-preview", {}),
    u.probe(u.convert(data, "png", maxWidth=40)),
    len(u.catalog()), u.exports(),
]))
