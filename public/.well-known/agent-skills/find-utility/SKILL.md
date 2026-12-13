---
name: find-utility
description: Find a browser utility for a task and return its canonical link and local processing options.
---

# Find a utility

1. Choose a short, public description such as `merge PDF`. Keep actual files, private text and credentials out of search terms.
2. URL-encode the keywords and request [catalog search](https://www.openutilitytools.com/.well-known/search?q=merge%20pdf) with the `q` parameter. In a WebMCP browser, use `local_search_tools` with a `query` string to search locally.
3. Match the task and conversion direction against the returned names and descriptions. Try fewer words if needed.
4. Return the canonical tool URL. Request that URL with `Accept: text/markdown` for usage information. Use `open_tool` with its exact slug only when the user wants to navigate.
5. Keep processing on the user's device. Search endpoints accept public keywords only.
