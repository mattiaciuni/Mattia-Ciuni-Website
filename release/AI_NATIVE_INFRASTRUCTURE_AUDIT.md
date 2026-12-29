# AI-Native Infrastructure Audit

Date: 2026-12-29. Baseline commit: `2cc251f`.

## Representations

| Surface | Status | Evidence |
| --- | --- | --- |
| Human HTML | PASS | 587 exported HTML files; build passed identity parity |
| AI View (`/ai/*`) | PASS | 63 AI pages generated; semantic HTML without scripts (parity gate) |
| Markdown cards (`*.md`) | PASS | Generated for every published page; parity gate verifies inventory |
| Plain text, JSON, JSON-LD | PASS | Machine representations exported; content negotiated with `Vary: Accept` |
| `llms.txt` / `llms-full.txt` | PASS | Regenerated; now advertises `/mcp` and `/a2a` instead of denying them; 392.5 KB full text |
| RSS / sitemaps | PASS | Parity gate verifies published sets, no scheduled leakage, no redirect chains |
| Knowledge snapshot | PASS | 83 public documents, 18 entities, 985 relationships, 2009 triples, version `k-a838f8b41ed5` in the local build |
| Content hashes and dates | PASS | Every document has SHA-256 content hash, canonical URL, author and publication date; tested by suite |

## Identity consistency

Single canonical identity is declared in `lib/identity.ts` and `lib/brand.ts`. The knowledge generator now emits it (email `anyone@mattiaciuni.com`, GitHub `mattiaciuni`, X `mattia0dev`, Instagram `mattia0dev`, LinkedIn `in/mattiaciuni`), and the MCP engine derives profile/contact/company facts from the generated snapshot rather than constants.

Regression gate added to `scripts/check-identity-parity.mts`:
- snapshot email and every social URL match `lib/identity.ts`;
- no stale handles (`0AIDev`, `mciunim`, `m@knowcomputer.com`, old X handle) in the snapshot identity;
- support/privacy/terms pages present and cover MCP;
- build fails if any of these regress.

## Protocol discovery (before -> after)

| Surface | Before | After |
| --- | --- | --- |
| `/.well-known/openapi.json` | `serverSideMcp: false`, description denied MCP/A2A | `serverSideMcp: true`, `a2aAgent: true`, real endpoints |
| `/ai/index.json` protocols | `serverSideMcp: false`, `a2aAgent: false` | true with endpoint manifests |
| `/llms.txt` | "no server-side MCP or A2A agent" | lists `/mcp` and `/a2a` with manifests |
| Agent skill | denied server MCP and A2A | lists MCP, REST API and A2A endpoints |
| `/.well-known/mcp.json` | present | unchanged contract, regenerated snapshot version |
| WebFinger, api-catalog, agent card, dataset, knowledge graph | present | verified in test suite (REST/A2A/SPARQL/WebFinger suites) |

## Content negotiation and caching

- `functions/_middleware.ts` sets `Vary: Accept` and negotiates text/html, text/markdown, text/plain, application/json and application/ld+json with ETags.
- MCP endpoint responses are `Cache-Control: no-store`; human `/mcp/` page is cacheable for 300s with `Vary: Accept, Origin`.
- Static knowledge artifacts are regenerated atomically during the build, so the snapshot version and edge function share one deployment.

## Known limitations

- Some Italian queries are handled through a small domain cross-language expansion map, not a full translation model. Long tail multilingual queries may still miss; documented in RETRIEVAL_EVALUATION.md.
- Production still serves the previous deployment (see FINAL_RELEASE_REPORT.md); local build verification only.
- Cloudflare Pages auto-deployment depends on repository permissions and project configuration.
