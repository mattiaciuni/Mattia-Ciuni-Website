# Performance Benchmarks

Method: sequential requests against the local Cloudflare Pages runtime (`wrangler pages dev out`, 127.0.0.1), 1 cold + 15 warm samples per endpoint, 2026-12-29. This is not a production measurement and not a load test.

## Baseline context (build-level)

- Build output: 587 HTML files; 47 published articles, 9 notes, 1 feedback, 83 snapshot documents.
- AI View: 63 AI pages; `llms-full.txt` 392.5 KB; aggregate raw HTML tokens 1,376,344 -> AI HTML tokens 191,718 (86.1% reduction); visible content tokens 112,539 -> 113,141 (content completeness preserved within measurement method).
- Response sizes measured at MCP layer are reported below; token counts are approximate (bytes/4).

## Local MCP latency and payload size

| Tool / method | Cold ms | Warm p50 | Warm p95 | Warm p99 | Response bytes | Approx tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| initialize | 71.9 | 42.4 | 61.4 | 61.4 | 541 | 136 |
| tools/list | 38.1 | 43.6 | 54.6 | 54.6 | 10,393 | 2,599 |
| get_profile | 47.1 | 42.1 | 70.5 | 70.5 | 6,628 | 1,657 |
| get_company (1000 budget) | 38.6 | 32.2 | 953.8* | 953.8* | 7,472 | 1,868 |
| search (5 results) | 37.3 | 31.5 | 37.2 | 37.2 | 9,580 | 2,395 |
| fetch (1200 budget) | 38.5 | 26.9 | 37.8 | 37.8 | 10,018 | 2,505 |
| explore (depth 2, limit 10) | 121.6 | 27.7 | 115.2 | 115.2 | 8,430 | 2,108 |
| get_context (800 budget) | 34.0 | 33.7 | 37.6 | 37.6 | 6,499 | 1,625 |

\* Single outlier among 15 samples on local wrangler; median is 32.2 ms. Warm-up/CPU contention on a Windows development machine; not representative of Cloudflare edge production.

## Budget behavior after fix

| Tool | Requested budget | Reported estimate | Truncated |
| --- | ---: | ---: | --- |
| get_company | 1000 | 874 (local unit check) | yes (related documents trimmed) |
| get_research | 700 | 634 (local unit check) | yes (items trimmed) |
| get_context | 200 | 408 (metadata floor, `budget_exceeded: true`) | yes, honest flag |

Metadata reports `token_budget`, `estimated_tokens`, `within_budget`, `budget_exceeded`, `tokenizer` approximation note and `truncated`. Tight scalar budgets below the metadata floor are explicitly marked as exceeding budget rather than falsely claiming compliance.

Reproduce: `node scripts/bench-mcp.mjs`.
