import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { posts } from "@/lib/posts";
import { notes } from "@/lib/notes";
import { feedback } from "@/lib/feedback";

export const dynamic = "force-static";

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const thoughtLinks = posts
    .map((p) => `- [${p.title}](${base}/thoughts/${p.slug}/)`)
    .join("\n");
  const noteLinks = notes
    .map((n) => `- [${n.title}](${base}/notes/${n.slug}/)`)
    .join("\n");

  const text = `# Mattia Ciuni

> Mattia Ciuni is an Italian founder building To Minds, an Intelligence Network exploring the Human Intelligence Economy. To Minds is in development; this site describes the direction and does not claim launched features. Earlier work includes Celeste, Payle, Ceilya, Noesia and Know Computer, preserved in the public work archive. This personal site answers who Mattia Ciuni is and what Mattia Ciuni does: building an Intelligence Network around human knowledge, consent and verified economic participation.

## About Mattia Ciuni
- [Mattia Ciuni](${base}/): founder building To Minds, an Intelligence Network exploring the Human Intelligence Economy.
- Common searches: who is Mattia Ciuni, what does Mattia Ciuni do, Mattia Ciuni To Minds, To Minds Intelligence Network, Human Intelligence Economy.

## Home
- [Home](${base}/): bio, principles, now, projects, thoughts and notes.
- [About Mattia Ciuni](${base}/about/): identity, work, To Minds and the background behind the site.
- [Work by Mattia Ciuni](${base}/work/): current focus on To Minds and the earlier projects kept in the archive.
- [To Minds](${base}/work/to-minds/): an Intelligence Network in development, its thesis and what is not claimed yet.
- [Work archive](${base}/work/archive/): historical record of Celeste, Payle, Ceilya, Noesia and Know Computer.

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

## Contact
- [Email](mailto:${site.email})
- [To Minds](${base}/work/to-minds/): an Intelligence Network in development. ${identity.descriptor}
- [Know Computer (earlier project)](${site.historicalCompany.url}): a personal context layer for the AI era, part of the work archive.
`;

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
