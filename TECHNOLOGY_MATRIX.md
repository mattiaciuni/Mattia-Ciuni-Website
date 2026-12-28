# Technology Decision Matrix — mattiaciuni.com

Date: 2026-12-28 · Branch: `optimization/zero-ai-slop` · Scope: the full site plus repository scripts/build. Living Mind V8/V8.1 is owned by Freepi and is evaluated read-only.

## 1. Method and constraints

- Repository-wide state reviewed from the engineering audit (`docs/audits/ENGINEERING_EXCELLENCE_ZERO_CODE_SLOP.md`): `tsc --noEmit` exit 0, `next build --webpack` exit 0, static export 369 HTML pages, Chromium functional suite 31/31, existing test scripts passing, `verify.js` 136 PASS / 14 pre-existing FAIL.
- Scoring criteria: performance, memory, bundle size, battery impact, compatibility, security, maintainability, infrastructure cost, migration risk. "Measured" means an actual result recorded in this mandate; qualitative ratings are engineering judgement where no comparative benchmark was run.
- No comparative benchmark harness was run for alternative frameworks in this round (an Astro rewrite, Web Components rewrite, Rust/WASM module or WebGPU port would each be a major change touching protected files or requiring founder approval; synthetic numbers are not invented). Existing measurements and repository facts are used as evidence, and items that need benchmarking are marked **Approval required**.
- Design, branding, UX, functionality and SEO are preserved. No dependency, lockfile, runtime config, root layout, global CSS or Living Mind file was modified.
- Cost baseline: static export on Cloudflare Pages + existing Pages Functions (KV/Supabase if configured by Freepi). No new infrastructure is proposed.

## 2. Technology choices (site-wide)

| Decision | Selected | Alternatives evaluated | Evidence / why selected | Cost (per month) | Verdict |
|---|---|---|---|---|---|
| Site framework | **Optimized Next.js static export** (`output: export`, webpack build, `app/` routes, metadata API) | Astro (islands, content collections), SvelteKit, plain Vite | 41 `page.tsx` routes (369 exported HTML pages including locales, posts, notes, feedback, careers, `p/[slug]`), localized metadata/hreflang/JSON-LD, GitHub/Cloudflare Pages pipeline, admin and functions coupling. Astro would fit mostly-static content but requires rewriting routing, metadata, `generateStaticParams`, all client components, Living Mind integration and admin pairing; zero measured user-facing gain established; high SEO regression risk. Migrating is a major framework change → **founder approval required**, not recommended now | No change (free/static Pages tier + existing Functions) | Keep Next.js; revisit only with measured Core Web Vitals problem and founder approval |
| Styling | **Tailwind design tokens + small local CSS** (CSS custom properties, `varColor`, component classes) | Native CSS modules only, CSS-in-JS, shadcn/ui, Bootstrap | Tailwind config already supplies the design system (`gray-*`, `preview-bg`, `admin-*`); 46-file diff preserves visual appearance; Tailwind emits static CSS with no runtime cost. Site already uses native CSS features (dvh, `backdrop:`, `env(safe-area-inset-*)`, CSS variables). Moving off Tailwind would rewrite every class with no performance gain | $0 | Keep Tailwind + native CSS for one-off layout/media |
| Component model | **React Server Components where static; small React client islands only where interaction exists** | Web Components (native custom elements), vanilla JS, HTMX | Editorial pages are static HTML with few client components (forms, dialogs, search, media, TOC). Native `<dialog>`, `<output>`, `<select>`, `<video>`/`<audio>` now do the interaction work; React only binds state. `MilanClock`/`<tominds-clock>` already uses a lightweight custom element. Rewriting small islands into Web Components adds SSR/hydration/SEO integration work with no measured gain; Living Mind is client React owned by Freepi | $0 | Keep React islands; no framework-wide Web Component rewrite. Use Web Components only for isolated leaf widgets if ever needed |
| Language / compute | **TypeScript everywhere**; WebGPU/WebLLM + Web Workers only where Living Mind already requires local inference | Rust→WASM (SIMD), WebGPU ports of site widgets, WebAssembly for parsing/search | Authorized components are DOM/UI, forms, static generation and thin API handlers. No measured compute hotspot exists outside protected Living Mind, which already uses local neural TTS/STT, WebGPU logo/rendering and Workers under Freepi. Adding Rust/WASM/WebGPU would add a toolchain, bundle bytes and maintenance cost without a benchmarked bottleneck | $0 additional | Keep TypeScript. Rust/WASM/WebGPU only with a measured hotspot and founder approval; Living Mind decisions stay with Freepi |
| Native APIs vs libraries | **Native browser APIs first** (`dialog`, `output`, `select`, `video`/`audio`, `canvas`, `Fullscreen`, `localStorage`/`sessionStorage`, `fetch`, `requestAnimationFrame`, `ResizeObserver`/media queries) + existing small libraries where needed (Next/React, React Email, react-email/tailwind, analytics SDKs, jobs/CMS helpers) | Reusable custom widgets for selects/dialogs/status, heavy UI kits, extra animation/scroll libraries | Completed in this mandate: native dialogs for feedback and careers search, native outputs for all status messages, native select in admin, native media controls overlay, native dialog backdrop listeners, no framework migration. Existing libraries remain for capabilities that are not trivial native (`@react-email/components` templates, Next metadata/router, existing analytics snippets). No new package added | $0 | Keep; no unnecessary dependencies added |
| Rendering / execution | **Static generation (SSG) for every content page; Cloudflare Pages Functions only for dynamic endpoints** | Full SSR, edge rendering of content pages, SPA/client-only rendering | 369 pages export as static HTML; metadata, JSON-LD, hreflang, sitemaps and `.md` cards are baked at build. Dynamic flows already live in `functions/api/*` (feedback, subscribe, careers apply/jobs/admin/media, analytics collect, NDA, macbook, chat/time). SSG maximizes CDN cacheability and removes per-request compute | Static hosting + existing Functions (no new infra) | Keep static-first; no SSR move |
| Data storage | **Browser-local storage for preferences/privacy controls; existing remote stores only for shared state** (Cloudflare KV / Supabase / R2 via existing Functions, GitHub CMS in admin) | Remote DB for every widget, IndexedDB for simple preferences, new database service | Preferences, consent, privacy cleanup and language choices are local-only (`localStorage`/`sessionStorage`), which is cheaper, private and works offline. Shared state (feedback/careers admin, analytics, media) already uses Functions + KV/Supabase + R2; Living Mind uses local IndexedDB/model caches under Freepi. A new remote DB adds cost and privacy surface with no need | $0 new | Keep local-first client storage + existing remote services |
| Media delivery | **Native `<video>`/`<audio>` + existing static assets/R2**; no third-party player | Video.js/Plyr, embeds only | Custom controls use native elements; verified modal/play overlay/controls markup with a temporary harness (deleted afterward). No captions exist yet; real captions/transcripts need founder/editor assets (see §3) | $0 new | Keep native; add captions when real assets exist |
| Testing/tooling | **Existing scripts + pinned `aislop@0.25.1`, `tsc`, `next build`, Playwright/Chromium checks** | Additional overlapping SAST/DAST scanners, paid CI | Existing tests cover admin, feedback, careers, media, analytics, security, newsletter, verify, zero-slop and a11y. No CodeQL/paid CI/global hooks added (instructions forbid). `npm audit` run separately | $0 new | Reuse existing tooling; proposed lightweight CI job documented in audit §11 |

## 3. Component-by-component matrix (all 58 files in `components/`)

Legend: Tech = chosen implementation; Migration = change status in this mandate or required approval. "Keep" means already appropriate, no rewrite proposed.

| Component | Role | Technology selected | Alternatives rejected | Key evidence | Migration |
|---|---|---|---|---|---|
| `FeedbackForm.tsx` | Feedback modal form | React client island + native `<dialog>` (`showModal`, `onClose`, native backdrop listener), `<output>` status | Custom div modal, manual focus trap, ARIA status | 31/31 browser checks; `:modal`, focus return, Escape/backdrop/close verified; native trap replaces manual Tab code | Implemented (native dialog + output) |
| `CareersRoleSearch.tsx` | Role search palette | React + native `<dialog>`, link list (`aria-current`), `Ctrl/Cmd+K`, native backdrop/`onClose` | ARIA listbox/option emulation, JSX click handlers | Browser checks (open, filter, close, focus return, Ctrl+K, backdrop); threshold-gated UI (`shouldShowRoleSearch`) verified with temporary test override then reverted | Implemented (native dialog + links) |
| `CareersApplicationForm.tsx` | Multi-step application form | React form + native file input/forms + `<output>` status | Custom wizard framework | Offline contracts pass (`test-careers`); URL `?step=` read after mount for hydration safety; unreachable branches removed | Implemented cleanup |
| `CareersApplicationModal.tsx` | URL-routed application overlay | React overlay with `role="dialog"` + scroll lock | Native `<dialog>` | Route-driven apply page (`/careers/[slug]/apply`); migration to native dialog needs history/focus design | Approval/backlog (native dialog proposed in audit §10) |
| `NewsletterSection.tsx` | Newsletter signup | React form + native `<output>` status | Custom live-region spans | All 6 status blocks migrated; `test:newsletter` passes; browser home check no errors | Implemented (native output) |
| `DeferredNewsletter.tsx` | Dynamic loader for newsletter | Next `dynamic()` lazy client wrapper | Eager bundle | Defers below-fold form JS; no change needed | Keep |
| `NdaGate.tsx` | NDA token gate | React client form + allowlisted payment redirect | New auth service | Payment redirect compared to exact allowlisted URL; offline/API checks unaffected | Keep (hardcoded URL is intentional allowlist) |
| `PrivacyRightsCenter.tsx` | Local privacy data controls | React + native `localStorage`/`sessionStorage`/Cache API + `<output>`/`role="alert"` | Remote account backend | Storage exists only client-side; reads after mount; clear failure shown to user; empty catch documented | Implemented cleanup |
| `MediaPlayers.tsx` | Audio/video player | Native `<audio>`/`<video>`, `<button>` controls, native `AudioContext` | Custom fake-button `<video>`, third-party player, `webkitAudioContext` | Temporary harness Playwright check: labelled native elements, no fake role/tabindex, overlay hidden from AT, single named Play control; component renders only when media data exists | Implemented |
| `TableOfContents.tsx` | Article TOC rail | React state + `<nav>` hover/focus expansion | External TOC library | Browser check: `nav[aria-label="On this page"]` with 3 links renders on post; links remain keyboard accessible | Implemented cleanup |
| `WorldMap.tsx` | Dotted world map | React + `d3-geo`/`topojson-client`'s `feature` with derived TS types | Declaring undeclared type imports | Removed `topojson-specification`/`geojson` imports and double casts; `tsc` passes; direct `@types/*` recommendation recorded | Implemented source fix |
| `GoogleAnalytics.tsx` | GA4 loader | React effect + native script injection; consent-gated | Paid analytics wrapper | One safe cast (verified by tsc); function length style only | Implemented cleanup |
| `AmbientToggle.tsx` | Ambient motion preference | React + native localStorage/CSS | Animation library | Cleanup function returns `undefined` explicitly | Implemented cleanup |
| `ConfirmedMessage.tsx` | Confirmation state | React static component + native `<output>` (in form) | Status role | Empty cleanup simplified | Implemented cleanup |
| `AdminDeployStatus.tsx` | Deploy stamp readout | React + native `<output>` | `role="status"` | Status semantics migrated; admin tests pass | Implemented |
| `AdminWorkspace.tsx` | Admin shell/tabs | React client | Separate admin framework | Shared `editorProps` extracted; error banner rendered; `test:admin-actions` passes | Implemented cleanup |
| `AdminContentEditor.tsx` | CMS editor | React + existing markdown/editor stack | Replacing editor | Removed unused type import; no behavior change | Implemented cleanup |
| `AdminSections.tsx` | Admin settings/careers sections | React | New state library | Removed unused props/type members; caller updated | Implemented cleanup |
| `AdminSeoView.tsx` | SEO admin view | React | — | Removed unused props; caller updated | Implemented cleanup |
| `AdminMediaLibrary.tsx` | Media admin | React + existing R2/media API | New media stack | Linear handler; style heuristic only; API tests pass | Keep |
| `admin/ui.tsx` | Admin UI kit | React + native `<select>`, `<button>`, inputs | Custom combobox select widget | Native select replaces custom widget; unused hook/icon imports removed; admin tests/build pass | Implemented (native select) |
| `admin/icons.tsx` | Admin icons | Inline SVG components | Icon library | Static SVG, no runtime cost | Keep |
| `icons.tsx` | Public icons | Inline SVG via shared `Glyph` | Icon dependency | Duplicate SVG wrappers merged; tsc/build pass | Implemented |
| `ui/static-icons.tsx` | Static brand/social icons | Inline SVG via single `IconSvg` (`solid` for fill) | Two duplicate components | Browser check: Twitter 512 viewBox filled, GitHub 24 viewBox stroked; `link`/`copy` etc. unchanged | Implemented |
| `BrainEntity.tsx` | Living Mind brain renderer | Protected (WebGL/WebGPU runtime owned by Freepi) | — | Read-only audit; 1 length warning, protected | Protected (B) |
| `GenerativeDots.tsx` | Shared generative dots | Protected canvas rendering | — | Read-only audit; 4 warnings protected | Protected (B) |
| `TopicDotArt.tsx` | Dotted topic art | Protected generative art | — | Not modified | Protected (B) |
| `MindBubbles.tsx` | Floating message bubbles | Protected React | — | 1 protected warning | Protected (B) |
| `MindComposer.tsx` | Voice/text composer | Protected React + audio APIs | — | Not modified | Protected (B) |
| `MindCursor.tsx` | Cursor highlight | Protected React/pointer code | — | 1 protected warning | Protected (B) |
| `SiteRagChat.tsx` | Living Mind chat | Protected React client + local RAG/LLM | — | 8 protected warnings; local-first AI architecture unchanged | Protected (B) |
| `DeferredSiteRagChat.tsx` | Chat lazy loader | Protected Next `dynamic` wrapper | — | Not modified; mounted by root layout | Protected (B) |
| `DottedLogo.tsx` | Canvas dotted logo | React + native `<canvas>` 2D | SVG library/WebGL | Tiny static theme-aware canvas; no runtime dependency; deep-nesting style warning justified | Keep |
| `ArchivePage.tsx` | Archive page shell | Server component static HTML | — | Static generation; no client JS added | Keep |
| `CoverImage.tsx` | Article cover | Next `<Image>` / optimized static assets | Runtime image service | Existing static image pipeline | Keep |
| `RichText.tsx` | Article rich text | React server rendering of CMS blocks | Markdown runtime | Static output, no client cost | Keep |
| `RelatedList.tsx` | Related content list | Server component + Next `<Link>` | — | Static links | Keep |
| `NowSection.tsx` | Home now section | Server component | — | Static | Keep |
| `ToMindsPage.tsx` | ToMinds page content | Server component | — | Static | Keep |
| `MilanClock.tsx` | Local clock widget | Lightweight custom element + client script | React state ticking | Existing `<tominds-clock>` already native Web Component; avoids app-wide re-render | Keep |
| `HistoryBackButton.tsx` | Back button | React + `history.back()` with fallback link | History library | Uses native History API | Keep |
| `CopyEmail.tsx` | Copy email action | React + native Clipboard API | Clipboard library | Native API + fallback | Keep |
| `CopyPageLink.tsx` | Copy page link | React + native Clipboard/`location` | — | Native API | Keep |
| `CopyPostLink.tsx` | Copy post link | React + native Clipboard | — | Native API | Keep |
| `SectionCopyLink.tsx` | Copy section anchor | React + native Clipboard/`location.hash` | — | Native API | Keep |
| `GhassenLinks.tsx` | External link cards | Server component | — | Static | Keep |
| `LocalizedSection.tsx` | Locale section wrapper | Server component | — | Static | Keep |
| `NotesCarousel.tsx` | Notes carousel | React + CSS scroll snap | Carousel library | Native CSS scroll; no new JS dependency | Keep |
| `LanguageSuggestion.tsx` | Locale suggestion | React + native `navigator.language`/localStorage | Server geo detection | Client-side only, privacy-preserving | Keep |
| `LanguageSwitcher.tsx` | Locale menu | React + native popover (`popoverTarget`) | Custom dropdown JS | Native Popover API already in use | Keep |
| `ThemeToggle.tsx` | Theme switch | React + CSS class/localStorage/static inline bootstrap | Theme provider library | Root theme script protected; no flash | Keep |
| `DiscoveryAnnotation.tsx` | Agent discovery links | Server/static metadata links | — | Static HTML | Keep |
| `ForAICard.tsx` | Agent-friendly card | Server component | — | Static | Keep |
| `LegalPage.tsx` | Legal content shell | Server component | — | Static | Keep |
| `SiteFooter.tsx` | Footer navigation | Server component + Next `<Link>` + static asset `<a>` | — | Static text links to `.txt`/`.md` assets are not Next routes (false positive C) | Keep |
| `DeferredAnalytics.tsx` | Analytics lazy loader | Next dynamic wrapper | — | Loads analytics only after idle/consent as designed | Keep |
| `UmamiAnalytics.tsx` | Cookieless analytics script | React effect + native script tag | Analytics SDK | Existing privacy-first setup; CSP rules in shared `_headers` (protected) | Keep |
| `ClarityAnalytics.tsx` | Session analytics script | React effect + native script tag | Analytics SDK | Consent-gated existing setup | Keep |

## 4. Routes, functions and infrastructure matrix

| Area | Files | Selected technology | Alternative rejected | Evidence |
|---|---|---|---|---|
| Editorial routes (English + localized) | `app/thoughts`, `app/notes`, `app/feedback`, `app/careers`, `app/videos`, `app/voice-notes`, `app/work`, `app/about`, `app/privacy`, `app/terms`, `app/cookies`, `app/legal`, `app/newsletter`, `app/link`, `app/nda`, `app/accessibility`, `app/ai-transparency`, `app/[locale]/*`, CMS `app/[locale]/p/[slug]` | Next.js SSG (`generateStaticParams`/`generateMetadata`, `output: export`) | Astro, SSR on edge | 369 exported pages; static HTML weight check passes; SEO metadata/JSON-LD/sitemap generated at build |
| Admin dashboard | `app/admin/feedback/page.tsx`, `components/Admin*`, `functions/api/admin/*` | Static client admin + Pages Functions (local-only/pruned on deploy) | Separate admin SPA/backend | `test:admin` and `test:admin-actions` pass; admin absent from public export and indexes |
| Dynamic APIs | `functions/api/feedback.ts`, `subscribe.ts`, `collect.ts`, `nda.ts`, `careers/*`, `admin/*`, `macbook/*`, `functions/media/[[path]].ts`, `functions/_middleware.ts` | Cloudflare Pages Functions (TypeScript) + existing KV/Supabase/R2/Resend/Brevo | New Node server, external BFF, edge SSR | Security audit 641 files pass; feedback/admin/careers/media/analytics tests pass; shared 404 helper extracted |
| Discovery/agent files | `public/llms.txt`, `auth.md`, `.well-known/*`, `.md` cards, `sitemap*.xml`, `_headers`, `_routes.json`, `webmcp.js` | Static files generated at build + shared Pages headers/routing | Dynamic edge generation | Static and cacheable at CDN; stale copy in `webmcp.js` updated; `_headers`/`_routes.json` drift documented as protected integration work |
| Service worker / offline / voice | `public/sw.js`, `public/audio-worklet-processor.js`, `public/vad-worklet.js`, `lib/local-*`, `lib/mind-*`, `scripts/mind-bench/*` | Protected Living Mind browser APIs (Service Worker, AudioWorklet, local WebGPU/LLM/STT/TTS) | Moving Living Mind to cloud inference | Owned by Freepi; read-only audit; one critical trailing `EOF` defect reported for integration |
| Build/scripts/tests | `scripts/*`, `emails/*`, `lib/sitemap.ts` | Node/tsx scripts, React Email generator, Playwright/Chromium scripts, pinned aislop | New CI stack/recurring paid checks | Existing tests pass; email regression test added; no new recurring costs |

## 5. Measured results and evidence status

| Metric | Result | Status |
|---|---|---|
| TypeScript strict check | `tsc --noEmit` exit 0 | Measured |
| Production static build | `next build --webpack` exit 0, 369 HTML pages exported | Measured |
| Homepage HTML + CSS weight | `< 135KB raw` (verify.js PASS) | Measured |
| Browser functional suite (desktop 1280×900 + mobile 390×844) | 31/31 checks pass; no console/page errors; no horizontal overflow | Measured |
| Existing app tests | admin, feedback, careers, media, analytics, security, admin-actions, newsletter, heading sizes, a11y (12 pages), zero-AI-slop, email regression: all pass | Measured |
| Aislop score | 73 → 80; errors 12 → 10 (8 protected + 1 false positive + 1 justified); warnings 198 → 104 | Measured |
| Bundle size, memory, battery, LCP/INP/CLS, Astro/Web Components/WASM prototypes | Not measured in this round; no unverified speedup claims | To benchmark only if founder requests a migration study |
| Infrastructure cost | No new services; static Pages + existing Functions remain | Assessed (no billing change) |

## 6. Technology decisions that need founder approval

1. **Astro migration** — not recommended without a measured Core Web Vitals/JS-cost problem; high rewrite and SEO risk; prototype/benchmark only on request.
2. **Rust/WASM/WebGPU outside Living Mind** — no measured compute hotspot in authorized components; Living Mind runtime stays with Freepi.
3. **Web Components redesign of React islands** — no measured bundle or runtime gain; keep native-HTML-first islands and custom elements for isolated widgets.
4. **Dependency upgrades** (`postcss`, `@react-email/*`, `@xenova/transformers` chain, replace `xlsx`) and adding `@types/geojson`, `@types/topojson-specification`, `jszip` — requires shared manifest/lockfile change approval.
5. **Captions/transcripts** for audio/video — requires real founder/editor content; must not fabricate `<track>` files.
6. **Protected/shared fixes** listed in `docs/audits/ENGINEERING_EXCELLENCE_ZERO_CODE_SLOP.md` §10 (service worker `EOF`, root layout comments, worklet globals, `_headers`/`_routes.json` drift, localized alternates).

## 7. Verdict

Keep optimized Next.js static export, Tailwind tokens + native CSS, React only for small interactive islands, TypeScript everywhere, native browser APIs first, static generation + existing Pages Functions, and browser-local storage for client preferences. The verified improvements adopted in this mandate (native `<dialog>`, `<output>`, `<select>`, native media semantics, shared `IconSvg`, safe email URL handling, `notFoundResponse` helper, `varColor` fix and dead-code removal) follow the matrix; no rewrite or new infrastructure is justified by current evidence.
