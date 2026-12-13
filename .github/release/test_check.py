import json
import os
import unittest
from unittest.mock import patch

import check


class ReleaseCheck(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, GITHUB_REF="refs/heads/main", GITHUB_SHA="current",
                         GITHUB_REPOSITORY=check.REPO, GITHUB_EVENT_NAME="workflow_dispatch",
                         GITHUB_OUTPUT=os.devnull)
        env.start()
        self.addCleanup(env.stop)
        self.responses = {
            "commits/main": {"sha": "current"},
            "commits/current/pulls": [{"merged_at": "today", "base": {"ref": "main"},
                                       "merge_commit_sha": "current"}],
        }
        github = patch.object(check, "github", side_effect=lambda path: self.responses.get(path, []))
        github.start()
        self.addCleanup(github.stop)
        status = patch.object(check, "status", return_value="404")
        self.status = status.start()
        self.addCleanup(status.stop)

    def test_dry_runs(self):
        for package in ("core", "go", "rust", "python", "java"):
            check.check(package, "dry-run")
        self.status.assert_not_called()

    def test_stale_or_unmerged(self):
        self.responses["commits/current/pulls"] = []
        with self.assertRaisesRegex(SystemExit, "PR merged"):
            check.check("go", "publish")
        self.responses["commits/main"]["sha"] = "new"
        with self.assertRaisesRegex(SystemExit, "Stale"):
            check.check("python", "publish")

    def test_no_overwrites(self):
        version = json.loads(check.Path("bindings/package.json").read_text())["devDependencies"]["@open-utility-tools/core"]
        self.responses[f"git/matching-refs/tags/packages/go/v{version}"] = [{"ref": "existing"}]
        with self.assertRaisesRegex(SystemExit, "Tag already"):
            check.check("go", "publish")
        for code in ("200", "403", "500"):
            self.status.return_value = code
            for package in ("core", "java", "python"):
                with self.assertRaisesRegex(SystemExit, "already published"):
                    check.check(package, "publish")

    def test_rust_modes(self):
        check.check("rust", "first-release")
        with self.assertRaisesRegex(SystemExit, "mode"):
            check.check("rust", "trusted")
        self.status.return_value = "200"
        with self.assertRaisesRegex(SystemExit, "mode"):
            check.check("rust", "first-release")
        self.status.side_effect = ["200", "404"]
        check.check("rust", "trusted")


if __name__ == "__main__":
    unittest.main()
