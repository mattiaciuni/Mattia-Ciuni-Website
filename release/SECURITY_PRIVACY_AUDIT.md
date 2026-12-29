# Security and Privacy Audit

## Controls verified by tests

| Control | Evidence |
| --- | --- |
| Strict JSON-RPC validation | `mcp-protocol` suite: wrong version, batches, malformed JSON, unsupported method, invalid params |
| Request-size limit | 64 KiB cap; oversized body returns 413 |
| Content-Type enforcement | non-JSON POST returns 415 |
| Protocol version validation | unsupported `MCP-Protocol-Version` returns 400 |
| Input schemas | all 12 tools use `additionalProperties: false`, min/max limits, enum validation, cursor validation |
| SSRF prevention | `fetch` accepts only HTTPS canonical mattiaciuni.com URLs; rejects credentials, ports, other hosts, file/data/javascript schemes |
| Path traversal / private paths | ids `../../etc/passwd`, `admin/feedback`, `nda`, NUL and encoded traversal rejected; snapshot excludes admin/nda/private/scheduled content |
| Prompt injection treated as data | injection queries return data or abstention; no secret/system prompt leakage |
| Prototype pollution guard | search lookups use own-property checks; `constructor` queries no longer crash or leak prototype values |
| Rate limiting | 600 requests/min per client key, in-memory bucket, 429 with Retry-After; verified by rate-limit suite |
| CORS and Origin | HTTPS origins allowed with CORS echo, non-HTTPS remote Origin rejected (403); no credentials/cookies |
| Security headers | `X-Content-Type-Options`, `Referrer-Policy`, CSP `default-src 'none'; frame-ancestors 'none'`, Permissions-Policy |
| No persistent query storage | application writes no request logs or database rows; rate counters live in memory only |
| No authentication/account requirement | anonymous read-only by design; no OAuth server advertised as existing |
| Private content isolation | every snapshot document checked for admin/nda/private URLs and future scheduled dates |
| Secrets | none in MCP code, client code or plugin package; validator scans package for secret/credential patterns |

## Data handling (MCP)

- Inputs: query text and tool arguments processed transiently at the edge.
- Storage: none in application storage; no analytics or tracking on `/mcp`.
- Rate limiting: IP-derived key held in an in-memory map inside the Cloudflare isolate, reset after 60 seconds, not persisted.
- Hosting: Cloudflare Pages/Functions processes requests as infrastructure provider under its own logs/retention.
- Recipients: Cloudflare only; no sale, advertising or profiling.

## Limitations

- Rate limiting is per-isolate memory, not a global distributed limiter; Cloudflare platform protections complement it.
- Tool responses include snapshot metadata and publication timestamps, which are public corpus metadata, not user data.
- Full production verification and Cloudflare dashboard/WAF configuration require deployment access.

No security control was weakened to make tests pass.
