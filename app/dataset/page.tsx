import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import Link from "next/link";
import { KnowledgeStatus } from "@/components/KnowledgeStatus";
import { IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const title = "Public Dataset | Mattia Ciuni";
const description = "Portable, versioned public dataset with JSONL, JSON, CSV metadata, JSON-LD, Turtle and N-Triples exports, checksums and manifest.";

const card = socialImages("/og.png", "/dataset/");

export const metadata: Metadata = {
  title: "Dataset",
  description,
  alternates: { canonical: "/dataset/", languages: languageAlternates("/dataset/") },
  openGraph: { type: "website", url: "/dataset/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

const files = [
  ["/dataset/manifest.json", "Machine-readable manifest: counts, checksums, sizes, license, provenance."],
  ["/dataset/documents.jsonl", "One JSON document per line with full public content and metadata."],
  ["/dataset/documents.json", "Complete document array."],
  ["/dataset/metadata.csv", "Tabular metadata for research workflows."],
  ["/dataset/entities.jsonl", "Knowledge graph entities."],
  ["/dataset/relationships.jsonl", "Relationships with deterministic provenance."],
  ["/dataset/graph.jsonld", "RDF graph in JSON-LD."],
  ["/dataset/graph.ttl", "RDF graph in Turtle."],
  ["/dataset/graph.nt", "RDF graph in N-Triples."],
  ["/dataset/identity.jsonld", "Semantic identity document."],
  ["/dataset/dataset-card.md", "Human-readable dataset card."],
];

export default function DatasetPage() {
  return (
    <IntelligenceShell
      title="Dataset"
      kicker="Portable · versioned · checksummed"
      intro="The authorized public knowledge corpus as portable, reproducible artifacts. Every release is generated atomically from the public export and carries content hashes, record counts and licensing information."
    >
      <Section id="snapshot" title="Current snapshot">
        <KnowledgeStatus />
        <div className="flex flex-wrap gap-2">
          <StatusBadge>Public retrieval allowed</StatusBadge>
          <StatusBadge tone="neutral">Redistribution not granted</StatusBadge>
          <StatusBadge tone="neutral">Training per site Content-Signal</StatusBadge>
        </div>
        <p className="text-sm text-gray-1000">
          Public read-only retrieval with attribution to Mattia Ciuni and the canonical URL is allowed. Redistribution of the standalone dataset is not granted. Training permissions follow the site Content-Signal declared in robots.txt. Unclear third-party content is excluded from unrestricted exports. Previously downloaded third-party copies cannot be remotely revoked.
        </p>
      </Section>

      <Section id="files" title="Files">
        <div className="space-y-2">
          {files.map(([href, description]) => (
            <div key={href} className="border-b border-gray-200 pb-2">
              <code className="font-mono text-xs text-gray-1200">{href}</code>
              <p className="text-sm text-gray-1000">{description}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-gray-1000">
          Incremental synchronization: use <Link href="/api/" className="article-underline">/api/v1/updates</Link> or the MCP <code>get_updates</code> tool with <code>since</code> and <code>cursor</code>. Removed items are returned as tombstones and must stay deleted downstream.
        </p>
      </Section>
    </IntelligenceShell>
  );
}
