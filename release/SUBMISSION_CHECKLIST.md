# Submission Checklist

States are separated: source complete / production verified / package validated / ready for submission / submitted / approved / published.

## Package contents (source complete)

| Item | Status | Evidence |
| --- | --- | --- |
| `plugin.json` (Agent Plugins schema 1.0.0) | PASS | Local validator |
| `mcp.json` (remote Streamable HTTP, auth none) | PASS | Local validator |
| Listing metadata (name, subtitle, description, category, prompts) | PASS | Local validator limits |
| Icons: logo, logoDark, composerIcon, composerIconDark | PASS | 512x512 PNG, square, < 5 MiB |
| 5 positive + 3 negative review cases | PASS | Local validator |
| No commerce declaration | PASS | `review.commerce: false` |
| Countries unrestricted | PASS | `publication.countries: []` |
| Release notes | PASS | `publication.release_notes` |
| Routes: `/mcp/`, `/support/`, `/privacy/`, `/terms/` | PASS locally / BLOCKED in production | Local build exports all four; production still on previous commit |
| Demo recording URL | FAIL / BLOCKED | Missing; see DEMO_RECORDING_GUIDE.md |
| No secrets, env vars, private bindings, hooks, stdio dependencies | PASS | Local validator scans package |

`node scripts/check-plugin-package.mjs`: **48 passed, 1 failed** (only the missing demo recording).

## Server readiness (local verified)

| Check | Status | Evidence |
| --- | --- | --- |
| 12 tools schemas, annotations, outputs | PASS | 2039/2039 tests |
| Identity canonical and consistent | PASS | Parity gate + tool tests |
| Protocol discovery consistent | PASS | Parity gate + protocol-discovery suite |
| Budgets, graph limits, abstention, claim classes | PASS | Regression tests + evaluation |
| Security/privacy controls | PASS locally | MCP security suite; production WAF/rate context still platform-side |

## External states

| Step | Status |
| --- | --- |
| Source implementation complete | YES (commits on main) |
| Production verified | NO — deployment/push not confirmed |
| Package validated | PARTIAL — 1 expected failure (demo recording) |
| Ready for submission | NO — needs deployment verification, demo recording, domain challenge token |
| Submitted for review | NO |
| Approved | NO |
| Published | NO |

## Human actions before submission

1. Push/deploy current `main` to Cloudflare Pages (or connect repository auto-deploy) and verify the four URLs return 200.
2. Open the OpenAI portal, connect `https://mattiaciuni.com/mcp` with authentication "none", and complete the domain verification challenge:
   - Portal shows a token; place the exact token as plain text at `https://mattiaciuni.com/.well-known/openai-apps-challenge`.
   - Implementation route for the token must be prepared after receiving it (do not invent one). See DEPLOYMENT_AND_ROLLBACK.md.
3. Record the demo video and add its URL to `plugin.json`.
4. Regenerate the ZIP and re-run `node scripts/check-plugin-package.mjs`.
5. Complete publisher identity verification in OpenAI Platform settings.
6. Upload the ZIP, resolve automated findings, run the five positive and three negative prompts, then submit.
