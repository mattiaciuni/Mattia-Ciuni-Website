# Identity migration: from Know Computer to building To Minds

Date: 27 December 2026. Status: staged on branch `tominds/editorial-excellence`, pending founder approval to merge and deploy.

## What changed

- Current role line: "Building To Minds" (replaces the earlier "Founder & CEO at Know Computer" line on current surfaces).
- Current project: To Minds, described as an Intelligence Network in development, exploring the Human Intelligence Economy.
- New public pages: `/work/to-minds/` (current focus and thesis) and `/work/archive/` (earlier projects in one place), with localized variants under `/it/`, `/fr/`, `/es/` and `/de/`.
- Home, About, Work, Now section, Thoughts index and article footer, Links (linktree), newsletter copy, privacy and terms, careers framing, emails, feeds, manifest, `llms.txt`, agent discovery files and structured data were updated to the new current identity.
- The home emits `Person` and `WebSite` JSON-LD only. No `Organization` node is emitted for Know Computer (earlier project) or for To Minds (entity and domain unverified).
- The home and careers OG cards were updated from the earlier "Founder & CEO at Know Computer" subtitle to "Building To Minds".
- Brand guard: `scripts/check-brand.mjs` now treats Know Computer current-role claims as retired, keeps historical mentions in dated essays, notes, feedback, job posts and archived audits publishable, and blocks every `tominds` host until control of a domain is verified.

## What is deliberately not claimed

- `tominds.co` is not linked and no ownership or control of it is asserted. Live fetch on 27 December 2026 failed to retrieve the domain.
- No legal relation, acquisition, rename or dissolution between Know Computer and To Minds is claimed. The change is a personal shift of focus; the earlier projects remain in the public work archive.
- No To Minds launch date, pricing, live capability, funding, customers or revenue is claimed.
- No "Founder" or "CEO" title is applied to To Minds; the verified-safe formulation is "Building To Minds".
- External profiles (LinkedIn, Crunchbase, GitHub) still listed Know Computer at the time of the migration check; they are not edited from this repository. The site's `sameAs` links are unchanged.

## What stayed the same

- Existing articles, notes and feedback posts keep their publication dates, slugs, claims and historical wording. The earlier rename note `Noesia is now Know Computer: a founder update` and the essay `Why I'm Building Know Computer` remain unchanged as dated history.
- Existing URLs and self-canonicals are preserved. No old URL was redirected to the home. The new pages are additions only.
- The contact address remains `m@knowcomputer.com` until an approved replacement exists. It is a contact detail, not a current-role statement.
- The job postings and job feeds remain labelled as roles posted by Know Computer (an earlier project). They are not presented as To Minds roles.

## Verification to run

See `TOMINDS_PROGRESS.md` (private, outside the repository) for the current results of brand checks, build, sitemap coverage, link/hreflang checks and audits.
