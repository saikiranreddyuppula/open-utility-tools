"""Fail closed before an Actions release. No registry credentials required."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tomllib
import xml.etree.ElementTree as ET

REPO = "saikiranreddyuppula/open-utility-tools"
ROOT = Path("packages")
CRATE = "https://crates.io/api/v1/crates/open-utility-tools"


def github(path):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{path}"]))


def status(url):
    return subprocess.check_output([
        "curl", "--silent", "--show-error", "--max-time", "30", "--retry", "2",
        "--user-agent", f"release-check (https://github.com/{REPO})",
        "--output", "/dev/null", "--write-out", "%{http_code}", url,
    ], text=True)


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def check(package, mode):
    sha = os.environ["GITHUB_SHA"]
    require(os.environ["GITHUB_REPOSITORY"] == REPO and
            os.environ["GITHUB_REF"] == "refs/heads/main" and
            os.environ["GITHUB_EVENT_NAME"] == "workflow_dispatch", "Manual main releases only")
    require(github("commits/main")["sha"] == sha, "Stale run: dispatch again on main")
    require(any(p["merged_at"] and p["base"]["ref"] == "main" and p["merge_commit_sha"] == sha
                for p in github(f"commits/{sha}/pulls")), "Expected a PR merged into main")

    core = json.loads((ROOT / "core/package.json").read_text())
    version = core["version"] if package == "core" else json.loads(
        Path("bindings/package.json").read_text())["devDependencies"]["@open-utility-tools/core"]
    require(re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", version), "Expected stable X.Y.Z")
    if package == "core":
        require(core["name"] == "@open-utility-tools/core", "Unexpected npm package")
    elif package in ("python", "rust"):
        filename, key = ("pyproject.toml", "project") if package == "python" else ("Cargo.toml", "package")
        meta = tomllib.loads((ROOT / package / filename).read_text())[key]
        require((meta["name"], meta["version"]) == ("open-utility-tools", version), "Manifest mismatch")
    elif package == "java":
        pom = ET.parse(ROOT / "java/pom.xml")
        coords = [pom.findtext("{*}" + k) for k in ("groupId", "artifactId", "version")]
        require(coords == ["io.github.saikiranreddyuppula", "open-utility-tools", version], "POM mismatch")
    else:
        require(package == "go" and (ROOT / "go/go.mod").read_text().splitlines()[0] ==
                f"module github.com/{REPO}/packages/go", "Unexpected Go module")

    print(f"{package} {version}: {mode}", flush=True)
    if mode != "dry-run":
        if package == "rust":
            require(mode in ("first-release", "trusted"), "Invalid Rust mode")
            expected = "404" if mode == "first-release" else "200"
            require(status(CRATE) == expected, "Check crate ownership and publishing mode")
        else:
            require(mode == "publish", "Invalid mode")
        if package in ("go", "core"):
            tag = ("packages/go/v" if package == "go" else "core-v") + version
            require(not github(f"git/matching-refs/tags/{tag}"), "Tag already exists")
        if package != "go":
            url = {
                "python": f"https://pypi.org/pypi/open-utility-tools/{version}/json",
                "rust": f"{CRATE}/{version}",
                "core": f"https://registry.npmjs.org/@open-utility-tools%2fcore/{version}",
                "java": "https://repo.maven.apache.org/maven2/io/github/saikiranreddyuppula/"
                        f"open-utility-tools/{version}/open-utility-tools-{version}.pom",
            }[package]
            require(status(url) == "404", "Version already published or registry unavailable")
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        print(f"version={version}", file=output)


if __name__ == "__main__":
    check(*sys.argv[1:])
