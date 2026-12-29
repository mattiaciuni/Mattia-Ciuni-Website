import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { site } from "@/lib/site";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";

const pageTitle = "Support | Mattia Ciuni Public Knowledge Plugin";
const description =
  "Support for the Mattia Ciuni public knowledge plugin and MCP server: functionality, troubleshooting, data sources, logs, retention and contact.";

export const metadata: Metadata = {
  title: "Support | Mattia Ciuni public knowledge plugin",
  description,
  alternates: { canonical: "/support/", languages: languageAlternates("/support/") },
  openGraph: {
    type: "website",
    url: "/support/",
    siteName: "Mattia Ciuni",
    title: pageTitle,
    description,
    images: socialImages("/og.png", "/support/").og,
  },
  twitter: { card: "summary_large_image", title: pageTitle, images: socialImages("/og.png", "/support/").twitter },
};

const endpoint = "https://mattiaciuni.com/mcp";
const email = site.email;

const sections: LegalSection[] = [
  {
    id: "what-it-does",
    title: "What the plugin does",
    content: (
      <>
        <p>
          The Mattia Ciuni plugin connects ChatGPT and other MCP-compatible clients to a public, read-only knowledge
          server at <code className="font-mono text-[13px]">{endpoint}</code>. It searches published articles, notes,
          feedback and profile pages, retrieves documents with citations, summarizes documented positions, explores
          the public knowledge graph and checks claims against published passages.
        </p>
        <p>
          Access is anonymous: no sign-in, no API key, no subscription and no payment. The plugin cannot send email,
          publish content, change the site or act on your behalf. It does not impersonate Mattia Ciuni and does not
          provide undocumented personal opinions.
        </p>
      </>
    ),
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    content: (
      <>
        <p>
          If the plugin does not connect, confirm that your client supports remote Streamable HTTP MCP servers and
          that the endpoint is exactly <code className="font-mono text-[13px]">{endpoint}</code> with no trailing
          slash. The server is stateless: there is no session to keep alive and no server-sent event stream to wait
          for.
        </p>
        <p>
          If a request is rejected, check that your client sends JSON-RPC 2.0 with the{" "}
          <code className="font-mono text-[13px]">application/json</code> content type. Requests are limited to 64 KB
          and to fair-use rate limits; a <code className="font-mono text-[13px]">429</code> response includes a{" "}
          <code className="font-mono text-[13px]">Retry-After</code> header.
        </p>
        <p>
          If a tool returns fewer results than expected, read the <code className="font-mono text-[13px]">meta</code>{" "}
          object: it reports the snapshot version, approximate token budget, truncation and pagination cursor. An{" "}
          <code className="font-mono text-[13px]">insufficient_evidence</code> or{" "}
          <code className="font-mono text-[13px]">related_but_inconclusive</code> result means the published corpus
          does not support the question; it is not an error.
        </p>
      </>
    ),
  },
  {
    id: "data-sources",
    title: "Published data sources",
    content: (
      <p>
        Tools return only public, published pages exported from mattiaciuni.com: articles, notes, public feedback,
        the about and work pages, and versioned public metadata. Scheduled, draft, private and administrative pages
        are excluded when the knowledge snapshot is generated. Every response carries the snapshot version and each
        document carries a canonical URL, publication date and content hash.
      </p>
    ),
  },
  {
    id: "query-processing",
    title: "Processing of MCP query parameters",
    content: (
      <p>
        Query text and tool arguments are processed transiently at the edge to produce a response. The server does
        not write queries to a database, does not create a profile and does not use them for advertising. Do not
        send personal, confidential or sensitive information in a query.
      </p>
    ),
  },
  {
    id: "logs-and-recipients",
    title: "Technical logs, recipients and retention",
    content: (
      <>
        <p>
          The MCP application does not keep its own server-side log of request content. Fair-use rate limiting uses
          an in-memory counter derived from the connection IP address inside the Cloudflare runtime; it resets after
          60 seconds and is not persisted. Hosting infrastructure is provided by Cloudflare, which processes
          standard request metadata under its own retention policy.
        </p>
        <p>
          No other recipient receives MCP request data. No data is sold, shared with advertisers or used for
          profiling. The full description is in the Privacy Policy.
        </p>
      </>
    ),
  },
  {
    id: "reporting",
    title: "Error reporting, corrections and privacy requests",
    content: (
      <>
        <p>
          For errors, write to{" "}
          <a href={`mailto:${email}`} className="article-underline">
            {email}
          </a>{" "}
          with the tool name, approximate time and the response you received. For corrections or takedown requests,
          name the page or document identifier and the change you are requesting; corrections are applied to the
          source page and propagate to the next published snapshot.
        </p>
        <p>
          For privacy requests, ask for access, correction or deletion of any data you believe was processed. I answer
          within 30 days. The same address reaches the publisher, Mattia Ciuni, Founder &amp; CEO of Anyone.
        </p>
      </>
    ),
  },
];

export default function SupportPage() {
  return (
    <LegalPage
      title="Support"
      intro="How the public knowledge plugin works, what to do when something fails, and how to reach a person."
      sections={sections}
    />
  );
}
