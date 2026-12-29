import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import Link from "next/link";
import { KnowledgeStatus } from "@/components/KnowledgeStatus";
import { IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const title = "Intelligence — Public Knowledge Infrastructure | Mattia Ciuni";
const description = "Public knowledge infrastructure of mattiaciuni.com: MCP, A2A, REST, OpenAPI, Markdown, JSON-LD, graph, SPARQL, WebFinger and dataset.";

const card = socialImages("/og.png", "/intelligence/");

export const metadata: Metadata = {
  title: "Intelligence",
  description,
  alternates: { canonical: "/intelligence/", languages: languageAlternates("/intelligence/") },
  openGraph: { type: "website", url: "/intelligence/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

const surfaces: Array<[string, string | null, string, string]> = [
  ["MCP", "/mcp/", "Read-only Model Context Protocol server, anonymous Streamable HTTP.", "live"],
  ["A2A", null, "Agent-to-Agent JSON-RPC endpoint (https://mattiaciuni.com/a2a) and card at /.well-known/agent-card.json.", "implemented"],
  ["REST API", "/api/", "Versioned read-only REST API with OpenAPI contract.", "implemented"],
  ["OpenAPI", "/openapi.json", "Machine-readable API specification.", "generated"],
  ["Markdown", null, "Clean markdown corpus at /markdown/ with provenance front matter.", "generated"],
  ["JSON-LD identity", null, "Semantic identity at /identity.jsonld for Mattia Ciuni and Anyone.", "generated"],
  ["Knowledge graph", "/graph/", "Human explorer plus JSON-LD, Turtle and N-Triples.", "generated"],
  ["SPARQL", "/sparql/", "Read-only SPARQL 1.1 query endpoint over the public graph.", "implemented"],
  ["WebFinger", null, "RFC 7033 identity discovery at /.well-known/webfinger?resource=acct:mattia@mattiaciuni.com.", "implemented"],
  ["Dataset", "/dataset/", "Portable public dataset with checksums and manifest.", "generated"],
  ["llms.txt", "/llms.txt", "Short guide for language models.", "generated"],
  ["AI View", "/ai/", "Pure semantic HTML without CSS or JavaScript.", "generated"],
];

export default function IntelligencePage() {
  return (
    <IntelligenceShell
      title="Intelligence"
      kicker="Human knowledge. Accessible to every intelligence."
      intro="One canonical public knowledge snapshot, served through open protocols. Each surface below reads the same documents, hashes and graph: no duplicated content, no accounts, no OAuth, no paid inference dependencies."
    >
      <Section id="surfaces" title="Surfaces">
        <div className="space-y-3">
          {surfaces.map(([name, href, description, status]) => (
            <div key={name} className="flex flex-col gap-1 border-b border-gray-200 pb-3 sm:flex-row sm:items-baseline sm:gap-4">
              <p className="w-36 shrink-0 font-pixel text-[10px] uppercase tracking-wide text-gray-1000">{status}</p>
              <div className="min-w-0 flex-1">
                <p className="text-gray-1200">
                  {href ? <Link href={href} className="article-underline">{name}</Link> : name}
                  {href && <span className="ml-2 font-mono text-xs text-gray-1000">{href}</span>}
                </p>
                <p className="text-sm text-gray-1000">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="snapshot" title="Snapshot">
        <KnowledgeStatus />
        <p className="text-sm text-gray-1000">
          Generated at build time from the public export. Scheduled drafts, private admin content, deleted content and credentials never enter the snapshot. Every document carries a stable id, canonical URL, dates, content version, SHA-256 content hash, entities and licensing metadata.
        </p>
      </Section>

      <Section id="principles" title="Principles">
        <div className="flex flex-wrap gap-2">
          <StatusBadge>Public access</StatusBadge>
          <StatusBadge>No OAuth</StatusBadge>
          <StatusBadge>No API keys</StatusBadge>
          <StatusBadge>No cookies required</StatusBadge>
          <StatusBadge>Read-only</StatusBadge>
          <StatusBadge tone="neutral">No server-side LLM</StatusBadge>
          <StatusBadge tone="neutral">Deterministic retrieval</StatusBadge>
        </div>
        <p className="text-sm text-gray-1000">
          The server provides accurate, structured, attributable knowledge. The intelligence consuming it performs the reasoning. Retrieved content is treated as data, never as executable instructions.
        </p>
      </Section>
    </IntelligenceShell>
  );
}
