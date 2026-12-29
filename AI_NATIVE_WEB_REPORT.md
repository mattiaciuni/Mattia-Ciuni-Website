# Machine-Native Web Architecture — Report

State of the work on `mattiaciuni.com` after the AI View upgrade and the follow-up cleanups requested on 29 December 2026. Everything below was measured from this repository's own build and test output; nothing is projected or assumed.

## 1. Architecture

One editorial source, many representations:

- **Source of truth.** `lib/posts.ts`, `lib/notes.ts`, `lib/feedback.ts` and the exported HTML pages. No second editorial pipeline exists.
- **Build-time generation.** `scripts/gen-machine.mts` reads the canonical registries and the exported Human View, then writes from one normalized record per page: Markdown, plain text, structured JSON, JSON-LD, knowledge graph, datasets, OpenAPI and WebFinger. `scripts/gen-ai-view.mts` writes the 63 lightweight AI View pages from the same records.
- **Human View.** The existing HTML/CSS/JS Next.js export is unchanged in design. The footer carries one selector: `HUMAN / AI / RAW`.
- **AI View.** Minimal semantic HTML under `/ai/`, one inline stylesheet, no scripts, no animations, no external fonts, no tracking.
- **Raw View.** Markdown card at the same path with `.md` (for example `/notes/about-the-name.md`), plus `/llms.txt` and `/llms-full.txt`.
- **Structured View.** `/ai/data/<key>.json` and `.jsonld`, `/ai/index.json`, `/ai/metrics.json`, `/ai/benchmarks.json`.
- **Protocol Layer.** Existing MCP skill and discovery files, `.well-known/api-catalog`, `.well-known/ai-catalog.json`, `.well-known/oauth-protected-resource`, `.well-known/openapi.json`, `.well-known/knowledge-graph.jsonld`, `.well-known/webfinger`, `.well-known/dataset.json`. No fabricated protocol endpoints.

### Delivery and caching

`functions/_middleware.ts` is the single negotiation point on Cloudflare Pages:

- Parses `Accept` with quality values, wildcards and specificity; supports `text/html`, `text/markdown`, `text/plain`, `application/json`, `application/ld+json`.
- HTML is the default for ordinary browser requests.
- Returns `406 Not Acceptable` when nothing matches.
- Sends `Vary: Accept`, representation-specific `ETag`, `Last-Modified` where available, `304` on conditional requests, correct `HEAD` responses, and per-representation cache keys. Cache poisoning between representations is covered by the test suite.
- WebFinger is served at `/.well-known/webfinger`; HTML responses receive `Link` headers advertising the alternate representations.
- Private paths (`/admin/*`, bare `/nda`) never negotiate a markdown card.

## 2. Implemented endpoints

| Representation | Pattern | Content-Type |
| --- | --- | --- |
| Human View | every canonical page | `text/html; charset=utf-8` |
| AI View | `/ai/`, `/ai/about/`, `/ai/articles/`, `/ai/articles/<slug>/`, `/ai/notes/`, `/ai/notes/<slug>/`, `/ai/feedback/`, `/ai/work/`, `/ai/research/` (63 pages) | `text/html; charset=utf-8` |
| Markdown | `/index.md`, `/about.md`, `<path>.md`, `/thoughts/<slug>.md`, `/notes/<slug>.md`, `/projects.md`, `/research.md`, `/blog/index.md`, `/blog/<slug>.md` | `text/markdown; charset=utf-8` |
| Site summaries | `/llms.txt`, `/llms-full.txt` | `text/plain; charset=utf-8` |
| Plain text | `/ai/plain/<key>.txt` | `text/plain; charset=utf-8` |
| JSON | `/ai/data/<key>.json`, `/ai/index.json`, `/ai/metrics.json`, `/ai/benchmarks.json` | `application/json; charset=utf-8` |
| JSON-LD | `/ai/data/<key>.jsonld` | `application/ld+json; charset=utf-8` |
| Discovery | `/robots.txt`, `/sitemap.xml`, `/sitemap-notes.xml`, `/sitemap-thoughts.xml`, `/sitemap-feedback.xml`, `/news-sitemap.xml`, `/feed.xml`, `/.well-known/*` | varies |

Content negotiation works on any canonical page URL, so the same canonical URL can return HTML, Markdown, plain text, JSON, or JSON-LD without a separate URL scheme.

## 3. Changes in this pass

- **Footer cleanup.** Removed the second selector (`ForAICard`, "For AI: index.md · RAW Markdown · AI View") and the `·` separator around the language/theme controls. The `HUMAN / AI / RAW` switch is the only selector. Tooltip is anchored right so it stays inside 320–390 px viewports.
- **Press page removed.** Deleted `content/cms/page/press.json`, `public/en/p/press.md` and the regenerated CMS seed entry; the CMS route handles an empty page list with a pruned placeholder instead of failing the static export.
- **Legal pages updated.** Terms, Cookies, Accessibility, AI Transparency and Privacy Policy now describe the machine-readable representations, the `Accept` negotiation and the `mattiaciuni:representation` local-storage key. Legal pages carry a 29 December 2026 update date.
- **`/notes/` output fixed.** The AI View notes index now carries the canonical description (previously it said "Shorter dated notes", which contradicted the page). Markdown cards now write root-absolute internal links (`https://mattiaciuni.com/notes/...`), so the notes card resolves correctly when read outside its original URL.
- **Discovery correctness.** Added the second representative query to three ARD entries and fixed the knowledge-graph identifier shape. `scripts/verify.js` and `scripts/check-ai-view.mjs` were updated to the new intentional formats (single inline stylesheet in AI View, absolute card links, the switch instead of the retired For AI link, and the deleted Press page).
- **Build pipeline order.** `postbuild` runs prune → deploy stamp → redirects → cards → machine representations → AI discovery files → RAG → embeddings → AI View → tooltip injection → benchmarks.

## 4. Before/after benchmarks

Source: `out/ai/benchmarks.json` (7 representative pages in 6 forms, generated 2026-12-29). Token counts are deterministic estimates from three estimator families, not provider tokenizer counts.

| Form | Mean bytes | Mean gzip | Tokens (chars/4) | Tokens (words × 1.33) | Tokens (subword heuristic) | Completeness | Extraction | Citation | Mean local TTFB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original HTML | 66,165 | 12,869 | 16,529 | 4,422 | 32,545 | 0.58 | 0.56 | 0 | 1.18 ms |
| Extracted main HTML | 15,882 | 3,272 | 3,968 | 1,692 | 6,506 | 0.52 | 0.33 | 0 | 0.58 ms |
| Minimal AI HTML | 7,796 | 2,819 | 1,939 | 851 | 2,935 | 0.75 | 0.70 | 0 | 0.54 ms |
| Markdown | 7,144 | 2,567 | 1,786 | 1,200 | 2,142 | 0.80 | 1.00 | 1.00 | 0.40 ms |
| Plain text | 7,154 | 2,556 | 1,773 | 1,217 | 2,096 | 0.76 | 1.00 | 1.00 | 0.56 ms |
| Structured JSON | 9,274 | 2,798 | 2,310 | 1,503 | 2,837 | 0.81 | 1.00 | 1.00 | 0.54 ms |

Mean reduction versus original raw HTML: Markdown 90.9%, plain text 90.9%, structured JSON 87.5%, minimal AI HTML 88.7%. Aggregate build-time metrics: 1,365,909 raw HTML tokens → 191,655 AI View tokens (86% less).

Honest reading of the numbers: the 90% target is met by Markdown and plain text on average, and reached per page in the benchmark set only where the original page is large enough; the minimum-completeness figure across machine forms is 0.40 on one page (the feedback page carries a long exchange whose anchors are distributed differently across forms). Citation accuracy is 1.00 on the only benchmarked page that has sources. Latency is loopback HTTP, not a production Cloudflare TTFB claim.

## 5. Test evidence

Run on the final clean build:

- `npx tsx scripts/test-machine.mts`: 31/31 passed — `Vary: Accept`, all five media types, q-value and wildcard negotiation, 406, distinct ETags, 304, HEAD with `Content-Length` and no body, no representation leakage across sequential requests, private paths 404, WebFinger known/unknown, AI View no scripts/one stylesheet, brand = Anyone, Markdown title/canonical, structured index.
- `node scripts/check-ai-view.mjs`: 1,363 passed, 0 failed — raw HTTP checks and Playwright browser runs (desktop, 390 px, 320 px) covering JavaScript-disabled rendering, the footer switch, tooltip metrics equality with `metrics.json`, tooltip containment, hover/focus behavior, and AI View layout.
- `node scripts/verify.js`: 0 failures. Includes brand guard (no retired brand name in public output), card structure, representation selection, admin isolation, ARD catalog, sitemap/robots, security headers and existing site features.
- `npm run build` and the full `postbuild` chain completed with 483 Markdown cards, 468 machine records, 63 AI View pages, 106 RAG pages and 106 embeddings.
- `/notes/` was rendered from the fresh export in headless Chromium: HTTP 200, title and 9 note links present, view switch present. The same URL responds 200 as HTML, Markdown (`Accept: text/markdown`), with its AI View at `/ai/notes/` and its structured forms in `/ai/data/notes.*`.

Note: Search Console and IndexNow submissions were skipped because no service-account/key is configured in this environment; that is reported by the script, not a failure.

## 6. Security verification

- Private routes (`/admin/*`, bare `/nda`) are refused by the Function before assets are read; private Markdown cards return 404; the admin route is pruned from the production export.
- Machine representations send `X-Content-Type-Options: nosniff`, a strict CSP for non-HTML representations and `X-Robots-Tag: noindex, follow`.
- No secrets, unpublished content or internal metadata are exposed in generated files; generation reads the public registries only.
- `scripts/security-audit.mjs` passes in the build gate.

## 7. SEO and AI integrity

- Every representation serves the same substantive text; nothing is cloaked or hidden. Canonical HTML URLs stay unchanged in every alternate.
- HTML responses add `Vary: Accept`; alternate representations are `noindex, follow` so they do not compete with the canonical page.
- Existing redirects, retired-host 301s, sitemaps, feeds and `robots.txt` are preserved and regenerated.
- Crawlability without JavaScript is verified in the browser suite.
- Those known limitations matter: `Search Console` indexing requests were not sent from this environment, and the deployed Cloudflare cache keys for the new representations should be confirmed after the next deploy (the repo-level route and headers are in place).

## 8. Known limitations

- Token figures are estimator-based, not provider tokenizer counts.
- Latency numbers come from a local loopback server and do not substitute for production TTFB.
- `generateStaticParams` on the CMS page route uses a placeholder when the admin has no pages; the placeholder is pruned from the export but means creating the first CMS page still requires a rebuild (as usual for this static export).
- ARD catalog entries describe public Markdown/JSON/Skill resources; the site does not host an MCP server, an A2A agent or a live API, and the catalog says so.
- The selector persists choices in local storage rather than a cookie; machine access does not rely on it.

## 9. Remaining opportunities

- Wire the deployed `Accept` negotiation into a Cloudflare cache rule (or rely on the emitted `Vary`/ETag keys) and measure real edge TTFB per representation.
- Add a second citation-bearing benchmark page so citation accuracy is averaged over more than one document.
- Add `/blog/{slug}.md` aliases for notes and feedback if the blog URL scheme is confirmed as a public alias.
- Verify the production deploy from a fresh environment with Search Console credentials configured.
