# Identity migration — Founder & CEO of Anyone

The founder approved the definitive identity on 27 December 2026 and renamed
the project to Anyone on 29 December 2026. This record lists what changed and
what must not be claimed.

## Identity

- Name: **Mattia Ciuni**
- Role: **Founder & CEO of Anyone** (localized: Founder e CEO di Anyone / Founder & CEO de Anyone / Founder & CEO von Anyone)
- Brand spelling: **Anyone**, one word, capital A. Never write it with a lowercase A.
- Positioning line: **Building intelligence. Staying human.**
- Anyone is an Intelligence Network. It is not a traditional social network, an ordinary chatbot or just another AI assistant.

The source of truth is `lib/brand.ts`, re-exported through `lib/identity.ts`.
`lib/site.ts` declares the route paths and `scripts/check-brand.mjs` enforces
the spelling and retired claims.

## Not claimed

No funding, incorporation details, legal registration, revenue, users,
investors, partnerships or launch milestones are claimed. Anyone is in
development. The declared official domain is `anyoneis.com`; its DNS did not
resolve during the 29 December 2026 audit from this environment, so the site
describes it as the declared domain without claiming it is operational. The
only canonical host for this personal site is `mattiaciuni.com`. The contact
address is `anyone@mattiaciuni.com`.

## Public Work Archive

- Current work: **Anyone** at `/work/anyone/` (localized under `/{locale}/work/anyone/`).
- Public archive: **Celeste Browser**, **Know Computer** and **Payle** at `/work/archive/`.
- Ceilya and Noesia are not presented as founder projects or added to the
  portfolio. A dated founder note in the archive keeps the earlier rename
  historically accurate.
- The homepage, About and Work pages link to the public archive with minimal
  copy. Previous project names are not listed prominently.

## URL move

The earlier `/work/tominds/` and `/work/to-minds/` routes moved to
`/work/anyone/`. Permanent redirects in `public/_redirects` forward the old
paths and their localized and markdown equivalents to the new ones in one hop.
Canonicals, internal links, sitemaps, Markdown cards, OG images and metadata use
`/work/anyone/`.

## Structured data

The home page publishes `Person` (Mattia Ciuni, `jobTitle: "Founder & CEO of
Anyone"`, `worksFor` → Anyone) and `Organization` (Anyone, founder Mattia
Ciuni, slogan "Building intelligence. Staying human.", declared domain
`https://anyoneis.com`).

## History

Existing articles, notes and feedback posts keep their publication dates,
slugs, claims and historical wording. The earlier rename note
`Noesia is now Know Computer: a founder update` stays as published. Historical
facts are not rewritten.
