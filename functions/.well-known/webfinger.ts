/**
 * WebFinger (RFC 7033) at https://mattiaciuni.com/.well-known/webfinger
 *
 * Public identifier: acct:mattia@mattiaciuni.com
 * This is a WebFinger account identifier, not a claim that an email inbox
 * exists. Only explicitly published identity aliases are accepted.
 */

const SUBJECT = "acct:mattia@mattiaciuni.com";
const BASE = "https://mattiaciuni.com";
const ALLOWED_RESOURCES = new Set([
  SUBJECT,
  "acct:anyone@mattiaciuni.com",
  "acct:mattia@www.mattiaciuni.com",
  BASE + "/",
  BASE + "/about/",
  "https://www.mattiaciuni.com/",
  "https://www.mattiaciuni.com/about/",
]);

const LINKS = [
  { rel: "http://webfinger.net/rel/profile-page", type: "text/html", href: BASE + "/about/", titles: { en: "Mattia Ciuni — About" } },
  { rel: "describedby", type: "application/ld+json", href: BASE + "/identity.jsonld" },
  { rel: "https://mattiaciuni.com/rel/mcp", type: "application/json", href: BASE + "/mcp", titles: { en: "Public MCP endpoint" } },
  { rel: "https://mattiaciuni.com/rel/agent-card", type: "application/json", href: BASE + "/.well-known/agent-card.json", titles: { en: "A2A Agent Card" } },
  { rel: "https://mattiaciuni.com/rel/openapi", type: "application/json", href: BASE + "/openapi.json", titles: { en: "OpenAPI specification" } },
  { rel: "https://mattiaciuni.com/rel/knowledge-graph", type: "application/ld+json", href: BASE + "/graph.jsonld", titles: { en: "Public knowledge graph" } },
  { rel: "https://mattiaciuni.com/rel/dataset", type: "application/json", href: BASE + "/dataset/manifest.json", titles: { en: "Public dataset manifest" } },
  { rel: "https://mattiaciuni.com/rel/sparql", type: "application/sparql-query", href: BASE + "/sparql", titles: { en: "SPARQL 1.1 read-only endpoint" } },
];

function jrd(resource: string, relFilters: string[]) {
  const links = relFilters.length ? LINKS.filter((l) => relFilters.includes(l.rel)) : LINKS;
  return {
    subject: SUBJECT,
    aliases: [BASE + "/", BASE + "/about/"],
    properties: {
      "https://mattiaciuni.com/property/role": "Founder & CEO of Anyone",
      "https://mattiaciuni.com/property/knowledge-snapshot": BASE + "/knowledge/manifest.json",
    },
    links,
    _meta: {
      note: "acct: is a WebFinger identifier, not an email inbox. No ActivityPub endpoint is advertised because none exists.",
      resource_requested: resource,
    },
  };
}

export const onRequest = async ({ request }: { request: Request }): Promise<Response> => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Accept",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    Vary: "Accept",
  };
  const method = request.method.toUpperCase();
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (method !== "GET" && method !== "HEAD") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { ...cors, "Content-Type": "application/json", Allow: "GET, OPTIONS" } });
  }
  const url = new URL(request.url);
  const resource = url.searchParams.get("resource");
  if (!resource) {
    return new Response(JSON.stringify({ error: "invalid_request", error_description: "resource query parameter is required" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (!ALLOWED_RESOURCES.has(resource)) {
    return new Response(JSON.stringify({ error: "not_found", error_description: "Unknown identity resource" }), {
      status: 404,
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const rels = url.searchParams.getAll("rel").filter(Boolean);
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  if (accept && !accept.includes("application/jrd+json") && !accept.includes("application/json") && !accept.includes("*/*")) {
    return new Response(JSON.stringify({ error: "not_acceptable" }), {
      status: 406,
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
    });
  }
  return new Response(JSON.stringify(jrd(resource, rels), null, 2) + "\n", {
    status: 200,
    headers: {
      ...cors,
      "Content-Type": "application/jrd+json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
};
