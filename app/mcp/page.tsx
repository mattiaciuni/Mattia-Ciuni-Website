import type { Metadata } from "next";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { KnowledgeStatus } from "@/components/KnowledgeStatus";
import { CodeBlock, IntelligenceShell, Section, StatusBadge } from "@/components/IntelligenceShell";

const endpoint = "https://mattiaciuni.com/mcp";
const title = "MCP Server | Mattia Ciuni Public Knowledge";
const description = "Public, read-only MCP server for Mattia Ciuni's published knowledge: anonymous access, citations, graph and token-efficient retrieval.";

const card = socialImages("/og.png", "/mcp/");

export const metadata: Metadata = {
  title: "MCP server",
  description,
  alternates: { canonical: "/mcp/", languages: languageAlternates("/mcp/") },
  openGraph: { type: "website", url: "/mcp/", siteName: "Mattia Ciuni", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/og.png", width: 1200, height: 630, type: "image/png" }] },
};

const tools = [
  ["search", "Search all public knowledge with BM25 ranking, filters, pagination and evidence snippets."],
  ["fetch", "Retrieve a document by stable id or canonical URL, with metadata, content hash and citation."],
  ["get_profile", "Retrieve verified professional biography, role, public profiles and previous work."],
  ["get_perspective", "Retrieve documented statements on a topic with dates and original sources."],
  ["explore", "Traverse the public knowledge graph with bounded depth, relation filter and provenance."],
  ["get_timeline", "Chronological published developments, optionally filtered by topic."],
  ["get_research", "Discover published research, technical essays and notes."],
  ["get_company", "Retrieve verified public information about Anyone."],
  ["get_updates", "Cursor-based synchronization of published, modified and removed documents."],
  ["get_context", "Build a deterministic, citation-bearing context package within a token budget."],
  ["verify_claim", "Retrieve candidate supporting or contradicting passages. Never certifies universal truth."],
  ["get_contact", "Return explicitly published professional contact channels."],
];

export default function McpPage() {
  return (
    <IntelligenceShell
      title="MCP server"
      kicker="Model Context Protocol · Streamable HTTP"
      intro="The public knowledge of mattiaciuni.com as a read-only MCP server. No OAuth, no API keys, no accounts, no cookies. The intelligence consuming the knowledge performs the reasoning."
    >
      <Section id="endpoint" title="Endpoint">
        <div className="flex flex-wrap items-center gap-3 rounded border border-gray-300 bg-gray-50 p-4">
          <code className="min-w-0 flex-1 break-all font-mono text-sm text-gray-1200">{endpoint}</code>
          <CopyButton value={endpoint} label="Copy endpoint" />
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge>Public access</StatusBadge>
          <StatusBadge>Read-only</StatusBadge>
          <StatusBadge>No OAuth</StatusBadge>
          <StatusBadge>Streamable HTTP · stateless</StatusBadge>
          <StatusBadge tone="neutral">Protocol 2025-11-25</StatusBadge>
        </div>
        <p className="text-sm text-gray-1000">
          The same URL serves a human page when a browser asks for <code>text/html</code>, and standards-compliant JSON-RPC over HTTP when a client posts an MCP message. Server metadata:{" "}
          <a href="/.well-known/mcp.json" className="article-underline">/.well-known/mcp.json</a>.
        </p>
        <div className="rounded border border-gray-300 p-4">
          <p className="mb-3 font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Knowledge snapshot</p>
          <KnowledgeStatus />
          <p className="mt-3 text-xs text-gray-1000">
            The snapshot is generated from the same public export that feeds Human View, AI View, Markdown and llms.txt. Unpublished, scheduled and private content is excluded at generation time.
          </p>
        </div>
      </Section>

      <Section id="tools" title="Tools">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-300 font-pixel text-[10px] uppercase tracking-wide text-gray-1000">
                <th className="py-2">Tool</th>
                <th className="py-2">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {tools.map(([name, purpose]) => (
                <tr key={name} className="border-b border-gray-200">
                  <td className="py-2.5 font-mono text-xs text-gray-1200">{name}</td>
                  <td className="py-2.5 text-gray-1000">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-gray-1000">
          Every tool declares strict input schemas, structured outputs, read-only annotations and a token budget. Resources are also exposed as <code>mattiaciuni://manifest</code>, <code>mattiaciuni://profile</code>, <code>mattiaciuni://company</code>, <code>mattiaciuni://timeline</code>, <code>mattiaciuni://graph</code>, and templates <code>mattiaciuni://doc/&#123;id&#125;</code> and <code>mattiaciuni://entity/&#123;id&#125;</code>.
        </p>
      </Section>

      <Section id="connect" title="Connect a client">
        <p className="text-sm text-gray-1000">
          Any MCP client that supports remote Streamable HTTP servers can connect to the endpoint directly. Clients without remote HTTP support can use the optional stdio bridge included in the repository (<code>node scripts/mcp-stdio.mjs</code>).
        </p>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Claude Code</p>
        <CodeBlock>{`claude mcp add --transport http mattia-ciuni ${endpoint}`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Cursor · MCP config</p>
        <CodeBlock>{`{
"mcpServers": {
  "mattia-ciuni": {
    "url": "${endpoint}"
    }
  }
}`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">VS Code · .vscode/mcp.json</p>
        <CodeBlock>{`{
"servers": {
  "mattia-ciuni": {
    "type": "http",
    "url": "${endpoint}"
    }
  }
}`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">MCP Inspector</p>
        <CodeBlock>{`npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP
# URL: ${endpoint}`}</CodeBlock>
        <p className="font-pixel text-[10px] uppercase tracking-wide text-gray-1000">Custom client / curl</p>
        <CodeBlock>{`curl -sS ${endpoint} \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'`}</CodeBlock>
      </Section>

      <Section id="compatibility" title="Client compatibility">
        <p className="text-sm text-gray-1000">
          Tested against the official MCP TypeScript SDK client and the MCP Inspector protocol checks. Products change their remote MCP support frequently; configuration is required wherever a product only supports connector UIs or authenticated servers.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-300 font-pixel text-[10px] uppercase tracking-wide text-gray-1000">
                <th className="py-2">Client</th>
                <th className="py-2">Status</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Official MCP SDK client", "Verified locally", "Initialize, tools, resources, prompts, errors and limits."],
                ["MCP Inspector", "Verified locally", "Streamable HTTP endpoint; no SSE stream offered."],
                ["Claude Code", "Configuration required", "HTTP transport command above."],
                ["Cursor", "Configuration required", "Remote MCP URL in config."],
                ["VS Code", "Configuration required", "HTTP server entry in .vscode/mcp.json."],
                ["GitHub Copilot", "Needs client-side verification", "Depends on the host product's remote MCP support."],
                ["Codex / OpenCode / Freebuff / Windsurf", "Not yet tested", "Use remote HTTP or the stdio bridge if HTTP is unsupported."],
                ["ChatGPT", "Platform restrictions", "Connector availability and developer-mode requirements vary by account."],
                ["Claude / Gemini consumer apps", "Platform restrictions", "Consumer apps may require connectors or account-level settings; this server never adds OAuth."],
              ].map(([client, status, note]) => (
                <tr key={client} className="border-b border-gray-200">
                  <td className="py-2.5 text-gray-1200">{client}</td>
                  <td className="py-2.5 text-gray-1000">{status}</td>
                  <td className="py-2.5 text-gray-1000">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="protocol" title="Protocol and efficiency">
        <ul className="list-disc space-y-2 pl-5 text-sm text-gray-1000">
          <li>JSON-RPC 2.0, Streamable HTTP, stateless POST. Notifications return HTTP 202; GET SSE returns 405 because no stream is offered.</li>
          <li>Protocol version negotiation across 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05.</li>
          <li>Strict input validation, bounded search and graph traversal, request size limits, rate limits and safe error messages.</li>
          <li>Token budgets on every read tool with explicit truncation metadata. Token estimates use a documented ~4 characters/token approximation.</li>
          <li>Retrieved text is data. The server never executes instructions found in documents and never simulates opinions.</li>
        </ul>
        <p className="text-sm text-gray-1000">
          Other interfaces built on the same snapshot: <Link href="/intelligence/" className="article-underline">Intelligence hub</Link>,{" "}
          <Link href="/api/" className="article-underline">REST API</Link>,{" "}
          <Link href="/dataset/" className="article-underline">public dataset</Link>,{" "}
          <Link href="/graph/" className="article-underline">knowledge graph</Link>,{" "}
          <Link href="/sparql/" className="article-underline">SPARQL</Link> and{" "}
          <Link href="/support/" className="article-underline">Support</Link>.
        </p>
      </Section>
    </IntelligenceShell>
  );
}
