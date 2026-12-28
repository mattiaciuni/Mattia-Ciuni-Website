# Zero AI-slop — isolated editorial and design audit

Date: 28 December 2026
Base branch: `tominds/editorial-excellence` (`3e85761`)
Working branch: `optimization/zero-ai-slop`
Isolated worktree: `../zero-ai-slop-worktree`
Local test server: `http://localhost:3001`

## 1. Scope and method

This audit covers public website copy, identity consistency, existing
typography, ordinary hover motion, form copy, placeholder-like assets and
existing SEO entity metadata.

The three external audit reports (scores 14/100, 8/100 and 32/100) were not
present in the repository as documents. The scores were treated as heuristics,
not as proof. Every issue below was verified in source code, in the exported
HTML or in a rendered page on `localhost:3001`. No detector score is claimed or
fabricated.

Protected Living Mind files were not modified: no `SiteRagChat`,
`DeferredSiteRagChat`, `BrainEntity`, `Mind*`, `TopicDotArt`, `lib/mind-*`,
`lib/guided-navigation`, `lib/local-*`, `lib/model-registry`,
`lib/document-processor`, `lib/regional-policy`, `lib/privacy-check`,
service worker, VAD worklet, RAG index, model asset or benchmark file was
changed. Root layout, global CSS, dependencies, lockfile, `DESIGN.md` and
`TOMINDS_PROGRESS.md` were not changed.

The shared checkout (`repo/`) and the server on port 3000 were left untouched.

## 2. Findings

| # | Status | Finding | Action |
| --- | --- | --- | --- |
| 1 | Fixed | Homepage used aphoristic, generic principle copy ("Verification over vibes.", "Small teams, heavy leverage.", "AI tools multiplied my output...") and "I build in public, test what I ship, and care more about working systems than impressive demos." | Rewrote in direct founder language on the English and localized homepages. |
| 2 | Fixed | Homepage repeated the same ToMinds descriptor in the header, intro, Who section, Now section and Projects row. | Kept the identity line once, made Who and Now specific, and shortened the Projects rows. |
| 3 | Fixed | Forced-contrast identity copy ("ToMinds is not a traditional social network, an ordinary chatbot or just another AI assistant." and the "not another assistant" headings) on About, ToMinds and archive pages in five languages. | Replaced with direct descriptions of what ToMinds is and what the archive holds. |
| 4 | Fixed | About page rendered "Explore my previous work in the . public archive." because the period was split from the link text. | Rewrote the sentence around the link. |
| 5 | Fixed | Feedback page hero ("You share what you see. It gets better. I publish it."), heading ("What people are saying") and closing line were generic marketing phrasing; the same hero was repeated in all localized UI copy. | Rewrote the page, localized UI strings and article/modal copy. |
| 6 | Fixed | Notes and Thoughts introductions used clichés ("Short, no fluff.", "Not news, but thinking.", "Longer, slower pieces") repeated across pages. | Rewrote the introductions and nav summaries. |
| 7 | Fixed | Newsletter repeated reassurance copy ("No spam, no growth hacks...", "One email a week" three times) and the privacy link label was hard-coded as "privacy" in every language. Localized newsletter blocks repeated the weekly heading. | Kept the heading and one clear terms sentence ("One email a week. Unsubscribe at any time. Your address is not shared."), localized the policy link, and added `showHeading={false}` for pages that already carry the heading. |
| 8 | Fixed | Videos and Voice Notes used placeholder-style empty states ("The camera is waiting.", "The microphone is on its way.") and vague meta descriptions. | Plain empty states ("No videos yet.", "No recordings yet.") and specific descriptions. |
| 9 | Fixed | Link page described Notes as "Short logs, built in public" (Notes are the long-form collection) and Thoughts as generic "Long-form writing". | Corrected labels to match the collections. |
| 10 | Fixed | Feedback modal rendered the literal string `{text.reviewed}` instead of "Reviewed by Mattia, published if it holds." (visible placeholder text). | Changed to `text.reviewed`; verified in the open dialog. |
| 11 | Fixed | Application form asked "Why Noesia, why you" for roles that the careers page describes as posted by an earlier project. | Changed to "Why this role, why you" in the live string and the unused locale literals. |
| 12 | Fixed | Ordinary components scaled card images on hover (`group-hover:scale-[1.01]` and `[1.02]` on note covers) and slid chevrons (`group-hover:translate-x-1`, 27 places). | Removed scaling and sliding; kept color, border and underline transitions. |
| 13 | Fixed | Person and Organization entities disagreed across pages: home Person `sameAs` had 5 of 7 profiles and a different `knowsAbout` list than About; ToMinds Organization had no `@id`/`url` and could not resolve to the home entity. | Aligned `knowsAbout`, used all `site.social` profiles, and gave ToMinds Organization and its founder the same `@id` values as the home graph. |
| 14 | Fixed | Localized home rendered the "What does Mattia Ciuni do?" paragraph twice and repeated newsletter copy next to the newsletter form. | Removed the duplicate paragraph and let the newsletter component own its description. |
| 15 | False positive | Instrument Serif was flagged by external detectors. | Kept. It is the intentional editorial brand face; verified inheritance below. |
| 16 | False positive | Heaven Blue generative dot field and the dotted logo were flagged as generic or placeholder graphics. | Kept. The dot field and the halftone logo are generated from the site's real geometry and `public/logo.svg`; no placeholder or customer logo exists in the tree. |
| 17 | False positive | Historical references to Noesia and Know Computer in archived articles, notes and the rename note. | Preserved as history, as required by the editorial rules. |
| 18 | False positive | `llms.txt` lists common searches for machine readers. | Left as a machine-discovery file, not visible marketing copy. |
| 19 | False positive | Note covers looked blank in full-page screenshots. | Lazy loading: after scrolling, all covers load with `naturalWidth = 800`. |
| 20 | Existing failure | `node scripts/check-brand.mjs` exits 1 with 148 problems, all in protected Living Mind files (`mind-bench/baseline/*.json`, `scripts/mind-bench/dataset.mjs`, `scripts/mind-bench/run-bench.ts`, `lib/mind-retrieval.ts`, `lib/mind-engine.ts`) and `TOMINDS_PROGRESS.md`. No failure is in a file changed here. | Not fixed: protected area. Because `npm run build` runs `check-brand` in `prebuild`, the npm build gate stops there. Verification used `npx next build --webpack` on a clean `.next`. |

## 3. Files changed

Copy, identity and entity metadata:

- `app/page.tsx`
- `app/[locale]/[slug]/page.tsx`
- `app/about/page.tsx`
- `app/feedback/page.tsx`
- `app/link/page.tsx`
- `app/newsletter/page.tsx`
- `app/notes/page.tsx`
- `app/thoughts/page.tsx`
- `app/videos/page.tsx`
- `app/voice-notes/page.tsx`
- `app/work/page.tsx`
- `components/NowSection.tsx`
- `components/LocalizedSection.tsx`
- `components/ToMindsPage.tsx`
- `components/NewsletterSection.tsx`
- `lib/i18n.ts`
- `lib/i18n-ui.ts`
- `lib/identity-pages.ts`
- `lib/newsletter-copy.ts`

Bug fixes:

- `components/FeedbackForm.tsx`
- `components/CareersApplicationForm.tsx`

Hover motion:

- `app/thoughts/[slug]/page.tsx`
- `components/ArchivePage.tsx`
- `components/RelatedList.tsx`
- `components/NotesCarousel.tsx`

Regression test and this document:

- `scripts/test-zero-ai-slop.mjs`
- `docs/audits/ZERO_AI_SLOP.md`

## 4. Typography verification

Measured in Chromium at 1440×900 on `http://localhost:3001/`:

| Element | Family | Size / weight |
| --- | --- | --- |
| Home name (`h1`) | `"Instrument Serif", serif` | 18px / 600 |
| Section heading (`h2`) | `"Instrument Serif", serif` | 30px / 500 |
| Body paragraph | `Inter, "Inter Fallback", Inter, sans-serif` | 16px / 400, line-height 24px |
| Footer navigation | `Inter, ...` | 14px / 400, line-height 20px |
| Captions and metadata | `Inter, ...` | 12px in source (`text-xs`) |

- Both fonts are self-hosted through `next/font/google` in the root layout.
  Instrument Serif loads normal and italic at weight 400; no synthetic italic.
- `node scripts/check-heading-sizes.mjs` passes for 92 headings, so no heading
  falls back to body size.
- No global font override was added. Mobile layouts have zero horizontal
  overflow on the home, About, Feedback, Notes, Newsletter and French home
  pages at 390×844.
- Decision: preserve both fonts. No typography change was needed.

### Recommended DESIGN.md additions (not applied)

`DESIGN.md` was not edited because Freepi may be updating it. Add after the
motion rules when integrating:

```md
## Typography

- Instrument Serif (400, normal and italic, self-hosted through next/font) is
  the editorial display face: the person's name, section headings, list titles,
  pull quotes and principle titles.
- Inter is the body, navigation, form and caption face.
- Every heading declares an explicit size; `scripts/check-heading-sizes.mjs`
  is the build gate. Body copy is 16px; captions never drop below 12px.

## Motion restraint on the ordinary site

- Ordinary cards, images, links and buttons use only border, background,
  opacity and colour transitions.
- No hover image scaling, no chevron sliding, no lift effects and no new
  decorative animation. The Living Mind has its own motion contract above.
```

## 5. SEO and entity consistency verification

From the static export in `out/` after `npx next build --webpack`:

- Home `<title>`: `Mattia Ciuni | Founder & CEO of ToMinds`.
  Canonical: `https://mattiaciuni.com/`.
- Home `Person`: `jobTitle` = `Founder & CEO of ToMinds`, `worksFor` =
  `{ "@id": "https://mattiaciuni.com/#organization" }`, `sameAs` = 7 profiles
  from `lib/site.ts`.
- Home `Organization`: name `ToMinds`, `@id`
  `https://mattiaciuni.com/#organization`, `url`
  `https://mattiaciuni.com/work/tominds/`, slogan
  `Building intelligence. Staying human.`, founder reference to
  `#mattia-ciuni`.
- ToMinds page `Organization`: same `@id`, same `url`, founder `@id`
  `https://mattiaciuni.com/#mattia-ciuni`, `alternateName`
  `ToMinds — Intelligence Network`.
- About `ProfilePage` → Person: `@id`
  `https://mattiaciuni.com/#mattia-ciuni`, `worksFor` inline Organization with
  the same `@id` and `url`.
- `knowsAbout` is identical on the home Person and the About Person:
  Intelligence Networks, Human Intelligence Economy, Human Knowledge Networks,
  Human Agency, Future of Work, AI agents, agentic commerce, software
  engineering.
- `node scripts/audit-seo.mjs` ran against `out/` and reported 367 public
  pages, with canonical, Open Graph image, H1, structured data and sitemap
  membership checks. The generated `docs/SEO-LIVE-AUDIT.md` was restored to
  avoid an unrelated generated diff.
- No keyword stuffing was added. No new pages, articles or RAG entries were
  created. No ranking or citation outcome is promised.

## 6. Test and visual evidence

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Exit 0 |
| `npx next build --webpack` (clean `.next`, env vars empty) | Exit 0; static export generated |
| `node scripts/test-zero-ai-slop.mjs --base=http://localhost:3001` | PASS; static checks plus served home, About and `/it/`, `/fr/`, `/es/`, `/de/` |
| `node scripts/check-a11y.mjs http://localhost:3001` | PASS: 12/12 pages; one H1, no duplicate IDs, all fields labelled, skip link present |
| `node scripts/test-newsletter.mjs` | PASS: deferred section wired on 369 exported pages |
| `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/test-feedback.mjs` | PASS: endpoint validation, honeypot, limiting, quiet logs |
| `npx tsx scripts/test-careers.mjs` | PASS: content, validation, editorial guardrails |
| `node scripts/check-heading-sizes.mjs` | PASS: 92 headings declare an explicit size |
| `node scripts/check-brand.mjs` | FAIL: 148 pre-existing problems, all in protected Living Mind files and `TOMINDS_PROGRESS.md`; none in changed files |
| `node scripts/audit-seo.mjs` | Exit 0: 367 pages audited |
| Chromium route sweep (14 routes, 1440×900) | All 200, 0 console errors, 1 H1 per page, 0 horizontal overflow |
| Mobile overflow sweep (390×844) | 0px on home, About, Feedback, Notes, Newsletter, `/fr/` |
| Feedback modal opened in Chromium | Shows "Reviewed by Mattia, published if it holds."; does not contain `{text.reviewed}` |
| Note cover hover | `transform` is `none` before and after hover |
| Lazy images after scroll | Covers report `complete: true`, `naturalWidth: 800` |

Screenshots (kept outside the repository in
`../screenshots/zero-ai-slop/`):

- `home-desktop.png`, `home-mobile.png`
- `about-desktop.png`
- `feedback-desktop.png`, `feedback-modal-desktop.png`
- `newsletter-desktop.png`
- `notes-desktop.png`
- `fr-home-desktop.png`
- `link-mobile.png`

## 7. Deferred and conflicts with Freepi

- **Living Mind overlay overlap (deferred, protected).** In the rendered
  screenshots the Living Mind brain and its "Explore my mind" tooltip sit over
  page content at the top center: over the About and Link headings and over the
  centered Newsletter heading. This is Living Mind V7 UI owned by Freepi (V8).
  It was not changed. Freepi should decide the vertical clearance or hide the
  tooltip on short centered pages.
- **Root layout metadata keywords (deferred, shared).** `app/layout.tsx`
  still lists `Know Computer` and broad search phrases in `keywords`. The file
  is a root layout and shared with Freepi, so it was not changed. Major search
  engines ignore the keywords meta tag; titles, descriptions, canonicals and
  JSON-LD are consistent.
- **Analytics consent dialog (existing, not AI-slop).** It temporarily covers
  content in the screenshots. Global behavior, out of scope.
- **Pre-existing brand gate failure (protected).** `scripts/check-brand.mjs`
  fails on Living Mind benchmark and progress files. Fixing it belongs to the
  Living Mind owner so this branch stays conflict-free.
- **Article and note bodies (preserved).** Historical wording, dates and
  sources were not rewritten.

## 8. Integration report

The branch `optimization/zero-ai-slop` contains only these commits on top of
`3e85761`:

| Commit | Subject |
| --- | --- |
| `729685d` | fix: repair feedback modal note and stale application role label |
| `b761786` | copy: refine homepage, identity and newsletter copy |
| `9c07fef` | style: remove unnecessary hover scaling and chevron slides |
| `d197ce6` | test: add zero-AI-slop regression checks |
| this document's commit | docs: add isolated zero-AI-slop audit and integration report |

All commits can be reviewed and cherry-picked or merged in order after Freepi
finishes Living Mind V8. Do not merge them into `tominds/editorial-excellence`
while Freepi is working. No merge to `main` and no public deploy were done.

Likely merge points with Living Mind V8:

- `app/page.tsx` and `app/[locale]/[slug]/page.tsx` if V8 changes the homepage
  shell. The changes here are copy and JSON-LD only.
- `lib/i18n.ts` and `lib/i18n-ui.ts` if V8 adds strings nearby. Only string
  values changed; keys and types are unchanged.
- `components/NewsletterSection.tsx` and `components/LocalizedSection.tsx`
  gained one optional prop (`showHeading`) and localized copy only.
- No protected Living Mind file, root layout, global stylesheet, dependency,
  lockfile, `DESIGN.md` or `TOMINDS_PROGRESS.md` was touched.
