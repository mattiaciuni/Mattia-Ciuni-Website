# MCP Test Results

Command: `node scripts/test-mcp.mjs` (spawns local `wrangler pages dev out` on 127.0.0.1:8791; uses the official `@modelcontextprotocol/sdk` client and raw HTTP).

## Result: 2039 cases, 2039 passed, 0 failed

| Suite | Passed |
| --- | --- |
| mcp-protocol | 209 |
| mcp-tools | 33 |
| fetch-parity | 503 |
| search-retrieval | 257 |
| validation-adversarial | 68 |
| content-isolation | 224 |
| knowledge-consistency | 8 |
| protocol-discovery | 6 |
| rest-api | 27 |
| webfinger | 9 |
| a2a | 15 |
| sparql | 20 |
| dataset-graph | 54 |
| official-sdk | 4 |
| rate-limit | 2 |
| **Total** | **2039** |

## Defect regressions now covered

| Defect | Regression tests |
| --- | --- |
| Stale identity (`m@knowcomputer.com`, `0AIDev`, old X/Instagram) | `get_contact canonical email`, `get_contact canonical social profiles`, `get_profile canonical public profiles`, `no stale identity in profile/company/contact` |
| Token budget violations | `get_company enforces 1000 token budget with truncation metadata`, `get_research enforces 700 token budget with truncation metadata`, existing `search respects token budget`, `get_context respects tight budget with metadata` |
| Graph limit overflow | `explore respects edge and node limit`, `explore reports returned counts accurately`, `explore depth bounded` |
| Unsupported preferences returning noise | `unsupported personal preference query abstains`, plus eval dataset (5/5 abstentions) |
| Article titles or quotations treated as personal statements | `get_perspective labels documented statements`, `get_perspective marks authored statements with source hash and date` |
| Lexical match presented as proof | `verify_claim classifies supporting evidence explicitly`, `verify_claim labels every evidence classification`, `in-development passages are not supporting evidence for a launch claim`, `development status detected as heuristic contradiction` |
| Contradictory discovery declarations | `well-known OpenAPI advertises implemented MCP and A2A`, `well-known OpenAPI does not deny MCP`, `ai/index.json advertises MCP endpoint`, `llms.txt advertises MCP and does not contradict it`, `agent skill advertises MCP without contradiction` |
| Malformed transport input | `non-JSON content type rejected with 415`, existing JSON-RPC/body/Origin/SSRF/path/injection tests |
| Prototype-key search crash | Injection query `{{constructor.constructor('return process')()}}` treated as data and returns safe abstention |

## Additional verification

- Identity/protocol build gate: `tsx scripts/check-identity-parity.mts` — passed (includes 25 new checks for identity snapshot, protocol discovery, support/privacy/terms).
- Full production build: `npm run build` — exit 0.
- Retrieval evaluation: see RETRIEVAL_EVALUATION.md.
- Benchmark: see PERFORMANCE_BENCHMARKS.md.

## Not executed in this session

- ChatGPT end-to-end conversational tests (requires deployed endpoint and ChatGPT plugin connection).
- MCP Inspector UI run, Python SDK client, Codex/Claude Code/Cursor/VS Code/OpenCode/Freebuff clients.
