import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { CodeBlock, IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const title = "Public REST API | Mattia Ciuni";
const description = "Versioned read-only REST API for Mattia Ciuni's public knowledge: anonymous, cursor-paginated, ETag-aware and documented with OpenAPI.";

const card = socialImages("/og.png", "/api/");

export const metadata: Metadata = {
  title: "REST API",
  description,
  alternates: { canonical: "/api/", languages: languageAlternates("/api/") },
  openGraph: { type: "website", url: "/api/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

const endpoints = [
  ["GET /api/v1/profile", "Verified professional profile and public links."],
  ["GET /api/v1/search?q=", "BM25 search across public knowledge."],
  ["GET /api/v1/articles", "Published articles, paginated."],
  ["GET /api/v1/articles/{id}", "One article with full content and citation."],
  ["GET /api/v1/notes", "Published notes."],
  ["GET /api/v1/research", "Published research, technical essays and notes."],
  ["GET /api/v1/perspectives?topic=", "Documented statements on a topic with dates."],
  ["GET /api/v1/entities", "Entities in the public knowledge graph."],
  ["GET /api/v1/entities/{id}", "One entity and its documented relationships."],
  ["GET /api/v1/relationships", "Documented graph relationships with provenance."],
  ["GET /api/v1/explore?entity=", "Bounded graph traversal."],
  ["GET /api/v1/timeline", "Chronological published developments."],
  ["GET /api/v1/company", "Verified public information about Anyone."],
  ["GET /api/v1/context?topic=", "Deterministic context package within a token budget."],
  ["GET /api/v1/updates?since=", "Published, modified and removed knowledge."],
  ["GET /api/v1/manifest", "Knowledge manifest and snapshot metadata."],
  ["GET /api/v1/datasets", "Public dataset manifest."],
  ["GET /api/v1/graph", "Knowledge graph metadata and formats."],
  ["GET /api/v1/health", "Service status and snapshot version."],
];

export default function ApiPage() {
  return (
    <IntelligenceShell
      title="REST API"
      kicker="OpenAPI · /api/v1"
      intro="A universal developer interface independent of MCP and A2A. Read-only, anonymous, versioned and generated from the same canonical knowledge snapshot."
    >
      <Section id="base" title="Base URL">
        <div className="flex flex-wrap items-center gap-3 rounded border border-gray-300 bg-gray-50 p-4">
          <code className="min-w-0 flex-1 break-all font-mono text-sm">https://mattiaciuni.com/api/v1</code>
          <CopyButton value="https://mattiaciuni.com/api/v1" label="Copy base URL" />
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge>GET only</StatusBadge>
          <StatusBadge>Anonymous</StatusBadge>
          <StatusBadge>ETag + conditional requests</StatusBadge>
          <StatusBadge tone="neutral">Cursor pagination</StatusBadge>
        </div>
        <p className="text-sm text-gray-1000">
          Machine-readable contract: <Link href="/openapi.json" className="article-underline">/openapi.json</Link>. Every response is UTF-8 JSON with consistent error envelopes, CORS and rate-limit headers.
        </p>
      </Section>

      <Section id="endpoints" title="Endpoints">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {endpoints.map(([route, description]) => (
                <tr key={route} className="border-b border-gray-200">
                  <td className="py-2.5 font-mono text-xs text-gray-1200">{route}</td>
                  <td className="py-2.5 text-gray-1000">{description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="examples" title="Examples">
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">curl</p>
        <CodeBlock>{`curl -sS "https://mattiaciuni.com/api/v1/search?q=deterministic%20authorization&limit=5"`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">TypeScript / JavaScript</p>
        <CodeBlock>{`const res = await fetch(
"https://mattiaciuni.com/api/v1/context?topic=agent%20authorization&max_tokens=1200"
);
const context = await res.json();`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Python</p>
        <CodeBlock>{`import requests

r = requests.get(
  "https://mattiaciuni.com/api/v1/profile",
    headers={"Accept": "application/json"},
    timeout=10,
)
profile = r.json()`}</CodeBlock>
      </Section>

      <Section id="errors" title="Errors and pagination">
        <p className="text-sm text-gray-1000">
          Errors return <code>{"{ \"error\": { \"code\", \"message\" } }"}</code> with HTTP 400, 404, 429 or 500. List endpoints return <code>items</code>, <code>total</code> and <code>next_cursor</code>; pass the cursor back as <code>?cursor=</code>. Conditional requests use ETags tied to the knowledge snapshot version and request URL.
        </p>
      </Section>
    </IntelligenceShell>
  );
}
