import { canonicalProfileImageUrl } from "@/lib/identity-registry";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { site } from "@/lib/site";
import { posts } from "@/lib/posts";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

// La card di questa sezione, dichiarata come su tutte le altre pagine: misure,
// tipo e alt compresi (un'anteprima non indovina niente da sola).
const pageTitle = "Thoughts on intelligence networks and AI | Mattia Ciuni";
const card = socialImages("/thoughts/og.png", "Thoughts | Mattia Ciuni");

export const metadata: Metadata = {
  title: "Thoughts on intelligence networks and AI",
  description:
    "Thoughts by Mattia Ciuni on Anyone, intelligence networks, AI and building in public. Earlier essays cover Know Computer and agent payments.",
  alternates: {
    canonical: "/thoughts/",
    types: { "text/markdown": "/thoughts.md" },
    languages: languageAlternates("/thoughts/"),
  },
  openGraph: {
    type: "website",
    url: "/thoughts/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description:
      "Thoughts by Mattia Ciuni on Anyone, intelligence networks, AI and building in public.",
    images: card.og,
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description:
      "Thoughts by Mattia Ciuni on Anyone, intelligence networks, AI and building in public.",
    images: card.twitter,
  },
};

const listJsonLd = {
  "@context": "https://schema.org",
  "@type": "Blog",
  name: "Mattia Ciuni | Thoughts",
  url: `${site.url.replace(/\/$/, "")}/thoughts/`,
  author: { "@type": "Person", "@id": `${site.url}#mattia-ciuni`, name: "Mattia Ciuni", url: site.url, image: canonicalProfileImageUrl },
};

const clusters: Array<{ name: string; blurb: string; slugs: string[]; links?: Array<{ href: string; label: string }> }> = [
  {
    name: "AI Agent Security",
    blurb: "Permission boundaries, least privilege and the authorization path.",
    slugs: ["what-should-an-ai-agent-be-allowed-to-do", "least-privilege-for-ai-agents", "why-ai-agents-need-permission-systems", "no-llm-in-the-authorization-path"],
  },
  {
    name: "Agent Authorization and Permissions",
    blurb: "Mandates, policy engines, records and deterministic authorization.",
    slugs: ["the-authorization-layer-for-autonomous-agents", "deterministic-authorization-for-ai-agents", "what-an-agent-authorization-record-should-contain", "the-mandate-has-to-be-written-before-the-agent-runs", "designing-an-agent-policy-engine"],
  },
  {
    name: "Agent Revocation",
    blurb: "Stopping an agent mid-flight, expiry and the latency that matters.",
    slugs: ["revocation-how-to-stop-an-agent-mid-flight", "why-autonomous-purchasing-needs-a-control-layer", "what-it-means-to-give-an-ai-agent-a-budget"],
  },
  {
    name: "Agentic Commerce",
    blurb: "Liability, audit trails, checkout and the interface for agent payments.",
    slugs: ["who-is-responsible-when-an-ai-agent-buys-the-wrong-thing", "the-credit-card-is-the-wrong-interface-for-ai-agents", "why-ai-agents-keep-stopping-at-checkout", "why-agent-payments-need-an-append-only-audit-trail", "an-ai-agent-should-never-have-your-credit-card"],
  },
  {
    name: "Human Intelligence",
    blurb: "Knowledge, judgment, access and what remains valuable with AI.",
    slugs: ["why-human-knowledge-deserves-economic-value", "the-case-for-universal-access-to-intelligence", "why-connection-is-not-the-same-as-understanding", "what-human-work-remains-valuable-with-ai"],
  },
  {
    name: "Intelligence Networks",
    blurb: "Architecture, provenance, interfaces and discovery without a feed.",
    slugs: ["what-an-intelligence-network-actually-means", "a-network-without-a-conventional-feed", "the-infrastructure-humanity-is-missing", "the-limits-of-search-as-a-knowledge-interface"],
  },
  {
    name: "Human Intelligence Economy",
    blurb: "Verified outcomes, attention and an economy built on useful contribution.",
    slugs: ["the-human-intelligence-economy", "what-comes-after-the-creator-economy", "how-verified-outcomes-could-shape-pricing", "beyond-the-attention-economy"],
  },
  {
    name: "AI Infrastructure and MCP",
    blurb: "Machine discovery for the public knowledge layer.",
    slugs: ["why-im-building-knowcomputer"],
    links: [
      { href: "/mcp/", label: "MCP server" },
      { href: "/graph/", label: "Knowledge graph" },
      { href: "/api/", label: "REST API" },
    ],
  },
];

const postBySlug = new Map(posts.map((post) => [post.slug, post]));

export default function BlogIndex() {
  return (
    <main
      id="content"
      className="mx-auto w-full min-w-0 max-w-[692px] overflow-x-clip px-6 py-12 leading-relaxed sm:py-24"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listJsonLd) }}
      />
      <header className="mb-16 flex min-w-0 items-center justify-between sm:mb-24">
        <div className="flex items-center gap-4">
          <HistoryBackButton fallbackLabel="Go back" />
          <span className="text-sm text-gray-1000">Thoughts</span>
        </div>
      </header>

      <div className="mb-16 sm:mb-24">
        <h1 className="mb-5 scroll-mt-20 font-serif text-3xl font-semibold leading-tight text-gray-1200 sm:text-4xl">
          Thoughts
        </h1>
        <p className="m-0 max-w-[600px] text-text-paragraph">
          Essays on intelligence networks, AI and building in public. I write
          them for myself and publish them by default.
        </p>
      </div>

      <section aria-labelledby="research-clusters" className="mb-16 border-t border-gray-300 pt-10 sm:mb-24">
        <h2 id="research-clusters" className="mb-2 font-serif text-2xl font-semibold text-gray-1200">
          Research clusters
        </h2>
        <p className="mb-6 max-w-[600px] text-text-paragraph">
          Follow a topic through its cornerstone articles and connected work.
        </p>
        <div className="grid gap-8 sm:grid-cols-2">
          {clusters.map((cluster) => {
            const clusterPosts = cluster.slugs
              .map((slug) => postBySlug.get(slug))
              .filter((post): post is NonNullable<typeof post> => Boolean(post));
            return (
              <div key={cluster.name}>
                <h3 className="mb-1 font-serif text-lg font-semibold text-gray-1200">{cluster.name}</h3>
                <p className="mb-3 text-sm text-gray-1000">{cluster.blurb}</p>
                <ul className="m-0 list-none space-y-2 p-0 text-sm">
                  {clusterPosts.map((post) => (
                    <li key={post.slug}>
                      <Link href={`/thoughts/${post.slug}/`} className="article-underline">
                        {post.seoTitle ?? post.title}
                      </Link>
                    </li>
                  ))}
                  {cluster.links?.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="article-underline">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <ul className="m-0 list-none divide-y divide-gray-300 p-0">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/thoughts/${p.slug}/`}
              className="group flex min-w-0 flex-col items-start gap-1.5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
            >
              <span className="min-w-0 break-words font-serif font-semibold [overflow-wrap:anywhere]">{p.title}</span>
              <span className="flex min-w-0 max-w-full items-center gap-2 break-words text-sm text-gray-1000 sm:whitespace-nowrap sm:text-base">
                {p.category} · {p.date}
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <nav aria-label="Notes" className="mt-16 border-t border-gray-300">
        <Link
          href="/notes/"
          className="group flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5 py-3.5"
        >
          <span className="text-gray-1000">Longer pieces</span>
          <span className="flex items-center gap-2 font-medium">
            Notes
            <ChevronRight className="h-4 w-4" />
          </span>
        </Link>
      </nav>
    </main>
  );
}