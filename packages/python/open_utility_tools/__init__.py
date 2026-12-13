"""Local Python bindings to Open Utility Tools core 0.3.0 (Node 20+)."""
import base64
import json
import subprocess
from importlib.resources import files
from typing import Any, Optional

_NODE = "const b=require('fs').readFileSync(0),i=b.indexOf(10),js=require('zlib').gunzipSync(b.subarray(i+1));import('data:text/javascript;base64,'+js.toString('base64')).then(m=>m.execute(b.subarray(0,i).toString('utf8'))).then(s=>process.stdout.write(s)).catch(()=>process.exit(1))"


class CoreError(ValueError):
    """A direct utility rejected its arguments or the export is unavailable."""


def _encode(value: Any) -> dict:
    if isinstance(value, (bytes, bytearray)):
        return {"$bytes": base64.b64encode(value).decode("ascii")}
    raise TypeError(f"Cannot encode {type(value).__name__}")


def _invoke(op: str, *args: Any) -> Any:
    payload = json.dumps({"op": op, "args": args}, allow_nan=False, default=_encode)
    runtime = files(__package__).joinpath("core.mjs.gz").read_bytes()
    try:
        result = subprocess.run(
            ["node", "-e", _NODE], input=payload.encode() + b"\n" + runtime,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30, check=True,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise RuntimeError("Cannot run local core; check Node.js 20+ and timeout") from exc
    response = json.loads(result.stdout)
    if "error" in response:
        raise CoreError(response["error"]["message"])
    return response["value"]


def discover(query: str = "") -> list[dict]:
    return _invoke("discover", query)


def describe(slug: str) -> Optional[dict]:
    return _invoke("describe", slug)


def run(slug: str, inputs: Any) -> dict:
    """Return the npm result envelope, including structured failure codes."""
    return _invoke("run", slug, inputs)


def catalog() -> list[dict]:
    return _invoke("catalog")


def exports() -> dict:
    return _invoke("exports")


def definition(slug: str) -> dict:
    return _invoke("definition", slug)


def developer(slug: str, values: dict[str, str]) -> dict:
    return _invoke("developer", slug, values)


def call(module: str, name: str, *args: Any) -> Any:
    """Call an indexed direct function with positional arguments."""
    return _invoke("call", module, name, *args)


def add_business_days(start: str, count: int, **options: Any) -> dict:
    return call("time/add-business-days", "addBusinessDays", start, count, options)


def to_roman(number: int) -> str:
    return call("math", "toRoman", number)


def probe(data: bytes) -> dict:
    return call("image", "probe", data)


def convert(data: bytes, format: str, **options: Any) -> bytes:
    result = call("image", "convert", data, dict(options, format=format))
    return base64.b64decode(result["$bytes"])
