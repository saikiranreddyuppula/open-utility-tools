# Changesets

This folder is managed by [Changesets](https://github.com/changesets/changesets). It tracks intended releases for the publishable packages in this repo (currently `@open-utility-tools/core`; the private root app is ignored).

Add a changeset for any change that should ship to npm:

```sh
bunx changeset
```

Pick the package(s), the semver bump (patch/minor/major), and write a summary — it becomes the changelog entry. Use `bun run version:packages` in a version PR. After merge, publish only through [GitHub Actions](../docs/libraries.md#github-actions-only).
