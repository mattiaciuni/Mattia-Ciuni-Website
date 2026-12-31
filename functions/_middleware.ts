/**
 * Pages Function for mattiaciuni.com.
 *
 * 1. Host canonicalization: retired hosts answer 301 to the production origin.
 * 2. Private gates: /admin and /nda are closed before any asset lookup.
 * 3. Representation negotiation on public pages through RFC-style Accept
 *    parsing: text/html (default), text/markdown, text/plain, application/json,
 *    application/ld+json. Responses carry Vary: Accept, representation-specific
 *    ETags, Last-Modified (when the asset has it), conditional-request handling,
 *    HEAD support and a representation-aware edge cache key.
 * 4. WebFinger at /.well-known/webfinger.
 * 5. Existing redirects/assets pass through; textual responses have the fixed
 *    SEO origin preserved and stale encodings removed.
 */
import { classifyVisitor } from "./lib/visitor";

const PRODUCTION_ORIGIN = "https://mattiaciuni.com";

const RETIRED_HOSTS = new Set(["mattiaciuni.pages.dev", "www.mattiaciuni.com"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function isLocalRequest(url: URL): boolean {
  return LOCAL_HOSTS.has(url.hostname.toLowerCase().replace(/^\[|\]$/g, ""));
}

function retiredHostRedirect(url: URL): Response {
  const target = new URL(PRODUCTION_ORIGIN);
  target.pathname = url.pathname;
  target.search = url.search;
  return new Response(null, {
    status: 301,
    headers: {
      Location: target.toString(),
      "Cache-Control": "public, max-age=86400",
    },
  });
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  SITE_URL?: string;
}

interface Context {
  request: Request;
  env: Env;
  next(): Promise<Response>;
  waitUntil?: (promise: Promise<unknown>) => void;
}

type Representation = "html" | "markdown" | "plain" | "json" | "jsonld";

const REP_MEDIA: Record<Representation, string> = {
  html: "text/html; charset=utf-8",
  markdown: "text/markdown; charset=utf-8",
  plain: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8",
  jsonld: "application/ld+json; charset=utf-8",
};
const REP_ORDER: Representation[] = ["html", "markdown", "plain", "json", "jsonld"];

type AcceptEntry = { type: string; subtype: string; q: number; specificity: number; order: number };

function parseAccept(header: string | null): AcceptEntry[] {
  if (!header || !header.trim()) return [{ type: "*", subtype: "*", q: 1, specificity: 0, order: 0 }];
  const entries: AcceptEntry[] = [];
  const parts = header.split(",");
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i].trim();
    if (!raw) continue;
    const segments = raw.split(";");
    const media = (segments.shift() || "").trim().toLowerCase();
    const slash = media.indexOf("/");
    if (slash <= 0 || slash === media.length - 1) continue;
    const type = media.slice(0, slash).trim();
    let subtype = media.slice(slash + 1).trim();
    if (!/^[a-z0-9!#$&^_.+*-]+$/.test(type) || !/^[a-z0-9!#$&^_.+*-]+$/.test(subtype)) continue;
    // Common legacy aliases for the same representations.
    if (type === "application" && subtype === "xhtml+xml") subtype = "xhtml+xml";
    let q = 1;
    for (const segment of segments) {
      const pair = segment.trim().split("=");
      if (pair[0]?.trim().toLowerCase() === "q") {
        const value = Number(pair[1]?.trim());
        if (!Number.isFinite(value) || value < 0) q = 0;
        else q = Math.min(1, Math.max(0, value));
      }
    }
    const specificity = type === "*" && subtype === "*" ? 0 : subtype === "*" ? 1 : 2;
    entries.push({ type, subtype, q, specificity, order: i });
  }
  if (!entries.length) return [{ type: "*", subtype: "*", q: 1, specificity: 0, order: 0 }];
  return entries;
}

function repMatches(type: string, subtype: string, rep: Representation): boolean {
  if (type === "*" && subtype === "*") return true;
  const acceptType = type === "*" ? "text" : type;
  const acceptSubtype = subtype === "*" ? "*" : subtype;
  if (rep === "html") {
    if (acceptType === "text" && (acceptSubtype === "html" || acceptSubtype === "xhtml+xml")) return true;
    return false;
  }
  if (rep === "markdown") {
    return acceptType === "text" && (acceptSubtype === "markdown" || acceptSubtype === "x-markdown");
  }
  if (rep === "plain") return acceptType === "text" && acceptSubtype === "plain";
  if (rep === "json") return acceptType === "application" && acceptSubtype === "json";
  return acceptType === "application" && acceptSubtype === "ld+json";
}

function scoreRepresentation(rep: Representation, accepts: AcceptEntry[]): { q: number; specificity: number } {
  let bestSpec = -1;
  let bestQ = 0;
  for (const entry of accepts) {
    if (!repMatches(entry.type, entry.subtype, rep)) continue;
    if (entry.specificity > bestSpec) {
      bestSpec = entry.specificity;
      bestQ = entry.q;
    } else if (entry.specificity === bestSpec && entry.q > bestQ) {
      bestQ = entry.q;
    }
  }
  return { q: bestQ, specificity: bestSpec };
}

/** Returns the best supported representation, or null when nothing is acceptable. */
function negotiateRepresentation(accept: string | null): Representation | null {
  const accepts = parseAccept(accept);
  const scored = REP_ORDER.map((rep, order) => ({ rep, order, ...scoreRepresentation(rep, accepts) })).filter(
    (entry) => entry.specificity >= 0 && entry.q > 0,
  );
  if (!scored.length) return null;
  scored.sort((a, b) => b.q - a.q || b.specificity - a.specificity || a.order - b.order);
  return scored[0].rep;
}

/** `/thoughts/<slug>/` -> `/thoughts/<slug>.md`; `/` -> `/index.md`. */
function cardOf(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "");
  return clean === "" ? "/index.md" : clean + ".md";
}

function machineKey(pathname: string): string {
  const clean = pathname.replace(/^\/+|\/+$/g, "");
  return clean === "" ? "index" : clean;
}

function machineAssetFor(pathname: string, rep: Representation): string | null {
  if (rep === "markdown") return cardOf(pathname);
  const key = machineKey(pathname);
  if (rep === "plain") return `/ai/plain/${key}.txt`;
  if (rep === "json") return `/ai/data/${key}.json`;
  if (rep === "jsonld") return `/ai/data/${key}.jsonld`;
  return null;
}

/** Public HTML pages participate in representation negotiation. */
function isNegotiablePage(pathname: string): boolean {
  if (!pathname || pathname === "/") return true;
  if (pathname === "/ai" || pathname.startsWith("/ai/")) return false;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/.well-known/")) return false;
  if (pathname.startsWith("/media/") || pathname.startsWith("/cdn-cgi/") || pathname.startsWith("/rag/")) return false;
  const normalized = pathname.replace(/\/+$/, "").toLowerCase();
  // Function endpoints (MCP JSON-RPC, A2A, SPARQL) answer on the extensionless
  // path; negotiation must not shadow them with a document representation.
  if (normalized === "/mcp" || normalized === "/a2a" || normalized === "/sparql") return false;
  if (normalized === "/admin" || normalized.startsWith("/admin/")) return false;
  if (normalized === "/nda" || normalized.startsWith("/nda/")) return false;
  if (pathname.endsWith("/")) return true;
  const last = pathname.split("/").pop() || "";
  return !last.includes(".");
}

const TEXTUAL = /^(?:text\/|application\/(?:xml|rss\+xml|json|linkset\+json|xhtml\+xml|jrd\+json|ld\+json))/i;

function preserveSeoOrigin(body: string): string {
  return body;
}

function notFoundResponse(extraHeaders: Record<string, string> = {}): Response {
  return new Response("Not found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}

async function sha256Short(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const subtle = (globalThis as { crypto?: { subtle?: SubtleCrypto } }).crypto?.subtle;
  if (subtle) {
    try {
      const digest = await subtle.digest("SHA-256", data as unknown as BufferSource);
      return [...new Uint8Array(digest)]
        .slice(0, 16)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // Fall through to the deterministic FNV fallback.
    }
  }
  let hash = 0x811c9dc5;
  for (const byte of data) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function ifNoneMatchMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  const strip = (value: string) => value.trim().replace(/^W\//i, "");
  const target = strip(etag);
  return header.split(",").some((candidate) => {
    const value = candidate.trim();
    return value === "*" || strip(value) === target;
  });
}

function modifiedSinceMatches(header: string | null, lastModified: string | null): boolean {
  if (!header || !lastModified) return false;
  const since = Date.parse(header);
  const modified = Date.parse(lastModified);
  return Number.isFinite(since) && Number.isFinite(modified) && modified <= since;
}

function representationHeaders(rep: Representation, extra: Record<string, string> = {}): Headers {
  const headers = new Headers({
    "Content-Type": REP_MEDIA[rep],
    Vary: "Accept",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Robots-Tag": "noindex, follow",
    ...extra,
  });
  if (rep === "markdown" || rep === "plain" || rep === "json" || rep === "jsonld") {
    headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
  }
  return headers;
}

type EdgeCache = {
  match(key: Request | string): Promise<Response | undefined>;
  put(key: Request | string, response: Response): Promise<void>;
};
function edgeCache(): EdgeCache | null {
  const store = (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches;
  return store?.default ?? null;
}
function cacheKeyFor(request: Request, url: URL, rep: Representation): Request {
  const keyUrl = new URL(url.toString());
  const existing = keyUrl.searchParams.get("__cf_representation");
  if (existing && existing !== rep) {
    // Preserve an incoming query parameter that happens to share our synthetic
    // key name, so a real query cannot collide with a representation variant.
    keyUrl.searchParams.set("__cf_representation_original", existing);
  }
  keyUrl.searchParams.set("__cf_representation", rep);
  keyUrl.hash = "";
  return new Request(keyUrl.toString(), { method: "GET", headers: { Accept: REP_MEDIA[rep] } });
}

async function buildMachineRepresentation(
  request: Request,
  env: Env,
  url: URL,
  rep: Exclude<Representation, "html">,
  assetPathOverride?: string,
): Promise<Response | null> {
  const assetPath = assetPathOverride ?? machineAssetFor(url.pathname, rep);
  if (!assetPath) return null;
  const assetResponse = await env.ASSETS.fetch(
    new Request(new URL(assetPath, url), { method: "GET", headers: { Accept: "*/*" } }),
  );
  if (!assetResponse.ok) return null;
  const body = preserveSeoOrigin(await assetResponse.text());
  const bytes = new TextEncoder().encode(body);
  const etag = `"${await sha256Short(`${rep}:${body}`)}-${rep}"`;
  const lastModified = assetResponse.headers.get("Last-Modified");
  const headers = representationHeaders(rep, {
    ETag: etag,
    "Content-Length": String(bytes.length),
  });
  if (lastModified) headers.set("Last-Modified", lastModified);
  if (rep === "markdown") headers.set("x-markdown-tokens", String(Math.ceil(body.length / 4)));
  headers.set("X-Representation", rep);

  if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag) || (!request.headers.get("If-None-Match") && modifiedSinceMatches(request.headers.get("If-Modified-Since"), lastModified))) {
    const notModified = new Headers(headers);
    notModified.delete("Content-Type");
    notModified.delete("Content-Length");
    notModified.delete("Content-Security-Policy");
    return new Response(null, { status: 304, headers: notModified });
  }
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(body, { status: 200, headers });
}

async function negotiateResponse(
  request: Request,
  env: Env,
  url: URL,
  rep: Exclude<Representation, "html">,
): Promise<Response | null> {
  const cache = edgeCache();
  const key = cache ? cacheKeyFor(request, url, rep) : null;
  if (cache && key) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const headers = new Headers(hit.headers);
        headers.set("Vary", mergeVary(headers.get("Vary"), "Accept"));
        const body = request.method === "HEAD" ? null : await hit.text();
        return new Response(body, { status: hit.status, headers });
      }
    } catch {
      // Cache API unavailable/misbehaving: continue without it.
    }
  }
  const response = await buildMachineRepresentation(request, env, url, rep);
  if (!response) return null;
  // Keep the edge cache keyed by representation + URL; never store a 304 or a
  // response that could be replayed across Accept variants.
  if (cache && key && request.method === "GET" && response.status === 200) {
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
    const cacheable = new Response(response.clone().body, { status: 200, headers });
    try {
      const put = cache.put(key, cacheable).catch(() => undefined);
      // Cache write is best-effort; return the response either way.
      void put;
    } catch {
      // ignore cache write failures
    }
  }
  return response;
}

function aiMarkdownForHumanPath(pathname: string): string | null {
  const clean = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (clean === "/") return "/ai/index.md";
  if (clean === "/about/") return "/ai/about.md";
  if (clean === "/work/") return "/ai/work.md";
  if (clean === "/thoughts/") return "/ai/articles.md";
  if (clean.startsWith("/thoughts/")) return `/ai/articles/${clean.slice("/thoughts/".length, -1)}.md`;
  if (clean === "/notes/") return "/ai/notes.md";
  if (clean.startsWith("/notes/")) return `/ai/notes/${clean.slice("/notes/".length, -1)}.md`;
  if (clean === "/feedback/") return "/ai/feedback.md";
  return null;
}

function aiMarkdownPath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "");
  if (clean === "" || clean === "/ai") return "/ai/index.md";
  return `${clean}.md`;
}

async function aiMarkdownResponse(request: Request, env: Env, url: URL): Promise<Response | null> {
  return buildMachineRepresentation(request, env, url, "markdown", aiMarkdownPath(url.pathname));
}

function mergeVary(current: string | null, add: string): string {
  const values = new Set(
    (current || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  );
  values.add(add);
  return [...values].join(", ");
}

async function handleWebFinger(request: Request, url: URL): Promise<Response> {
  const base = PRODUCTION_ORIGIN;
  const method = request.method.toUpperCase();
  const jrdHeaders = {
    "Content-Type": "application/jrd+json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    Vary: "Accept",
    "X-Content-Type-Options": "nosniff",
  };
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: jrdHeaders });
  if (method !== "GET" && method !== "HEAD") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...jrdHeaders, "Content-Type": "application/json; charset=utf-8", Allow: "GET, HEAD, OPTIONS" },
    });
  }
  const resource = (url.searchParams.get("resource") || "").trim();
  if (!resource) {
    return new Response(JSON.stringify({ error: "invalid_request", error_description: "resource query parameter is required" }), {
      status: 400,
      headers: { ...jrdHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const mattia = "acct:mattia@mattiaciuni.com";
  const anyone = "acct:anyone@mattiaciuni.com";
  const allowed = new Set([
    `${base}/`,
    base,
    mattia,
    anyone,
    `${base}/about/`,
    "https://www.mattiaciuni.com/",
    "https://www.mattiaciuni.com/about/",
  ]);
  if (!allowed.has(resource)) {
    if (method === "HEAD") return new Response(null, { status: 404, headers: jrdHeaders });
    return new Response(JSON.stringify({ error: "unknown_resource", resource }), {
      status: 404,
      headers: { ...jrdHeaders, "Cache-Control": "no-store" },
    });
  }
  const subject = resource === anyone ? anyone : resource === mattia ? mattia : `${base}/`;
  const relFilters = url.searchParams.getAll("rel").filter(Boolean);
  const allLinks = [
    { rel: "canonical", type: "text/html", href: `${base}/` },
    { rel: "http://webfinger.net/rel/profile-page", type: "text/html", href: `${base}/about/` },
    { rel: "describedby", type: "application/ld+json", href: `${base}/identity.jsonld` },
    { rel: "https://mattiaciuni.com/rel/mcp", type: "application/json", href: `${base}/mcp` },
    { rel: "https://mattiaciuni.com/rel/agent-card", type: "application/json", href: `${base}/.well-known/agent-card.json` },
    { rel: "https://mattiaciuni.com/rel/openapi", type: "application/json", href: `${base}/openapi.json` },
    { rel: "https://mattiaciuni.com/rel/knowledge-graph", type: "application/ld+json", href: `${base}/graph.jsonld` },
    { rel: "https://mattiaciuni.com/rel/dataset", type: "application/json", href: `${base}/dataset/manifest.json` },
    { rel: "https://mattiaciuni.com/rel/sparql", type: "application/sparql-query", href: `${base}/sparql` },
    { rel: "alternate", type: "text/markdown", href: `${base}/index.md` },
    { rel: "alternate", type: "application/json", href: `${base}/ai/index.json` },
    { rel: "service-desc", type: "application/vnd.oai.openapi+json;version=3.1", href: `${base}/.well-known/openapi.json` },
    { rel: "http://webfinger.net/rel/avatar", type: "image/jpeg", href: `${base}/identity/profile.jpg` },
  ];
  const links = relFilters.length ? allLinks.filter((link) => relFilters.includes(link.rel)) : allLinks;
  const jrd = {
    subject,
    aliases: [`${base}/`, `${base}/about/`],
    properties: {
      "http://schema.org/name": "Mattia Ciuni",
      "http://schema.org/url": `${base}/`,
      "https://mattiaciuni.com/property/role": "Founder & CEO of Anyone",
      "https://mattiaciuni.com/property/knowledge-snapshot": `${base}/knowledge/manifest.json`,
      "http://schema.org/image": `${base}/identity/profile.jpg`,
    },
    links,
  };
  const body = JSON.stringify(jrd, null, 2) + "\n";
  const etag = `"${await sha256Short("webfinger:" + body)}-webfinger"`;
  const headers = new Headers({
    ...jrdHeaders,
    "Cache-Control": "public, max-age=3600, s-maxage=3600",
    ETag: etag,
    "Content-Length": String(new TextEncoder().encode(body).length),
    "X-Robots-Tag": "noindex, follow",
  });
  if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag)) {
    const notModified = new Headers(headers);
    notModified.delete("Content-Type");
    notModified.delete("Content-Length");
    return new Response(null, { status: 304, headers: notModified });
  }
  if (method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(body, { status: 200, headers });
}

function staticRepresentationHeaders(pathname: string, headers: Headers): void {
  const lower = pathname.toLowerCase();
  // Direct machine copies are crawlable but must not compete with Human View in search.
  if (lower === "/ai" || lower.startsWith("/ai/") || lower.endsWith(".md")) {
    headers.set("X-Robots-Tag", "noindex, follow");
  }
  if (lower.endsWith(".jsonld")) headers.set("Content-Type", "application/ld+json; charset=utf-8");
  else if (lower.endsWith(".json")) headers.set("Content-Type", "application/json; charset=utf-8");
  else if (lower.endsWith(".md")) headers.set("Content-Type", "text/markdown; charset=utf-8");
  else if (lower.endsWith(".txt")) headers.set("Content-Type", "text/plain; charset=utf-8");
  if (lower === "/.well-known/webfinger") headers.set("Content-Type", "application/jrd+json; charset=utf-8");
  const machine =
    lower.endsWith(".md") ||
    lower.endsWith(".json") ||
    lower.endsWith(".jsonld") ||
    lower.startsWith("/ai/data/") ||
    lower.startsWith("/ai/plain/") ||
    lower.startsWith("/.well-known/") ||
    lower === "/llms.txt" ||
    lower === "/llms-full.txt" ||
    lower === "/robots.txt" ||
    lower.endsWith(".xml");
  if (machine) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
  }
}

async function htmlResponse(request: Request, url: URL, res: Response): Promise<Response> {
  const headers = new Headers(res.headers);
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  headers.set("Vary", mergeVary(headers.get("Vary"), "Accept"));
  if (res.status !== 200) {
    return new Response(request.method === "HEAD" ? null : preserveSeoOrigin(await res.text()), { status: res.status, headers });
  }
  const body = preserveSeoOrigin(await res.text());
  const bytes = new TextEncoder().encode(body);
  const etag = `"${await sha256Short(`html:${body}`)}-html"`;
  headers.set("ETag", etag);
  headers.set("Content-Length", String(bytes.length));
  headers.set("X-Representation", "html");
  // The generated AI HTML fallback is also an alternate, not an indexable page.
  if (url.pathname === "/ai" || url.pathname.startsWith("/ai/")) {
    headers.set("X-Robots-Tag", "noindex, follow");
  }
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  const key = machineKey(url.pathname);
  // Mirror the exported HTML canonical, not the incoming path (which may be an alias).
  const canonicalHref = body.match(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["'][^>]*>/i)?.[1];
  let canonical: string | undefined;
  if (canonicalHref) {
    try {
      const target = new URL(canonicalHref, PRODUCTION_ORIGIN);
      if (target.origin === PRODUCTION_ORIGIN && !target.username && !target.password && !/[<>\s]/.test(target.href)) canonical = target.href;
    } catch { /* Invalid metadata must not become an HTTP canonical. */ }
  }
  const markdownPath = cardOf(url.pathname);
  const representationLinks = [
    ...(canonical ? [`<${canonical}>; rel="canonical"`] : []),
    `<${markdownPath}>; rel="alternate"; type="text/markdown"`,
    `</ai/plain/${key}.txt>; rel="alternate"; type="text/plain"`,
    `</ai/data/${key}.json>; rel="alternate"; type="application/json"`,
    `</ai/data/${key}.jsonld>; rel="alternate"; type="application/ld+json"`,
  ];
  const existingLink = headers.get("Link");
  headers.set("Link", [existingLink, ...representationLinks].filter(Boolean).join(", "));
  const lastModified = headers.get("Last-Modified");
  if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag) || (!request.headers.get("If-None-Match") && modifiedSinceMatches(request.headers.get("If-Modified-Since"), lastModified))) {
    const notModified = new Headers(headers);
    notModified.delete("Content-Type");
    notModified.delete("Content-Length");
    return new Response(null, { status: 304, headers: notModified });
  }
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(body, { status: 200, headers });
}

export const onRequest = async (context: Context): Promise<Response> => {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Host redirects happen before every other decision.
  if (RETIRED_HOSTS.has(url.hostname.toLowerCase())) {
    return retiredHostRedirect(url);
  }

  // The private panel does not exist on remote hosts.
  if (!isLocalRequest(url) && (url.pathname === "/admin" || url.pathname.startsWith("/admin/"))) {
    return notFoundResponse({ "X-Content-Type-Options": "nosniff" });
  }

  const privatePath = url.pathname.replace(/\/+$/, "").toLowerCase();
  const isPrivate = privatePath === "/admin" || privatePath.startsWith("/admin/");
  const isNda = privatePath === "/nda";

  if (isNda && !url.searchParams.get("token")) {
    return notFoundResponse({ "X-Robots-Tag": "noindex, nofollow, noarchive", "Referrer-Policy": "no-referrer" });
  }

  if (isPrivate && privatePath.endsWith(".md")) {
    return notFoundResponse();
  }

  if (url.pathname === "/.well-known/webfinger" || url.pathname === "/.well-known/webfinger/") {
    return handleWebFinger(request, url);
  }


  // AI View pages are Markdown-first: /ai/ and every /ai/<path>/ answer with
  // the generated text/markdown document for the same path.

  // Known or explicitly declared AI agents receive the AI View Markdown
  // automatically on public human pages. Ordinary browsers stay on HTML.
  if (!isPrivate && !isNda && !url.pathname.startsWith("/ai")) {
    const visitor = classifyVisitor(request);
    if (visitor.kind === "known-ai-agent" || visitor.kind === "declared-ai-agent") {
      const aiAsset = aiMarkdownForHumanPath(url.pathname);
      if (aiAsset && (request.method === "GET" || request.method === "HEAD")) {
        const md = await buildMachineRepresentation(request, env, url, "markdown", aiAsset);
        if (md) {
          md.headers.set("X-Visitor-Class", visitor.kind);
          md.headers.set("Cache-Control", "no-store");
          md.headers.set("Vary", "Accept, User-Agent, X-Agent-Id, X-Agent-Name, X-AI-Agent, X-Agent-Intent");
          return md;
        }
      }
    }
  }

  if (!isPrivate && !isNda && (url.pathname === "/ai" || url.pathname.startsWith("/ai/"))) {
    const lower = url.pathname.toLowerCase();
    const isDirectAsset =
      lower.endsWith(".md") ||
      lower.endsWith(".json") ||
      lower.endsWith(".jsonld") ||
      lower.endsWith(".txt") ||
      lower.startsWith("/ai/plain/") ||
      lower.startsWith("/ai/data/");
    if (!isDirectAsset && (request.method === "GET" || request.method === "HEAD")) {
      const md = await aiMarkdownResponse(request, env, url);
      if (md) return md;
    }
  }

  // Do not negotiate for direct representation asset URLs or private paths.
  if (!isPrivate && !isNda && isNegotiablePage(url.pathname)) {
    const accept = request.headers.get("Accept");
    const representation = negotiateRepresentation(accept);
    if (representation === null) {
      const headers = new Headers({
        "Content-Type": "text/plain; charset=utf-8",
        Vary: "Accept",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Access-Control-Allow-Origin": "*",
      });
      const body =
        "Not Acceptable. Supported representations: text/html, text/markdown, text/plain, application/json, application/ld+json.";
      return new Response(request.method === "HEAD" ? null : body, { status: 406, headers });
    }
    if (representation !== "html") {
      const negotiated = await negotiateResponse(request, env, url, representation);
      if (negotiated) return negotiated;
      // Fallback to HTML when a machine representation is missing for this page.
    }
  }

  const res = await next();
  const type = res.headers.get("Content-Type") || "";
  if (!TEXTUAL.test(type)) return res;

  if (type.includes("text/html") && request.method !== "OPTIONS") {
    return htmlResponse(request, url, res);
  }

  const headers = new Headers(res.headers);
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  staticRepresentationHeaders(url.pathname, headers);
  return new Response(request.method === "HEAD" ? null : preserveSeoOrigin(await res.text()), {
    status: res.status,
    headers,
  });
};
