import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import { CopyButton } from "@/components/CopyButton";
import { SparqlConsole } from "@/components/SparqlConsole";
import { CodeBlock, IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const title = "SPARQL Endpoint | Mattia Ciuni";
const description = "Read-only SPARQL 1.1 query endpoint over the public knowledge graph, with resource limits, structured results and content negotiation.";

const card = socialImages("/og.png", "/sparql/");

export const metadata: Metadata = {
  title: "SPARQL",
  description,
  alternates: { canonical: "/sparql/", languages: languageAlternates("/sparql/") },
  openGraph: { type: "website", url: "/sparql/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

export default function SparqlPage() {
  return (
    <IntelligenceShell
      title="SPARQL"
      kicker="SPARQL 1.1 Query · read-only"
      intro="Query the public knowledge graph over HTTP. The endpoint supports a bounded, documented subset of SPARQL 1.1 Query and rejects every mutation, remote SERVICE call and unbounded traversal."
    >
      <Section id="endpoint" title="Endpoint">
        <div className="flex flex-wrap items-center gap-3 rounded border border-gray-300 bg-gray-50 p-4">
          <code className="min-w-0 flex-1 break-all font-mono text-sm">https://mattiaciuni.com/sparql</code>
          <CopyButton value="https://mattiaciuni.com/sparql" label="Copy endpoint" />
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge>GET + POST</StatusBadge>
          <StatusBadge>SELECT / ASK / CONSTRUCT / DESCRIBE</StatusBadge>
          <StatusBadge tone="neutral">No UPDATE</StatusBadge>
          <StatusBadge tone="neutral">No SERVICE</StatusBadge>
        </div>
        <p className="text-sm text-gray-1000">
          Result formats: SPARQL Results JSON, CSV, TSV, Turtle, N-Triples and JSON-LD through <code>Accept</code> or <code>?format=</code>. Limits: query length 8,000 characters, 60 triple patterns, 200 result rows and bounded scan work.
        </p>
      </Section>
      <Section id="console" title="Query console">
        <SparqlConsole />
      </Section>
      <Section id="api" title="Programmatic requests">
        <CodeBlock>{`curl -sS https://mattiaciuni.com/sparql \\
  -H 'Content-Type: application/sparql-query' \\
  -H 'Accept: application/sparql-results+json' \\
  --data 'SELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 5'`}</CodeBlock>
        <CodeBlock>{`curl -sS "https://mattiaciuni.com/sparql?query=ASK%20%7B%20%3Chttps%3A%2F%2Fmattiaciuni.com%2Fknowledge%2Fentity%2Fanyone%3E%20%3Fp%20%3Fo%20%7D"`}</CodeBlock>
        <p className="text-sm text-gray-1000">
          This implementation is a bounded subset, not a claim of complete SPARQL 1.1 compliance. Update operations, <code>SERVICE</code>, custom functions, property paths and named graphs are not implemented.
        </p>
      </Section>
    </IntelligenceShell>
  );
}
