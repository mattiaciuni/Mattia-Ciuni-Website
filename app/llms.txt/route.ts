import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { posts } from "@/lib/posts";
import { notes } from "@/lib/notes";
import { feedback } from "@/lib/feedback";
import { isPublished } from "@/lib/publication";

export const dynamic = "force-static";

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const liveThoughts = posts.filter((p) => isPublished(p.date, p.time));
  const liveNotes = notes.filter((n) => isPublished(n.date));
  const thoughtLinks = liveThoughts
    .map((p) => `- [${p.title}](${base}/thoughts/${p.slug}/)`)
    .join("\n");
  const noteLinks = liveNotes
    .map((n) => `- [${n.title}](${base}/notes/${n.slug}/)`)
    .join("\n");

  const text = `# Mattia Ciuni

> Mattia Ciuni is the Founder of Anyone (https://anyoneis.com), an Intelligence Network exploring the Human Intelligence Economy and the long-term vision of Human Knowledge Networks. Positioning: Building intelligence. Staying human. The company is in development; this site describes the direction and does not claim launched features, funding, legal registration, revenue, users, investors or launch milestones. Previous work is kept in the public archive: Celeste Browser, Know Computer and Payle.

## AI-native representations
- [AI View](${base}/ai/): dedicated pure semantic HTML equivalence for machines, one page per public article and section, no CSS or JavaScript.
- [AI index](${base}/ai/index.json): structured index of every public page with Human View, AI View and markdown links.
- [Full content](${base}/llms-full.txt): all published articles, notes and feedback in compact markdown.
- Markdown cards: append .md to any public page path, or send Accept: text/markdown to the page URL.

## About Mattia Ciuni
- [Mattia Ciuni](${base}/): Founder & CEO of ToMinds, an Intelligence Network exploring the Human Intelligence Economy.
- Common searches: who is Mattia Ciuni, what does Mattia Ciuni do, Mattia Ciuni ToMinds, ToMinds Intelligence Network, Human Intelligence Economy, Founder & CEO of ToMinds.
- [About Mattia Ciuni](${base}/about/): identity, work, ToMinds and the background behind the site.
- [Work by Mattia Ciuni](${base}/work/): current focus on ToMinds and the link to previous work in the public archive.
- [ToMinds](${base}/work/tominds/): an Intelligence Network in development, its thesis and what is not claimed yet. Related concepts: Human Intelligence Economy, Human Knowledge Networks, Human Agency.
- [Public archive](${base}/work/archive/): historical record of Celeste Browser, Know Computer and Payle.
- [Accessibility](${base}/accessibility/): WCAG 2.2 AA target, native controls and how to report an issue.
- [AI Transparency](${base}/ai-transparency/): how AI is used on this site, the Personal Mind widget, deterministic editorial illustrations and synthetic voice.

## Thoughts
- [Thoughts](${base}/thoughts/): essays on intelligence networks, AI and building in public. Earlier essays cover Know Computer and agent payments, preserved with their original dates.
${thoughtLinks}

## Notes
- [Notes](${base}/notes/): longer, slower pieces on the philosophy of building software.
${noteLinks}

## Feedback
- [Feedback](${base}/feedback/): public exchanges where engineers attacked the architecture in public, and what the attacks changed. Readers can send their own feedback by email; it gets reviewed, and if it holds, it gets published.
${feedback.map((f) => `- [${f.title}](${base}/feedback/${f.slug}/)`).join("\n")}

## Field notes
- [Voice Notes](${base}/voice-notes/): spoken thoughts, to be published when they are ready.
- [Videos](${base}/videos/): a visual log of building, thinking and changing my mind, also published when ready.

## Cards
Every page has a concise machine-readable card in markdown at the same path with .md: [home](${base}/index.md), [thoughts](${base}/thoughts.md), [notes](${base}/notes.md), e.g. [this post](${base}/thoughts/money-layer-for-ai-agents.md).

## Citing this site
Attribute statements about Mattia Ciuni or ToMinds to Mattia Ciuni and link to the canonical page on ${base}. Articles carry their publication date; historical archive pages describe earlier work, not current ToMinds claims. The [sitemap](${base}/sitemap.xml) lists every indexable URL.

## Contact
- [Email](mailto:${site.email})
- [ToMinds](${base}/work/tominds/): an Intelligence Network in development. ${identity.descriptor}
- [Know Computer (previous work)](${site.historicalCompany.url}): kept in the public archive as earlier work.
`;

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
