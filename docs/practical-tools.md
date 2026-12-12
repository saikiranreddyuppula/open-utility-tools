# Practical utilities and post-quantum checks

Upstream e65e47c contains 985 tool configs. Its generated site registry omitted Magic Decoder and Secret Scanner & Redactor. Regeneration picked up both before counting additions. The 25 everyday and 25 developer tools plus two cryptography pages bring the visible total to 1,037.

## Selection evidence

- The [2025 American Time Use Survey](https://www.bls.gov/news.release/atus.htm) records widespread daily participation in household activities, including food preparation. This motivated recipe, shopping, project, energy and scheduling tools. The existing catalog already handled ingredient conversions and date arithmetic. The additions handle whole lists, plans and constraints.
- The [2026 Stack Overflow survey](https://survey.stackoverflow.co/2026/technology/data) reports Docker or Compose usage at 59.1% and npm at 54.6% in the cloud development question. The image reference and lockfile tools support those workflows. [GitHub's SPDX export](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/export-dependencies-as-sbom) supplies an input for the license inventory. CSV joins, log analysis and coverage reports address common data and release tasks.
- These are indicators of relevant activities. No per-tool traffic estimates or user data were collected.

## Cryptography scope

[NIST's December 3 statement](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security) reaffirmed confidence in its PQC standards. The [December 5 joint statement](https://www.anthropic.com/news/joint-statement-cryptography) describes research into cryptographic weaknesses. [RSA-2026-21](https://community.rsa.com/s/article/RSA-2026-21-Critical-Security-Update-for-RSA-Authentication-Manager) concerns the Authentication Manager product. These sources do not identify the reported incident or establish a general break of RSA.

The lab covers key establishment under [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) and signature verification under [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) and [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final). It uses [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum) 0.8.0. The project reports no independent audit. These local checks provide neither FIPS validation nor a trust decision. They accept no private keys, produce no production keys and do not change the site's transport security.

[ACVP data at c719d09](https://github.com/usnistgov/ACVP-Server/tree/c719d09ba78c58c8a2083f0967c23fafb2e088bc/gen-val/json-files) supplies the public samples in `lib/practical/acvp.json`. Each record joins prompt.json with expectedResults.json by case ID.

| Directory | Case | Check |
| --- | --- | --- |
| ML-KEM-encapDecap-FIPS203 | 26 | ML-KEM-768 ciphertext and shared secret |
| ML-DSA-sigVer-FIPS204 | 32 | ML-DSA-65 external pure signature |
| SLH-DSA-sigVer-FIPS205 | 1 | SLH-DSA-SHA2-128f external pure signature |

## Maintenance

Edit definitions in `lib/practical`, then run `bun scripts/gen-practical.ts`, `bun run registry:gen`, `bun run tools:doc` and `bun run core:build`. Generated core entries are catalog metadata only. The website hides unpublished import paths.

Run `bun test scripts/practical.test.ts` and `bun run build`. With the exported out directory served on port 4321 and Playwright Chromium installed, run `node scripts/practical-browser.mjs`. SITE_URL overrides the origin and SCREEN_DIR enables screenshots. Browser tests check every exported tool path exists and exercise the 52 additions at two widths.
