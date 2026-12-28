# Engineering Excellence — Repository-wide Zero Code Slop

Isolated audit on branch `optimization/zero-ai-slop` (worktree `zero-ai-slop-worktree`), based on `3e85761` + the editorial commits `729685d`, `b761786`, `9c07fef`, `d197ce6`, `52e902c`. Freepi's checkout (`repo/`), port `3000`, `tominds/editorial-excellence`, protected Living Mind files, root layout, global styles, manifests, lockfiles and shared runtime configuration were not modified.

Scanner: pinned `aislop@0.25.1` (`npx --yes aislop@0.25.1 scan . --json`). Tarball reviewed before use: no install hooks, `scan` writes no history. External baseline at `4a10e7c`: 75/100, 6 errors, 141 warnings, 181 findings.

## 1. Before / after

| State | Score | Errors | Warnings | Info | Files | Total scored |
|---|---:|---:|---:|---:|---:|---:|
| Fresh scan on isolated branch (before fixes) | 73 (`Needs Work`) | 12 | 198 | 37 | 285 | 247 |
| After fixes (final scan) | 80 (`Healthy`) | 10 | 104 | 37 | 286 | 151 |

Resolved: **2 errors and 94 warnings** (96 findings). Every remaining diagnostic is classified below. Of the 10 remaining errors, 8 are in protected/shared files (category B), 1 is a test fixture false positive (C), 1 is a hardened justified exception (D). Of the 104 remaining warnings: 44 B, 7 C, 50 D, 3 E (real captions required). No actionable category A finding remains in authorized scope.

### Rule delta (before → after)

| Rule | Before (E/W/I) | After (E/W/I) |
|---|---|---|
| `ai-slop/console-leftover` | 0/2/0 | 0/0/0 |
| `ai-slop/constant-condition` | 0/3/0 | 0/0/0 |
| `ai-slop/double-type-assertion` | 0/15/0 | 0/9/0 |
| `ai-slop/duplicate-import` | 0/2/0 | 0/0/0 |
| `ai-slop/duplicate-type-declaration` | 0/1/0 | 0/1/0 |
| `ai-slop/empty-function` | 0/0/2 | 0/0/0 |
| `ai-slop/hallucinated-import` | 3/0/0 | 1/0/0 |
| `ai-slop/hardcoded-url` | 0/3/0 | 0/3/0 |
| `ai-slop/hidden-fallback` | 0/6/0 | 0/3/0 |
| `ai-slop/narrative-comment` | 0/5/0 | 0/4/0 |
| `ai-slop/silent-recovery` | 0/2/0 | 0/0/0 |
| `ai-slop/swallowed-exception` | 1/0/0 | 1/0/0 |
| `ai-slop/thin-wrapper` | 0/1/0 | 0/0/0 |
| `ai-slop/ts-directive` | 0/0/33 | 0/0/33 |
| `ai-slop/unsafe-type-assertion` | 0/3/0 | 0/3/0 |
| `ai-slop/unused-import` | 0/4/0 | 0/1/0 |
| `code-quality/duplicate-block` | 0/33/0 | 0/28/0 |
| `complexity/deep-nesting` | 0/1/0 | 0/1/0 |
| `complexity/file-too-large` | 0/12/0 | 0/12/0 |
| `complexity/function-too-long` | 0/16/0 | 0/15/0 |
| `eslint/no-constant-condition` | 0/3/0 | 0/0/0 |
| `eslint/no-empty` | 0/5/0 | 0/2/0 |
| `eslint/no-undef` | 5/0/0 | 5/0/0 |
| `eslint/no-unreachable` | 0/4/0 | 0/0/0 |
| `eslint/no-unused-expressions` | 0/1/0 | 0/1/0 |
| `eslint/no-unused-private-class-members` | 0/1/0 | 0/1/0 |
| `eslint/no-unused-vars` | 0/20/0 | 0/4/0 |
| `eslint/no-useless-escape` | 0/7/0 | 0/0/0 |
| `import/no-duplicates` | 0/2/0 | 0/0/0 |
| `jsx-a11y/click-events-have-key-events` | 0/3/0 | 0/0/0 |
| `jsx-a11y/media-has-caption` | 0/3/0 | 0/3/0 |
| `jsx-a11y/no-autofocus` | 0/1/0 | 0/0/0 |
| `jsx-a11y/no-noninteractive-element-interactions` | 0/5/0 | 0/1/0 |
| `jsx-a11y/no-static-element-interactions` | 0/1/0 | 0/0/0 |
| `jsx-a11y/prefer-tag-over-role` | 0/17/0 | 0/1/0 |
| `knip/skipped` | 0/0/1 | 0/0/1 |
| `next/no-html-link-for-pages` | 0/4/0 | 0/4/0 |
| `react-hooks/exhaustive-deps` | 0/2/0 | 0/2/0 |
| `react/set-state-in-effect` | 0/2/0 | 0/2/0 |
| `security/dangerously-set-innerhtml` | 2/0/0 | 2/0/0 |
| `security/dependency-audit-skipped` | 0/0/1 | 0/0/1 |
| `security/hardcoded-secret` | 1/0/0 | 1/0/0 |
| `unicorn/no-new-array` | 0/2/0 | 0/2/0 |
| `unicorn/no-useless-fallback-in-spread` | 0/3/0 | 0/0/0 |
| `unicorn/no-useless-spread` | 0/1/0 | 0/1/0 |
| `unicorn/prefer-string-starts-ends-with` | 0/2/0 | 0/0/0 |

## 2. Security first

### `emails/FeedbackReceivedEmail.tsx` — confirmed XSS sink, fixed
- Finding: `security/dangerously-set-innerhtml` at line 162 (still reported).
- Trace: the raw HTML only wraps the Outlook VML button fallback (`<!--[if mso]>...<![endif]-->`), but `feedbackUrl` and `name` were interpolated unescaped. A hostile `feedbackUrl` (`javascript:` or attacker host) or a `name` containing markup reached the email HTML.
- Fix: `safeFeedbackUrl()` accepts only `https:` URLs whose hostname is `mattiaciuni.com`; anything else falls back to `${siteUrl}/feedback/`. The URL is passed through `escapeHtml`; `name` is already HTML-escaped. Removed unused props `pageUrl`, `submittedAt`, `message` (and their demo values in `emails/render-preview.tsx`).
- Kept `dangerouslySetInnerHTML` (justified exception D): React Email has no component for the Outlook VML button block; replacing it would regress Outlook rendering. Regression test added: `scripts/test-feedback-email.tsx` (`npx tsx scripts/test-feedback-email.tsx`) asserts markup injection through `name` is escaped, `javascript:` and off-site links are rejected with the fallback URL, and the `{{NAME}}` template placeholder still renders.
- Template regenerated with `npx tsx emails/gen-template.tsx`. It also fixed a stale generated artifact: `functions/lib/feedback-email-template.ts` still said "Founder & CEO, Know Computer" instead of "Founder & CEO of ToMinds" (2-line diff). `emails/render-preview.tsx` runs clean.

### `app/layout.tsx` — protected, not modified
- Line 136 `dangerouslySetInnerHTML`: `themeScript` is a static constant that reads/writes a known localStorage key and toggles a class; no request/user data enters it. Verified safe; proposed patch: add a short comment noting the static constant is intentional and safe.
- Line 124 empty catch: guards `localStorage` access when storage is blocked. Verified intentional. Proposed patch: `catch { /* storage blocked */ }` so the intent is explicit, plus an ESLint override if desired.
- Do not edit while Freepi works on the root layout; apply in integration after their branch lands.

### `scripts/test-admin.mjs:91` — false positive C
Fixture in the TOTP reset test: `JSON.stringify({ secret: "OLDSECRET", ... })` with placeholder tokens `"0".repeat(64)`, `"1".repeat(64)`, `"reset-" + "9".repeat(60)`. `m@knowcomputer.com` is the real admin login identifier documented in `functions/api/admin/feedback.ts` (`ADMIN_EMAIL`) and README, not a secret. No tracked env/secret files. `scripts/security-audit.mjs` passed (641 files scanned on final run). No real exposed secret found; no rotation needed.

### `public/sw.js` — confirmed defect in protected file, founder notified in report
Line 41 is a stray `EOF` token appended after the service worker code. It is a top-level identifier reference: parsing succeeds but evaluation throws `ReferenceError: EOF is not defined`, so the Living Mind service worker fails to register/run. File is protected (Living Mind offline infrastructure) and was **not** edited. Proposed patch: delete the final line `EOF` in `public/sw.js`; add a syntax check (`node --check public/sw.js`) to CI/integration.

### `public/audio-worklet-processor.js`, `public/vad-worklet.js`
`AudioWorkletProcessor` and `registerProcessor` are AudioWorklet browser globals. The lint config does not declare them (`eslint/no-undef`, 4 errors). Protected files; proposed patch: add `/* global AudioWorkletProcessor, registerProcessor */` at the top of both files or declare the globals in ESLint config during integration.

### `lib/document-processor.ts:74`
Protected Living Mind file imports `jszip` which is not declared in `package.json` (transitive or missing dependency). Do not edit; dependency recommendation below.

### `npm audit`
Run separately (aislop skips its internal audit): **12 high, 0 critical** vulnerabilities.
- `xlsx` — no fix available.
- `@xenova/transformers` → `onnxruntime-web` / `sharp` → `onnx-proto` → `protobufjs`.
- `@react-email/components` → `@react-email/render` → `html-to-text` → `htmlparser2` → `domutils`.
- `postcss` <= 8.5.22.

No manifest or lockfile edits (shared/protected). Recommendations are recorded in §5.

## 3. Confirmed fixes (category A, implemented)

### Security, email, data integrity
- Hardened feedback email header (see §2); added regression test; regenerated stale email template; removed unused `React` imports in `emails/gen-template.tsx`, `emails/render-preview.tsx`, `scripts/send-feedback-email.tsx`; replaced `console.log` with `process.stdout.write` in email scripts.
- `components/WorldMap.tsx`: removed type-only imports of undeclared `topojson-specification` and `geojson`; derived types from `feature` (`Parameters`, `Extract<ReturnType>`), removed double casts and unsafe `properties.name` access. No dependency needed for compilation.
- `functions/api/feedback.ts`: fixed regex escapes in email validation, logged caught origin failure (`feedback_origin`), logged email delivery failures (`feedback_email` / `unreachable`), logged mirror failure name; behavior preserved (`test:feedback` passes).
- `functions/api/careers/apply.ts`: fixed regex escapes.
- `functions/api/admin/feedback.ts`: added caught error detail to `admin_content` query failure log and `admin_analytics` console error; removed decorative separator comment.
- `functions/api/admin/media.ts`: removed unused `R2ObjectBody` interface.
- `functions/_middleware.ts`: extracted `notFoundResponse(extraHeaders)` helper for the three `"Not found"` 404 responses; preserved exact headers (`nosniff`, `noarchive` + `no-referrer`, base `no-store`/`noindex`).
- `tailwind.config.ts`: `varColor` now emits `rgb(var(${name}, ${fallback}) / <alpha-value>)`; previously the `fallback` argument was ignored. Verified in Chromium: stylesheet contains `rgb(var(--…))`, heading computes to `rgb(22, 22, 22)`.

### Accessibility and native-first semantics
- `components/FeedbackForm.tsx`: native `<dialog>` now owns Escape and the focus trap; backdrop click handled by a native listener; `onClose={close}` synchronises React state with native close; scroll lock/focus restore kept; state reset moved from close to reopen; removed manual Tab trap, form-level `onFocus` cast (per-input `onFieldFocus`), panel `stopPropagation`, constant-condition ternaries; `role="status"` → `<output aria-live="polite">`; verified `:modal`, focus inside, Escape, backdrop click, close button, focus return, mobile fit.
- `components/CareersRoleSearch.tsx`: removed JSX `onClick`/`onKeyDown` on dialog and global Escape handler; native dialog handles Escape, backdrop click via native listener, `onClose={close}` sync, `Ctrl/Cmd+K` retained; results are a list of links with `aria-current` instead of `role=listbox/option`; verified 2 results, filtering, close, focus return, keyboard shortcut.
- `components/NewsletterSection.tsx`: all 6 `role="status"` blocks → `<output aria-live="polite">`; removed form `onFocus` cast.
- `components/MediaPlayers.tsx`: removed `webkitAudioContext` fallback (native `AudioContext`), removed `role="button"`, `tabIndex` and key handlers from `<video>`, added full-area play overlay button hidden from assistive tech (`aria-hidden`, `tabIndex={-1}`) so only the control bar exposes one named Play button; native `aria-label="Video: …"` / `"Audio: …"`; removed outer `role="group"`.
- `components/PrivacyRightsCenter.tsx`: documented empty storage catch; clear failures now render `<p role="alert">`; cleared message is `<output>`.
- `components/CareersApplicationForm.tsx`: removed unreachable `if (false)` locale branches and dead copy helper; success panel `role="status"` → `<output>`; kept hydration-safe `?step=` initial read.
- `components/TableOfContents.tsx`: removed duplicate mouse handlers from outer wrapper (kept on `<nav>`).
- `components/AdminDeployStatus.tsx`: `role="status"` → `<output>`.
- `components/admin/ui.tsx`: `Select` replaced with native `<select>`; removed now-unused React hook and icon imports.
- `components/AmbientToggle.tsx`, `components/ConfirmedMessage.tsx`: empty cleanup `() => () => {}` → `() => () => undefined`.
- `components/ui/static-icons.tsx`: merged duplicate `Svg`/`FillSvg` into one `IconSvg` (`solid` prop; Twitter keeps 512 viewBox, stroked icons keep 24); matches rendered DOM.
- `components/icons.tsx`: extracted shared `Glyph` for identical icon SVGs.
- `components/FeedbackForm.tsx` dialog sync bug found and fixed during browser verification (native Escape left React `open=true` because the `close` listener was attached in a mount-only effect before the dialog existed; moved to JSX `onClose`).

### Dead code, unused symbols, duplicates
- `components/AdminContentEditor.tsx`: removed unused `CmsStatus` import.
- `components/AdminSeoView.tsx`: removed unused `onSave`/`loading` props; caller updated.
- `components/AdminSections.tsx` `SettingsView`: removed unused `onPublishContent`/`publishing` props and type members; caller updated.
- `components/AdminWorkspace.tsx`: renders its local `error` banner; shared `editorProps` object extracted for the two `AdminContentEditor` instances.
- `app/admin/feedback/page.tsx`: removed unused `metric`/`dateLabel`, removed `autoFocus`.
- `app/[locale]/p/[slug]/page.tsx`: removed unused `languageAlternates` import and unused `key` in `renderBlock`.
- `app/[locale]/privacy/page.tsx`, `app/careers/[slug]/page.tsx`: merged duplicate imports.
- `lib/i18n.ts`, `lib/i18n-ui.ts`, `lib/careers/ui.ts`: removed useless `|| {}` empty spread fallbacks.
- `lib/sitemap.ts`: extracted `xmlDocument(root, body)` helper for urlset and sitemap index.
- `scripts/check-brand.mjs`: fixed regex escapes.
- `scripts/gen-contact-sheet.mjs`: removed unused `existsSync`.
- `scripts/ping-indexnow.mjs`, `scripts/gen-redirects.mjs`: regex → `startsWith("https://")`.
- `scripts/perf-check.mjs`: removed unused `createReadStream`; documented empty catch.
- `scripts/test-admin-actions.mjs`: removed unused `rejectedFeedback`.
- `scripts/verify.js`: refreshed stale editorial assertions (`sameAs.length === 7`, heading `"Published exchanges"`), fixed useless regex escapes, removed unused wrapper/variable, updated feedback dialog assertion to native modal implementation (`<dialog>`, `showModal()`, `closeRef.current?.focus()`, `triggerRef`).
- `public/webmcp.js`: replaced stale "building Noesia"/"interested in Noesia" descriptions with current identity wording.
- `components/GoogleAnalytics.tsx`: `pushCommand as unknown as Gtag` → `pushCommand as Gtag` (compiles clean under `tsc --noEmit`).

### Localization, i18n and types
- `lib/i18n.ts`, `lib/i18n-ui.ts`, `lib/careers/ui.ts` pass `tsc --noEmit` without empty-spread fallbacks.
- `tsc --noEmit` exit 0; `npx next build --webpack` exit 0 with empty optional env vars.

## 4. Complete findings registry (remaining diagnostics)

Categories: **A** fix in scope; **B** protected/shared or overlapping Freepi; **C** false positive; **D** justified exception; **E** requires founder input/approval.

### 4.1 Remaining errors (10)

| File:line | Rule | Cat | Disposition |
|---|---|---|---|
| `app/layout.tsx:124` | `ai-slop/swallowed-exception` | B | Protected root layout; storage guard; proposed comment patch |
| `app/layout.tsx:136` | `security/dangerously-set-innerhtml` | B | Protected root layout; static theme script verified safe |
| `public/audio-worklet-processor.js:1,17` | `eslint/no-undef` | B | AudioWorklet globals; proposed `/* global */` |
| `public/vad-worklet.js:1,32` | `eslint/no-undef` | B | Same |
| `public/sw.js:41` | `eslint/no-undef` | B | Stray trailing `EOF`; confirmed defect; proposed delete line |
| `lib/document-processor.ts:74` | `ai-slop/hallucinated-import` | B | Protected; `jszip` not declared; dependency recommendation |
| `emails/FeedbackReceivedEmail.tsx:162` | `security/dangerously-set-innerhtml` | D | Hardened URL allowlist + escaping; Outlook VML; regression test added |
| `scripts/test-admin.mjs:91` | `security/hardcoded-secret` | C | TOTP test fixture placeholder, not a credential |

### 4.2 Remaining warnings (104)

| File | Line(s) | Rule | Cat | Disposition |
|---|---|---|---|---|
| `app/[locale]/p/[slug]/page.tsx` | 110 | `jsx-a11y/media-has-caption` | E | CMS audio block; no caption/transcript assets; needs real captions |
| `app/admin/feedback/page.tsx` | 246 | `code-quality/duplicate-block` | D | TOTP setup/reset fetch handlers; same reset sequence; keep explicit |
| `app/cookies/page.tsx` | 121, 153 | `code-quality/duplicate-block` | D | Parallel legal copy sections; extraction adds indirection |
| `app/legal/page.tsx` | 88 | `next/no-html-link-for-pages` | C | Static asset `/llms.txt`; not a Next.js page |
| `app/privacy/page.tsx` | 78 | `code-quality/duplicate-block` | D | Parallel legal copy sections |
| `app/sitemap-home.xml/route.ts` | 19 | `complexity/function-too-long` | D | Linear sitemap builder just above threshold |
| `app/terms/page.tsx` | 51, 59 | `next/no-html-link-for-pages` | C | Static assets `/feed.xml`, `/robots.txt` |
| `components/AdminMediaLibrary.tsx` | 24 | `complexity/function-too-long` | D | Linear admin media handler; behavior-sensitive |
| `components/CareersApplicationForm.tsx` | 53 | `react/set-state-in-effect` | D | Reads `?step=` after mount (hydration-safe) |
| `components/CareersApplicationForm.tsx` | 114 | `ai-slop/hardcoded-url` | C | Input placeholder example `https://github.com/...` |
| `components/CareersApplicationModal.tsx` | 35 | `jsx-a11y/prefer-tag-over-role` | D | URL-routed apply overlay; native dialog migration proposed |
| `components/DottedLogo.tsx` | 13 | `complexity/deep-nesting` | D | Small canvas draw effect; local setup nesting |
| `components/GoogleAnalytics.tsx` | 70 | `complexity/function-too-long` | D | Shared analytics bootstrap; behavior-sensitive |
| `components/MediaPlayers.tsx` | 204, 252 | `jsx-a11y/media-has-caption` | E | No caption/transcript assets; never fabricate empty `<track>` |
| `components/NdaGate.tsx` | 21 | `ai-slop/hardcoded-url` | C | Allowlist for verified payment redirect target |
| `components/NewsletterSection.tsx` | 30 | `complexity/function-too-long` | D | One cohesive form section just above threshold |
| `components/PrivacyRightsCenter.tsx` | 25 | `react/set-state-in-effect` | D | Reads localStorage keys after mount (browser-only storage) |
| `components/SiteFooter.tsx` | 35 | `next/no-html-link-for-pages` | C | Static asset `/llms.txt` |
| `components/TableOfContents.tsx` | 95 | `jsx-a11y/no-noninteractive-element-interactions` | D | Hover/focus expansion on `<nav>`; links remain keyboard accessible |
| `functions/api/admin/feedback.ts` | 0, 919 | `complexity/file-too-large`, `complexity/function-too-long` | D | Admin API endpoint with linear handlers |
| `functions/api/collect.ts` | 287 | `complexity/function-too-long` | D | Linear analytics collector above threshold |
| `functions/api/feedback.ts` | 131, 271 | `ai-slop/hidden-fallback`, `complexity/function-too-long` | D | Sanitizer falls back to current pathname (intentional); linear endpoint |
| `functions/lib/feedback-email-template.ts` | 35 | `code-quality/duplicate-block` | D | Generated from `emails/gen-template.tsx`; generator owns it |
| `lib/attribution.ts` | 43 | `ai-slop/hidden-fallback` | D | Sanitizer default empty string; intentional |
| `lib/careers/confirmation.ts` | 34 | `ai-slop/hidden-fallback` | D | Default confirmation copy for roles without custom copy |
| `lib/identity-pages.ts` | 0, 160, 170, 187, 240, 250, 252, 267, 282, 327, 350, 357, 409, 432, 445 | `complexity/file-too-large`, `code-quality/duplicate-block` (14) | D | Localized identity copy data; repeated structure, not logic |
| `lib/notes.ts` | 0 | `complexity/file-too-large` | D | Content registry data |
| `lib/posts.ts` | 0, 764, 777, 1120, 1538, 1703, 1913, 2343 | `complexity/file-too-large`, `code-quality/duplicate-block` (7) | D | Article content/registry data |
| `lib/site.ts` | 18 | `ai-slop/hardcoded-url` | C | Historical company canonical URL constant |
| `public/webmcp.js` | 46 | `code-quality/duplicate-block` | D | Static data literal |
| `scripts/check-brand.mjs` | 0 | `complexity/file-too-large` | D | Brand rule corpus (pre-existing failure on protected files, not in scope) |
| `scripts/generate-fraud-dataset.ts` | 100 | `complexity/function-too-long` | D | Dataset generator |
| `scripts/test-admin-actions.mjs` | 0 | `complexity/file-too-large` | D | End-to-end admin test script |
| `scripts/verify.js` | 0 | `complexity/file-too-large` | D | Repository verification script |

Protected warnings (category **B**, 44 findings, not modified):
- `components/BrainEntity.tsx:319` function-too-long.
- `components/GenerativeDots.tsx:141` no-new-array; `:0` file-too-large; `:111,:269` function-too-long.
- `components/MindBubbles.tsx:55` exhaustive-deps; `components/MindCursor.tsx:16` narrative-comment.
- `components/SiteRagChat.tsx:719` exhaustive-deps; `:858` no-useless-spread; `:0` file-too-large; `:94` function-too-long; `:522,:617,:624,:633` double-type-assertion.
- `lib/document-processor.ts:48` no-empty; `:8` function-too-long.
- `lib/generative-dots.ts:0` file-too-large.
- `lib/guided-navigation.ts:162,163,177` double-type-assertion.
- `lib/local-llm.ts:63`, `lib/local-stt.ts:115` double-type-assertion; `lib/local-vad.ts:205` unused-private-class-member.
- `lib/mind-engine.ts:0` file-too-large; `:299` duplicate-block; `:240,:622` narrative-comment.
- `lib/mind-retrieval.ts:193` no-new-array; `:0` file-too-large; `:331` function-too-long; `:38` duplicate-type-declaration; `:1` narrative-comment.
- `lib/mind-tools.ts:36` unused-var; `lib/privacy-check.ts:10,20` unused-var/unsafe-type-assertion; `lib/webgpu-logo.ts:7,13` unsafe-type-assertion.
- `public/sw.js:41` no-unused-expressions (same stray `EOF`).
- `scripts/mind-bench/dataset.mjs:17` unused-var; `scripts/mind-bench/run-bench.ts:15,21,188` unused-import/unused-var/function-too-long; `scripts/run-benchmarks.cjs:43` no-empty.

### 4.3 Info diagnostics (37, unchanged)
- 33 `ai-slop/ts-directive` info entries for `// @ts-expect-error Pages bundles extensionless function imports; Node's offline loader needs .ts` in `functions/api/admin/feedback.ts` (8), `functions/api/admin/media.ts` (4), `functions/api/careers/apply.ts` (5), `functions/api/careers/jobs.ts` (2), `functions/api/careers/verify.ts` (1), `functions/api/collect.ts` (3), `functions/api/feedback.ts` (3), `functions/api/macbook/rehearsal-log.ts` (1), `functions/api/nda.ts` (1), `functions/api/subscribe.ts` (1), `functions/lib/admin-session.ts` (1), `functions/lib/supabase-kv.ts` (1), `functions/media/[[path]].ts` (1), `lib/macbook-search.ts` (1). Category B/D: required by Cloudflare Pages bundling vs Node loader split; do not remove without changing the loader architecture.
- `package.json:knip/skipped` and `package.json:security/dependency-audit-skipped`: scanner limitation; dependency analysis and `npm audit` were run separately (see §5).

## 5. Dependency recommendations (no manifest or lockfile changes made)

- `WorldMap.tsx` source-level fix removes the need for runtime deps. For strict direct-typing hygiene, add devDependencies: `@types/geojson` and `@types/topojson-specification` (currently satisfied transitively by `@types/topojson-client`/`topojson-client`).
- `lib/document-processor.ts` imports `jszip` which is not a direct dependency: add `jszip` as a direct dependency (or replace with a maintained zip implementation) in the integration branch.
- `npm audit` 12 high / 0 critical: update `postcss` to > 8.5.22 (fix available); update `@react-email/*` chain to pull patched `domutils`/`htmlparser2`; upgrade `@xenova/transformers` / `onnxruntime-web` / `sharp` chain with Living Mind owner; replace `xlsx` (no fix available) or isolate it. Run `npm audit` again after upgrades.
- `knip` was skipped by the scanner; run `npx knip` in integration if desired to find unused packages (not run here to avoid a new tool dependency).

## 6. Native-first decisions adopted (authorized scope)

| Area | Before | After |
|---|---|---|
| Feedback modal | `<dialog>` + manual Escape/Tab trap + JSX `onClick` | `<dialog>` native modal (`showModal`), `onClose`, native click listener for backdrop |
| Careers search | `<dialog>` + JSX handlers + global Escape + ARIA listbox emulation | native `<dialog>` + `onClose`, native listener, `ul`/`li` of links |
| Admin select | custom `role=combobox` widget | native `<select>` |
| Status messages | `role="status"` spans | native `<output aria-live="polite">` |
| Admin/Newsletter/Feedback/Careers/Privacy status outputs | `role=status` | `<output>` |
| Media | fake `role=button` on `<video>` + keyboard handlers | native `<video>`/`<audio>` with labels + real play `<button>` overlay; single AT-visible play control |
| Icons | duplicate `Svg`/`FillSvg` components | one `IconSvg` component |
| 404 API responses | 3 duplicated `new Response` blocks | `notFoundResponse()` helper |
| Email URL | unvalidated raw interpolation | `https://mattiaciuni.com` allowlist + HTML escaping |
| Tailwind colour vars | ignored fallback | `rgb(var(--name, fallback) / <alpha-value>)` |

No framework migration (Next.js stays), no new packages, no Web Components/Rust/WASM/WebGPU addition in authorized scope. Living Mind already uses the appropriate local runtimes (AudioWorklet, WebGPU/WebLLM, service worker) and remains owned by Freepi. Full technology selection is in `TECHNOLOGY_MATRIX.md`.

## 7. Lines of code

- Tracked diff: **46 files changed, 273 insertions(+), 443 deletions(-)** → net **-170 lines**.
- New regression test: `scripts/test-feedback-email.tsx` (37 lines).
- Total added: **310 lines added, 443 removed** (net -133 lines including the test).

## 8. Performance measurements

No before/after runtime benchmark (LCP, INP, CLS, memory, battery, build-time delta) was measured in this round: the worktree baseline was not profiled before edits and no synthetic numbers are reported. What was measured/observed:
- `npx tsc --noEmit`: exit 0 (final code, clean `.next`).
- `npx next build --webpack` (empty optional env): exit 0, static export produced 369 HTML pages.
- Repository `verify.js` weight check: `PASS weight: homepage html+css < 135KB raw`.
- Browser checks (Chromium, desktop 1280×900, mobile 390×844, 31/31 assertions): no console/page errors, no horizontal overflow (`delta=0`) on home desktop/mobile, feedback dialog fits mobile viewport, native dialogs behave correctly.
- Runtime improvements are limited to lower hydration/handler work (fewer event listeners/custom widgets, native `<select>`, `<output>`, `<dialog>`, `<video>`/`<audio>` semantics) and are not claimed as measured speedups.
- Screenshots saved outside the repo at `screenshots/zero-ai-slop/eng-*.png`.

## 9. Test evidence

Final clean cycle (`rm -rf .next`, no dev server for tsc/build):
- `npx tsc --noEmit`: **PASS** (exit 0).
- `npx next build --webpack` with empty `GOOGLE_SERVICE_ACCOUNT_*`, `INDEXNOW_KEY`, `NEXT_PUBLIC_SITE_URL`: **PASS** (exit 0).
- Post-build local steps run (`prune-local-only`, `gen-deploy-stamp`, `fix-localized-html-lang`, `gen-redirects`, `gen-cards`, `gen-agent-files`, `gen-rag`): all exit 0. Network postbuild scripts (`submit-google-sitemap`, `ping-indexnow`) were not run; `gen-embeddings` was not run (heavy, not required for checks).
- `node scripts/verify.js`: **136 PASS, 14 FAIL** (pre-existing branch drift, see below).
- `npm run -s test:admin`: PASS — TOTP bootstrap, token+code login, session, replay, CLI and attack checks.
- `npm run -s test:feedback`: PASS — public endpoint attacks (honeypot, body cap on real bytes, PII trimming, origin-derived notification, rate limit, quiet logs).
- `npx tsx scripts/test-careers.mjs`: PASS — data, validation and honeypot contracts; live email/Supabase flow remains UNVERIFIED.
- `npm run -s test:media`: PASS — media API checks.
- `npm run -s test:analytics`: PASS — offline checks; real GA4/Umami/`/api/collect` delivery remains UNVERIFIED locally.
- `npm run -s test:security`: PASS — security audit (641 source files checked after final edits; output reports 641).
- `npm run -s test:admin-actions`: PASS — every panel action round-trips.
- `npx tsx scripts/test-feedback-email.tsx`: PASS — name escaped, link pinned to `https://mattiaciuni.com`.
- `node scripts/test-newsletter.mjs`: PASS — offline contract checks; Resend/Brevo/DNS/live KV UNVERIFIED.
- `node scripts/check-heading-sizes.mjs`: PASS — 92 headings declare explicit size.
- `node scripts/check-a11y.mjs http://localhost:3001`: PASS — 12 pages pass structural accessibility checks.
- `node scripts/test-zero-ai-slop.mjs --base=http://localhost:3001`: PASS — zero-AI-slop regression checks.
- `node scripts/check-brand.mjs` (prebuild) and `npm run build`: pre-existing failure on protected Living Mind files and `TOMINDS_PROGRESS.md` (148 brand problems), untouched; production build was verified with `npx next build --webpack` as in the previous mandate.
- Temporary Playwright harness: 31/31 assertions (icons, Tailwind CSS var, `<output>`, feedback dialog modal/Escape/focus/backdrop/close, careers dialog modal/focus/filter/backdrop/Ctrl+K/Escape/close, media player native markup using a temporary route that was deleted, TOC, mobile overflow/viewport). Two verification-only temp overrides (role-search threshold and media harness route) were reverted/deleted; `git diff` confirmed clean.

### Pre-existing `verify.js` failures (not introduced by this work)
All concern files untouched on the branch at base `3e85761` (protected/shared config or content routing):
1. `chat: disabled site-wide` — protected `app/layout.tsx` mounts `DeferredSiteRagChat`.
2. `routes: all 13 endpoints` and `routes: all 367 exported pages` — `public/_routes.json` (shared runtime config) lacks `/api/chat`, `/api/time`, `/accessibility`, `/ai-transparency` rules.
3. `hreflang` — English `/accessibility/` and `/ai-transparency/` declare alternates for `/[locale]/…` routes that do not exist; `[locale]` sections do not include those slugs.
4. Well-known discovery checks (5 failures: api-catalog linkset Content-Type, ARD catalog headers, auth.md, oauth-protected-resource, Link header) — `public/_headers` lacks those rules.
5. `CSP allows the cookieless counter`, `CSP allows Clarity`, `production hardening headers` — `public/_headers` has an older minimal CSP.
6. `links: every internal href resolves` — exported `/404/` links to localized `/_not-found/` pages not exported.
7. `deploy: stamp served without cache` — `public/_headers` lacks `/deploy.json` `Cache-Control: no-store`.

`public/_headers`, `public/_routes.json`, `app/layout.tsx`, `app/accessibility`, `app/ai-transparency`, `app/[locale]` routing were not edited in this mandate.

## 10. Protected / deferred findings (integration backlog)

| Item | Location | Proposed integration patch | Test needed |
|---|---|---|---|
| Stray `EOF` breaks service worker | `public/sw.js:41` (protected) | Delete final token `EOF` | `node --check public/sw.js`; register SW in Chromium |
| Theme script raw HTML + empty catch | `app/layout.tsx:124,136` (protected) | Comment the intentional storage guard `catch { /* storage blocked */ }`; note `themeScript` is a static constant | `tsc`, build, theme toggle check |
| AudioWorklet globals | `public/audio-worklet-processor.js`, `public/vad-worklet.js` (protected) | Add `/* global AudioWorkletProcessor, registerProcessor */` or ESLint globals | aislop lint; voice capture smoke test |
| `jszip` not declared | `lib/document-processor.ts:74` (protected) | Add direct `jszip` dependency or replace | `tsc`, build |
| Captions/transcripts absent | `components/MediaPlayers.tsx:204,252`, `app/[locale]/p/[slug]/page.tsx:110` | Provide real WebVTT captions/transcripts from founder/editor; reference with `<track kind="captions">` only when files exist | captions render, a11y check |
| Application overlay role | `components/CareersApplicationModal.tsx:35` | Migrate URL-routed overlay to native `<dialog>` with history sync, or keep overlay as justified | keyboard/focus/browser test |
| Shared headers/routes drift | `public/_headers`, `public/_routes.json` | Founder/Freepi review: add auth.md/ai-catalog/api-catalog/oauth/deploy.json/Link/CSP rules and missing route prefixes, or retarget stale verify checks | full `verify.js` |
| Localized alternates for identity pages | `app/[locale]/[slug]/page.tsx`, `app/accessibility/page.tsx`, `app/ai-transparency/page.tsx` | Add localized sections/routes or stop declaring nonexistent alternates | hreflang verify |
| Dependency vulnerabilities | `package.json`/lockfile | Upgrade `postcss`, `@react-email/*`, `@xenova/transformers`/`onnxruntime-web`/`sharp`, replace `xlsx`; add `@types/geojson`, `@types/topojson-specification`, `jszip` | `npm audit`, build, tests |
| `@ts-expect-error` loader directives | 14 files, 33 info entries | Long-term: shared import loader/build config instead of per-import directives | Pages deploy + offline Node tests |

## 11. Continuous quality recommendations (no CI edits made)
- Keep pinned `aislop@0.25.1` for repeatable scans; run it separately from `npm audit` and record both.
- Add a lightweight verification job in integration: `tsc --noEmit`, `next build --webpack`, `verify.js`, `security-audit.mjs`, `test-feedback-email.tsx`, and `node --check public/sw.js` (after the SW fix).
- No new overlapping scanners, paid services or global hooks were introduced. Existing `verify.js`, `check-a11y`, `check-heading-sizes`, `security-audit` and `test-*` scripts were reused.

## 12. Merge notes and recommended integration order

Potential conflicts on `tominds/editorial-excellence` (which moved to `e26694c`/`a6cd052` Living Mind V8/V8.1 while this branch was isolated):
- `app/layout.tsx`, `components/SiteRagChat.tsx`, `DeferredSiteRagChat.tsx`, `BrainEntity.tsx`, `Mind*`, `GenerativeDots.tsx`, `lib/mind-*`, `lib/local-*`, `public/sw.js`, worklets, `package.json`/lockfiles: protected; not touched here. Expect no text conflicts from this branch, but keep Freepi's versions.
- `scripts/verify.js`: this branch updates stale assertions (sameAs 7, feedback heading, native feedback dialog) — re-apply those assertion updates if Freepi edits the file.
- `functions/api/*`: Freepi may add endpoints; this branch only changes logging/escapes/helpers in existing handlers.
- `tailwind.config.ts`: one-line `varColor` fix; keep unless Freepi replaces the colour system.
- `components/ui/static-icons.tsx`, `components/icons.tsx`, `components/admin/ui.tsx`: shared UI files; low conflict risk.

Recommended integration order:
1. Merge `optimization/zero-ai-slop` commits (`729685d` → `b761786` → `9c07fef` → `d197ce6` → `52e902c` → this engineering series) into `tominds/editorial-excellence` after Freepi's Living Mind work lands; resolve `verify.js` assertions and keep protected files from Freepi.
2. Apply protected patches from §10 in one review: fix `public/sw.js` `EOF` first (service worker defect), then `app/layout.tsx` comments, worklet globals, `jszip` dependency, headers/routes drift and localized alternates/captions (founder input).
3. Run dependency upgrades in a separate approved change with `npm audit` + full tests.
4. Run final verification on `http://localhost:3001` and the production export, then deploy through the existing pipeline (not in this mandate).

## 13. Commit plan (this mandate)
Atomic commits on `optimization/zero-ai-slop` only:
1. Email security hardening, template refresh, regression test.
2. Native dialog/output/select/media semantics and accessibility fixes.
3. Dead code, unused symbols, unsafe casts, shared icon helpers.
4. Functions/scripts cleanups and refreshed `verify.js` assertions.
5. Engineering audit documentation.

## 14. SEO / GEO / AEO / entity follow-up (28 December 2026)

See `docs/audits/SEO_GEO_AEO_ENTITY_AUDIT.md`. Added localized Accessibility and AI Transparency sections (`lib/legal-i18n.ts`, `app/[locale]/[slug]/page.tsx`, `components/LocalizedSection.tsx`), footer links (`components/SiteFooter.tsx`), sitemap entries (`app/sitemap-home.xml/route.ts`) and `llms.txt` citation/relationship details. Historical SEOptimer baseline kept separately as old-deployment evidence; no protected Living Mind/root layout/shared config files changed.
