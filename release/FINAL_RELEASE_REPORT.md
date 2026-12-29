# Final Release Report

Date: 2026-12-29. Repository: `mattiaciuni/Mattia-Ciuni-Website`. Branch: `main`. Baseline commit: `2cc251f`.

## Commits

| Commit | Scope |
| --- | --- |
| `6ccfaa1` | fix(mcp): canonical identity source, enforced budgets, evidence classification |
| `c17f91d` | fix(discovery): advertise implemented MCP and A2A endpoints |
| `9f32333` | feat(site): MCP privacy, terms and public support page |
| `6f81eb7` | test: add MCP regression gates, retrieval evaluation and plugin validator |
| release docs commit | Release package, audit deliverables, ZIP |

## Verification summary

| Check | Result | Evidence |
| --- | --- | --- |
| Production build | PASS | `npm run build` exit 0; 587 HTML files; identity parity gate passed incl. 25 new MCP/identity/protocol checks |
| MCP conformance + retrieval + security + REST/A2A/SPARQL suite | PASS | 2039/2039 cases, 0 failed |
| Retrieval evaluation | PASS | P@5 1.00, MRR 0.95, abstention 5/5, claim classification 5/5 |
| Identity consistency | PASS | canonical email `anyone@mattiaciuni.com`, canonical profiles, no stale handles |
| Protocol discovery | PASS | OpenAPI/ai-index/llms/skill all advertise `/mcp` and `/a2a`; no contradictory text |
| Plugin package validator | 48 pass / 1 expected fail | Only `demo_recording_url` missing; package labeled incomplete |
| Plugin ZIP | PASS | `release/MATTIACIUNI_CHATGPT_PLUGIN.zip` contains plugin.json, mcp.json, 4 PNG assets |
| Production verification | BLOCKED | Wrangler is not authenticated (`npx wrangler whoami`: not authenticated); production still serves baseline commit `2cc251f` with stale MCP identity |
| Deployment | BLOCKED | Requires GitHub push/Cloudflare auto-deploy or authenticated wrangler access |
| Demo recording | BLOCKED | Must be recorded by Mattia |
| Domain verification | BLOCKED | Requires OpenAI portal token |
| OpenAI submission | NOT SUBMITTED | Requires human action after blockers are cleared |

## Before -> after (confirmed defects)

| Defect | Before | After |
| --- | --- | --- |
| Stale identity | MCP returned `m@knowcomputer.com`, `0AIDev`, old X/Instagram | Derived from generated canonical snapshot: `anyone@mattiaciuni.com`, github `mattiaciuni`, x `mattia0dev`, instagram `mattia0dev` |
| Token budgets | `get_company` 1000 -> 1308 undeclared; `get_research` 700 -> 789 | Enforced via response-level budget loop; over-budget metadata trimmed until within; explicit `truncated`, `within_budget` |
| Graph limits | `explore` returned up to `limit * 3` edges | `limit` caps both edges and nodes; `bounded` reports counts and `limit_reached` |
| Unsupported preference | Chocolate ice-cream query returned unrelated statements | Explicit `insufficient_evidence` abstention with guard + coverage thresholds |
| Perspective attribution | Article titles/quotations treated as personal statements | Only authored prose; blockquotes and headings excluded; `evidence_type` and source hash |
| Claim verification | Development-status passages marked supporting candidate | Explicit classes supporting/contradicting/related/insufficient; heuristic labels; launch claim now contradiction heuristic |
| Discovery contradictions | `serverSideMcp: false`, "no server-side MCP" in OpenAPI/llms/skill | Removed; manifests generated from actual endpoints |
| Security | No content-type enforcement; prototype-key search crash | 415 on non-JSON; own-property lookups; CSP/Permissions-Policy headers |

## Changed files (main commits)

`functions/lib/knowledge.ts`, `functions/mcp.ts`, `functions/a2a.ts`, `functions/api/v1/[[path]].ts`, `scripts/gen-knowledge.mjs`, `scripts/gen-machine.mts`, `scripts/gen-ai-view.mts`, `scripts/check-identity-parity.mts`, `scripts/test-mcp.mjs`, `scripts/check-plugin-package.mjs`, `scripts/eval-retrieval.mts`, `scripts/bench-mcp.mjs`, `app/llms.txt/route.ts`, `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/support/page.tsx`, `agent-skills/read-and-cite-mattia-ciuni/SKILL.md`, `package.json`, plus release deliverables.

Unrelated pre-existing working-tree changes (editorial data, components, etc.) were deliberately not staged or committed.

## Remaining human actions

1. Push `main` to GitHub (or deploy with authenticated wrangler) so Cloudflare Pages publishes the new build and Functions.
2. Verify production URLs: `/mcp/`, `/support/`, `/privacy/`, `/terms/`, and a `get_contact` call.
3. Record the demo walkthrough; add `demo_recording_url` to `plugin.json`; rebuild ZIP; re-run `node scripts/check-plugin-package.mjs`.
4. Connect the MCP server in the OpenAI portal and complete domain verification with the exact challenge token.
5. Complete publisher verification, upload ZIP, run review cases end-to-end, submit.

## Limitations

- Verification was local; production endpoints could not be updated from this session.
- Retrieval metrics use a small curated dataset, not a general benchmark.
- `within_budget` can be false for budgets below the fixed metadata floor; flagged honestly.
- ChatGPT end-to-end review cases were not executed in this session.

## Addendum — production staleness and cache invalidation (2026-12-29)

- Verified production deployment SHA: `2cc251f` (baseline); live MCP still returned `m@knowcomputer.com` and snapshot `k-fab19b523358`. Cause: no new Cloudflare Pages deployment was created after the push (wrangler not authenticated, no deploy token or workflow) — not snapshot generation and not an edge-cached MCP response (`/mcp` JSON responses are `no-store`, `cf-cache-status: DYNAMIC`).
- Added automatic snapshot freshness: functions fetch `/deploy.json` and request `/knowledge/edge.json?v=<commit>` and `/knowledge/graph.json?v=<commit>` so each deployment uses a new asset cache key.
- Changed `/knowledge/*` cache policy to `public, max-age=0, must-revalidate`; global Cloudflare caching untouched.
- Added targeted purge command `npm run cache:purge` (12 knowledge/MCP URLs only; requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ZONE_ID`).
- Re-ran full suite after the change: 2039/2039 passed.
- Added `release/PRODUCTION_STALENESS_INVESTIGATION.md` and `release/ANTHROPIC_COMPLIANCE.md`.
