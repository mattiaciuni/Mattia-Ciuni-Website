# Identity migration — Founder & CEO of ToMinds

The founder approved the definitive identity on 27 December 2026. This record
lists what changed and what must not be claimed.

## Identity

- Name: **Mattia Ciuni**
- Role: **Founder & CEO of ToMinds** (localized: Founder e CEO di ToMinds / Founder & CEO de ToMinds / Founder & CEO von ToMinds)
- Brand spelling: **ToMinds**, one word, capital T and M. Write it never as two spaced words, never with lowercase initials.
- Positioning line: **Building intelligence. Staying human.**
- ToMinds is an Intelligence Network. It is not a traditional social network, an ordinary chatbot or just another AI assistant.

The source of truth is `lib/identity.ts`. `lib/site.ts` declares the route paths
and `scripts/check-brand.mjs` enforces the spelling and retired claims.

## Not claimed

No funding, incorporation details, legal registration, revenue, users,
investors, partnerships or launch milestones are claimed. ToMinds is in
development. No ToMinds domain is verified or linked; the only canonical host
is `mattiaciuni.com`. The contact address remains `m@knowcomputer.com` until an
approved replacement exists.

## Public Work Archive

- Current work: **ToMinds** at `/work/tominds/` (localized under `/{locale}/work/tominds/`).
- Public archive: **Celeste Browser**, **Know Computer** and **Payle** at `/work/archive/`.
- Ceilya and Noesia are not presented as founder projects or added to the
  portfolio. A dated founder note in the archive keeps the earlier rename
  historically accurate.
- The homepage, About and Work pages link to the public archive with minimal
  copy. Previous project names are not listed prominently.

## URL move

The earlier `/work/to-minds/` route moved to `/work/tominds/` before any
production deploy of that branch. Permanent redirects in `public/_redirects`
forward the old path and its localized equivalents to the new one. Canonicals,
internal links, sitemaps, Markdown cards, OG images and metadata use
`/work/tominds/`.

## Structured data

The home page publishes `Person` (Mattia Ciuni, `jobTitle: "Founder & CEO of
ToMinds"`, `worksFor` → ToMinds) and `Organization` (ToMinds, founder Mattia
Ciuni, slogan "Building intelligence. Staying human."). The Organization has no
external `url` because no ToMinds domain is verified.

## History

Existing articles, notes and feedback posts keep their publication dates,
slugs, claims and historical wording. The earlier rename note
`Noesia is now Know Computer: a founder update` stays as published. Historical
facts are not rewritten.
