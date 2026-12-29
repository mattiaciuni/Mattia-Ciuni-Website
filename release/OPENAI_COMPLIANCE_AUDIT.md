# OpenAI Plugin Compliance Audit

Date: 2026-12-29. Package: `release/mattia-ciuni-chatgpt-plugin/` (Agent Plugins format, v1.0.0).
Sources checked: current OpenAI plugin guidelines, submission and review pages (`developers.openai.com/plugins/*`), downloaded 2026-12-29. Local checks only; this is not official OpenAI approval.

## Summary

| Area | Status | Evidence |
| --- | --- | --- |
| Single clear purpose, read-only publisher plugin | PASS | 12 tools, all `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`; no write or outbound tools |
| Tool names/descriptions/hints match behavior | PASS | `tools/list` verified by test suite; every tool tested for strict input schema and structured output |
| Safe errors and bounded execution | PASS | body cap 64 KiB, strict JSON-RPC/Content-Type checks, 12 schemas bounded, token budgets enforced |
| No commerce | PASS | `review.commerce: false`, `commerce_description`; no checkout, pricing, ads, affiliate or payment surfaces |
| No impersonation / fabricated opinions | PASS | profile/contact/perspective disclaimers; quotations excluded from personal statements; abstention on unsupported queries |
| Privacy policy covers MCP processing | PASS (deployed state BLOCKED) | `/privacy/` section "The MCP server and public APIs" added and exported in local build |
| Support and terms URLs | PASS (deployed state BLOCKED) | `/support/` created; `/terms/` section added; local build exports both |
| Listing metadata limits | PASS | `scripts/check-plugin-package.mjs`: displayName 13 chars, shortDescription 24, longDescription < 4000, developerName 12, 3 unique prompts < 128 |
| Icons | PASS | four 512x512 PNG files, square, < 5 MiB, referenced with ./-relative paths |
| Countries: unrestricted | PASS | `publication.countries: []` (documented as removing country restrictions) |
| Auth: none | PASS | `mcp.json` server entry `extensions["com.openai"].auth.type: "none"`, no headers or secrets |
| Review cases | PASS | exactly 5 positive and 3 negative cases with prompts, tools and expected behavior |
| Demo recording | FAIL / BLOCKED | No recording exists; `demo_recording_url` intentionally omitted. Package is **incomplete** until Mattia records it (see DEMO_RECORDING_GUIDE.md) |
| Domain verification | BLOCKED | Requires the exact token from the OpenAI portal; no fake token created |
| Publisher identity verification | BLOCKED | Must be completed by Mattia in the OpenAI Platform dashboard |
| End-to-end ChatGPT review test | BLOCKED | Requires deployment and a ChatGPT connection; not executed in this session |
| Submission / approval / publication | NOT STARTED | Must not be done on Mattia's behalf |

## Local validator output

`node scripts/check-plugin-package.mjs`: 48 passed, 1 failed. The single failure is the missing demo recording URL. All other structural, metadata, icon, auth, review-case, no-commerce and no-secret checks pass.

## Prohibited-content check

- No OpenAI logo, no "official", no endorsement implication.
- No comparative or unverifiable promotional claims.
- No tool-selection manipulation instructions.
- No credentials, environment variables, reviewer instructions or lifecycle hooks in the ZIP.
- No repository source tree in the package.

## Remaining human actions

1. Deploy the current main branch to Cloudflare Pages and verify the four public URLs.
2. Record the demo walkthrough and upload it to an accessible URL.
3. Add `review.demo_recording_url` to `plugin.json` and re-run the validator.
4. Complete publisher verification and domain verification in the OpenAI portal.
5. Upload the ZIP, resolve portal findings, run the review cases end-to-end, then submit.
