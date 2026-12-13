# Open Utility Tools auth.md

AI agents and other clients can access the public catalog and search tools anonymously. No sign-in or account is required.

## Registration and credentials

Use anonymous access for every request. There is no registration or provisioning endpoint. Open Utility Tools does not issue API keys, bearer tokens or session credentials. Omit the `Authorization` header and cookies. Never ask the user for credentials to use these services.

## Public endpoints

- `GET /catalog.json` lists tools and local package capabilities.
- `GET /.well-known/search?q=merge%20pdf` searches by public keywords.
- `POST /mcp` accepts MCP requests for catalog search and lookup.
- `POST /a2a` accepts A2A search messages.

For example, retrieve the catalog without credentials.

```sh
curl -fsS https://www.openutilitytools.com/catalog.json
```

See the [developer guide](https://www.openutilitytools.com/developers.md) for request examples and the [API catalog](https://www.openutilitytools.com/.well-known/api-catalog) for service descriptions. Send only public keywords or tool slugs. Process files and private inputs locally.
