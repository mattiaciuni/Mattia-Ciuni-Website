import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import Link from "next/link";
import { GraphExplorer } from "@/components/GraphExplorer";
import { IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const title = "Knowledge Graph | Mattia Ciuni";
const description = "Deterministic, versioned graph of Mattia Ciuni's public knowledge: entities, provenance and machine-readable JSON-LD, Turtle and N-Triples.";

const card = socialImages("/og.png", "/graph/");

export const metadata: Metadata = {
  title: "Knowledge graph",
  description,
  alternates: { canonical: "/graph/", languages: languageAlternates("/graph/") },
  openGraph: { type: "website", url: "/graph/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

export default function GraphPage() {
  return (
    <IntelligenceShell
      title="Knowledge graph"
      kicker="Deterministic · versioned · queryable"
      intro="People, companies, concepts, technologies and documents connected only by documented content or explicit deterministic rules. No relationship is invented to make the graph look richer."
    >
      <Section id="explore" title="Accessible explorer">
        <GraphExplorer />
        <p className="text-xs text-gray-1000">
          This explorer is a text-based alternative to a visual graph. It loads the same static JSON that machines read, and the graph itself has no runtime dependency on this page.
        </p>
      </Section>
      <Section id="formats" title="Machine formats">
        <div className="flex flex-wrap gap-2">
          <StatusBadge>JSON-LD</StatusBadge>
          <StatusBadge>Turtle</StatusBadge>
          <StatusBadge>N-Triples</StatusBadge>
          <StatusBadge>SPARQL</StatusBadge>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li><code>/graph.jsonld</code> — full graph in JSON-LD</li>
          <li><code>/graph.ttl</code> — full graph in Turtle</li>
          <li><code>/graph.nt</code> — full graph in N-Triples</li>
          <li><a href="/knowledge/graph.json" className="article-underline">/knowledge/graph.json</a> — entities, relationships, triples and provenance</li>
          <li><Link href="/sparql/" className="article-underline">/sparql/</Link> — read-only SPARQL 1.1 query endpoint</li>
        </ul>
      </Section>
    </IntelligenceShell>
  );
}
