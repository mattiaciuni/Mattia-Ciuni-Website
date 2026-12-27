# Engineering Excellence — Native-First Report

Date: 2026-12-27. Branch: `tominds/editorial-excellence`. No visual redesign, no framework migration, no merge to `main`, no public deploy.

## Scope and constraints

- The approved ToMinds identity, archive, generative dots, editorial kit, SEO and security controls are preserved.
- Next.js static export (`output: "export"`) and Cloudflare Pages Functions stay. A framework migration needs separate founder approval and evidence; it was not done.
- No new runtime dependency was added. No generated result is reported as a Lighthouse or field metric.

## Architecture

| Layer | Before | After |
| --- | --- | --- |
| Framework | Next.js 16.3.5, React 19, static export | Next.js 16.5.3, React 19, static export (security patch) |
| Icons | 13 `@animateicons/react` + `motion` client components | Server-rendered inline SVG in `components/ui/static-icons.tsx`; CSS hover transitions in `app/globals.css` |
| Unused providers | `LenisProvider` with `lenis` bundled but never mounted | Removed provider, package and Lenis CSS |
| Page images | Full-resolution PNG covers, illustrations and cards | 800 px WebP page images, WebP `cover-small`; original PNG/OG kept for Open Graph and fallback |
| Favicon / logo | 1572×1572 favicon (177 KB); footer logo used 30 KB `logo.svg` | 96×96 favicon (4 KB); 320×320 alpha mask `logo-mask.png` (6 KB) |
| Backend | Cloudflare Pages Functions (admin, newsletter, feedback, locale, etc.) | Unchanged; no new service or database |
| Graphics | Deterministic Canvas 2D dots engine (shared in `lib/generative-dots.ts`) | Unchanged; still native Canvas 2D, no graphics dependency added |
| Content pipeline | Build-time cards, agent files, RAG documents | Unchanged generation; image optimizer added to `gen:visuals` |

## Dependencies

### Removed or moved

| Package | Type | Reason |
| --- | --- | --- |
| `motion` | dependency | Only used by animated icon components; removed with `@animateicons/react`. Its shared chunk (45.8 KB gzip) loaded on every page. |
| `@animateicons/react` | dependency | Replaced by server SVG with identical paths and CSS hover states. |
| `lenis` | dependency | `LenisProvider` was never mounted; smooth scrolling is not used. |
| `flag-icons` | dependency | Only copied CSS/asset files under `public/` are used at runtime. |
| `@types/qrcode` | dependency | Type-only package, moved to `devDependencies`. |
| `components.json` | config | Unused shadcn-style config, no reference in the project. |

### Remaining production dependencies

| Package | Purpose | Runtime / exposure |
| --- | --- | --- |
| `next` | Static export framework and React server/client runtime | Ships the React/Next runtime; patched to 16.5.3 |
| `react`, `react-dom` | UI runtime | Client hydration for interactive components only |
| `qrcode` | Admin-only QR generation (share links) | Admin pages are built and removed by `prune-local-only.mjs`; not in public pages |
| `d3-geo`, `topojson-client`, `world-atlas` | Admin-only map visualization | Admin-only; pruned from the public export |

The admin-only packages stay for now because removing them would require rewriting admin features; the public export does not load them. All remaining runtime dependencies are used.

## Technology migrations and reasons

1. **Animated icon library → server SVG + CSS.** The icon paths were copied verbatim and animated with native CSS transitions. This removes the `motion` chunk from every page without changing the resting or hover design. No JS is needed for icon hover.
2. **PNG page images → WebP derivatives.** `scripts/optimize-images.mjs` creates `cover-800.webp`, `illustration-800.webp` and `cover-small.webp` at quality 0.75, and keeps the original PNG and OG images. Full-size WebP for big halftone covers was larger than the optimized PNG, so it was rejected.
3. **Large favicon and SVG footer mask → small PNG assets.** The favicon is 96×96 and the footer mask is a 320×320 alpha PNG; the dotted logo still draws with the existing Canvas 2D engine.
4. **Next.js 16.3.5 → 16.5.3.** Published advisories affected Next.js (including critical advisories in `next/og` ImageResponse, image optimization and `use cache` paths). Updating the framework and its ESLint config removes the production advisories. A transitive `source-map-js` advisory was fixed with `npm audit fix`.
5. **Generative dots moved to a Web Worker with OffscreenCanvas (production).** `components/GenerativeDots.tsx` now transfers the canvas to `public/generative-dots-worker.js` when `OffscreenCanvas` and `Worker` are available, so the field math and bucketed `fillRect` loop run off the main thread. The identical main-thread Canvas 2D renderer remains as a progressive-enhancement fallback for older browsers and for development (React StrictMode re-invokes effects on the same canvas in dev, which cannot be transferred twice). `scripts/check-dots-engineering.mjs` and `scripts/visual-check.mjs` pass on the production build served statically.
6. **Dead code removed.** `components/CustomDropdown.tsx` was unused (only referenced in a comment); it was deleted. No bundle or behavior change, since it was never imported.
7. **Test repair, no production behavior change.** `scripts/test-admin-actions.mjs` sent requests to `https://example.test`, but the admin panel is intentionally local-only and rejects non-loopback requests. The test now targets `http://localhost:8787`, its documented local origin, and the full admin-actions suite passes.
6. **Headers cleanup.** Removed a duplicate `Access-Control-Allow-Origin` line under `/deploy.json` in `public/_headers`.
7. **Structural accessibility check.** Added `scripts/check-a11y.mjs` / `npm run check:a11y` (checks language, title, one `h1`, image alt, link/button names, form labels, duplicate IDs and skip link on 12 pages).

## Measurements

Measured with `scripts/perf-check.mjs` on the static export (`out/`) served with gzip on localhost, headless Chromium, one run per page. Baseline and step 3 files are `engineering-baseline.json` and `engineering-step3.json` in the workspace root. Step 3 includes the Next.js 16.5.3 patch, which adds about 3 KB gzip to the shared framework runtime compared with the immediate step-2 build.

| Page | JS gzip | Image | Total | LCP | CLS | Long tasks |
| --- | --- | --- | --- | --- | --- | --- |
| Home desktop | 221 → 176 KB | 185 → 12 KB | 498 → 280 KB | 844 → 284 ms | 0 | 2 → 2 |
| Home mobile | 221 → 176 KB | 185 → 12 KB | 498 → 280 KB | 1016 → 1184 ms | 0 | 5 → 6 |
| Article desktop | 229 → 183 KB | 340 → 81 KB | 668 → 364 KB | 96 → 124 ms | 0 | 0 → 0 |
| Article mobile | 229 → 183 KB | 340 → 81 KB | 668 → 364 KB | 1676 → 1204 ms | 0 | 5 → 5 |
| Work desktop | 216 → 174 KB | 184 → 11 KB | 489 → 274 KB | 76 → 88 ms | 0 | 0 → 0 |
| Link mobile | 218 → 174 KB | 185 → 16 KB | 494 → 281 KB | 940 → 1048 ms | 0 | 4 → 3 |
| Italian home mobile | 220 → 177 KB | 185 → 12 KB | 496 → 280 KB | 1192 → 1492 ms | 0 | 5 → 4 |

- Output chunks: 28 JS files, **327,447 B gzip total** (was 329,705 B in step 2); 1 CSS file, 11,413 B gzip.
- The former `motion` chunk (45.8 KB gzip) is no longer requested by any page.
- Image payload dropped by about 93% on home pages and 76% on article pages.
- Mobile LCP is noisy in a single local run: article improves, home and Italian home regress by ~0.2–0.3 s, while total payload is ~220–290 KB smaller. These are lab numbers, not field data; no INP was measured.
- Earlier step-2 stable result was 173 KB JS gzip on home; the +3 KB in step 3 is the patched framework runtime.

## Security

- `npm audit --omit=dev --audit-level=high`: baseline **4 vulnerabilities** (1 critical, 2 high, 1 moderate) → **0 vulnerabilities**.
- `npm audit --audit-level=high` (including dev tooling): **6 high** remain in `@react-email/*`, `html-to-text`, `htmlparser2`, `domutils` and `postcss`. These packages are not part of the deployed site; fixing them requires a dev-tooling upgrade that was not done in this change.
- Existing CSP, headers, admin local-only gate, auth, rate limits and tests were not weakened.
- Structural accessibility checks pass on 12 pages (`npm run check:a11y`). This is not a full WCAG contrast or screen-reader audit.

## Verification run

All passed on the final build/dev server:

- `npm run build` (exit 0; static export, prune, cards, agent files, RAG)
- `verify.js`, `check:brand`, `test:brand`, `test:sitemap`, `audit:seo`, `test:security`
- `test:newsletter`, `test:analytics`, `test:domain`, `test:job-feeds`, `test:careers`, `test:feedback`
- `test:admin`, `test:admin-actions`, `test:admin-panel`, `test:cms`, `test:collect`, `test:macbook-gate`, `test:macbook-search`, `test:media`
- `tsc --noEmit`, `npm run lint` (exit 0, warnings only)
- `scripts/visual-check.mjs` (screenshots, no horizontal overflow, no console/page errors)
- `scripts/check-dots-engineering.mjs` (motion, reduced motion, pause/resume, no-JS, heap stability)
- `scripts/check-a11y.mjs` (12 pages pass structural checks)
- Local dev server `http://localhost:3000` serves HTTP 200 on Next.js 16.5.3.

Screenshots inspected manually: home desktop light, home mobile light, article desktop light, link desktop light. Existing baseline screenshots were captured after the icon refactor, so they were not a true pixel-diff baseline; the verified checks cover layout overflow and page errors.

## Remaining limitations and deferred work

- Lighthouse was not run (package not installed locally); no Lighthouse scores or field Core Web Vitals are claimed. INP was not measured.
- Bundled JS is dominated by the React/Next client runtime (~170+ KB gzip). Reducing it further needs a framework migration or removing hydration, which is deferred pending founder approval and a separate measured plan.
- The Web Worker dots path is enabled in production builds only; development uses the main-thread renderer because React StrictMode re-invokes the effect on the same canvas. The worker was verified on the production static export (dataset `dotsRenderer = "worker"`, no page errors), but no before/after main-thread long-task measurement was captured in this pass.
- Admin-only dependencies and `scripts/og.ps1` legacy image tooling remain.
- Content generators (`gen-cards`, `gen-agent-files`, `gen-rag`) still regenerate all output files per build; write-if-changed/incremental generation is deferred.
- Analytics vendor review (GA behind consent, Umami, Clarity always on) is a founder/privacy decision and was not changed.
- Dev-only audit advisories remain as listed above.
- The ToMinds domain remains unverified, contact email is unchanged, external profiles are unchanged, and no live social publishing was performed.
- Merge into `main`, public deploy and live publishing still need explicit founder approval.
