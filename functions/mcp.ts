/**
 * Public Model Context Protocol endpoint at https://mattiaciuni.com/mcp
 *
 * Stateless Streamable HTTP transport:
 *   POST   JSON-RPC request -> application/json response (or 202 for notifications)
 *   GET    browser request with Accept: text/html -> human integration page
 *          protocol request (Accept: text/event-stream) -> 405 (SSE not offered)
 *   DELETE -> 405 (no sessions: stateless server)
 *   OPTIONS -> CORS preflight
 *
 * No OAuth, no API keys, no cookies required. Read-only tools.
 */

// @ts-expect-error Pages bundles extensionless/ts imports; Node's offline loader needs the extension.
import { loadSnapshot, ensureGraph } from "./lib/knowledge.ts";
// @ts-expect-error Pages bundles extensionless/ts imports; Node's offline loader needs the extension.
import { SUPPORTED_PROTOCOL_VERSIONS, handleRpcMessage, rpcError } from "./lib/mcp-server.ts";

type AssetFetcher = { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
type Env = { ASSETS: AssetFetcher };

const MAX_BODY_BYTES = 65536;
const RATE_WINDOW_MS = 60000;
const RATE_LIMIT = 600;

type RateBucket = { count: number; resetAt: number };
const buckets = new Map<string, RateBucket>();

export function rateLimit(key: string, limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS, now = Date.now()): { ok: boolean; remaining: number; resetAt: number } {
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count++;
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }
  return { ok: bucket.count <= limit, remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
}

function clientKey(request: Request): string {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "anonymous";
  return ip.slice(0, 64);
}

function originAllowed(origin: string | null): boolean {
  if (!origin) return true; // native MCP clients usually send no Origin
  if (origin === "null") return false;
  try {
    const url = new URL(origin);
    if (url.protocol === "https:") return true; // public read-only endpoint, no credentials
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]" || url.hostname === "::1")) return true;
    return false;
  } catch {
    return false;
  }
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && originAllowed(origin) ? origin : "*";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "MCP-Protocol-Version, Retry-After",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin, Accept",
  };
}

function securityHeaders(): Record<string, string> {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "index, follow",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  };
}

function jsonResponse(body: unknown, status: number, origin: string | null, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...securityHeaders(),
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

function plainResponse(body: string, status: number, origin: string | null, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...securityHeaders(),
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

function acceptsJson(request: Request): boolean {
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  if (!accept) return true;
  return accept.includes("application/json") || accept.includes("text/event-stream") || accept.includes("*/*");
}

function prefersHtml(request: Request): boolean {
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  return accept.includes("text/html") && !accept.includes("application/json");
}

async function serveHumanPage(env: Env, request: Request, origin: string | null): Promise<Response> {
  const url = new URL(request.url);
  const assetUrl = new URL("/mcp/", url);
  const asset = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: "GET", headers: { Accept: "text/html" } }));
  if (asset.ok) {
    const headers = new Headers(asset.headers);
    headers.set("Cache-Control", "public, max-age=300, s-maxage=300");
    headers.set("Vary", "Accept, Origin");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    return new Response(asset.body, { status: 200, headers });
  }
  return plainResponse("MCP endpoint: POST JSON-RPC 2.0 to /mcp. Documentation: https://mattiaciuni.com/mcp/\n", 200, origin, {
    "Content-Type": "text/plain; charset=utf-8",
  });
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  const method = request.method.toUpperCase();

  if (!originAllowed(origin)) {
    return plainResponse("Forbidden origin", 403, origin);
  }

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...securityHeaders(), ...corsHeaders(origin) } });
  }

  if (method === "GET" || method === "HEAD") {
    if (prefersHtml(request) && method === "GET") return serveHumanPage(env, request, origin);
    // No server-initiated SSE stream: the spec requires 405 when GET SSE is not offered.
    return plainResponse("Method Not Allowed. This stateless MCP server accepts POST JSON-RPC requests only.", 405, origin, {
      Allow: "POST, OPTIONS",
    });
  }

  if (method === "DELETE") {
    return plainResponse("Method Not Allowed. This server is stateless and has no sessions to terminate.", 405, origin, {
      Allow: "POST, OPTIONS",
    });
  }

  if (method !== "POST") {
    return plainResponse("Method Not Allowed", 405, origin, { Allow: "POST, OPTIONS" });
  }

  const limit = rateLimit(clientKey(request));
  if (!limit.ok) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return jsonResponse(rpcError(null, -32000, "Rate limit exceeded. Try again shortly."), 429, origin, {
      "Retry-After": String(retryAfter),
    });
  }

  const headerVersion = request.headers.get("mcp-protocol-version");
  if (headerVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(headerVersion)) {
    return jsonResponse(rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${headerVersion}`), 400, origin);
  }

  if (!acceptsJson(request)) {
    return jsonResponse(rpcError(null, -32600, "Accept header must include application/json"), 406, origin);
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType && !contentType.includes("application/json")) {
    return jsonResponse(rpcError(null, -32600, "Content-Type must be application/json"), 415, origin);
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse(rpcError(null, -32600, "Request body too large"), 413, origin);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return jsonResponse(rpcError(null, -32700, "Parse error"), 400, origin);
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return jsonResponse(rpcError(null, -32600, "Request body too large"), 413, origin);
  }
  if (!raw.trim()) {
    return jsonResponse(rpcError(null, -32700, "Parse error: empty request body"), 400, origin);
  }

  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return jsonResponse(rpcError(null, -32700, "Parse error"), 400, origin);
  }

  let snapshot;
  try {
    snapshot = await loadSnapshot(env, request.url);
  } catch {
    return jsonResponse(rpcError(null, -32603, "Knowledge snapshot is temporarily unavailable"), 503, origin, {
      "Cache-Control": "no-store",
    });
  }

  // Graph-heavy requests lazy-load the larger graph artifact so search/fetch
  // requests only parse the compact precomputed edge snapshot.
  if (message && typeof message === "object" && !Array.isArray(message)) {
    const m = message as Record<string, unknown>;
    const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;
    const method = String(m.method || "");
    const needsGraph =
      (method === "tools/call" && params.name === "explore") ||
      (method === "resources/read" && typeof params.uri === "string" && (params.uri === "mattiaciuni://graph" || params.uri.startsWith("mattiaciuni://entity/")));
    if (needsGraph) {
      try {
        await ensureGraph(snapshot, env, request.url);
      } catch {
        return jsonResponse(rpcError(null, -32603, "Knowledge graph is temporarily unavailable"), 503, origin);
      }
    }
  }

  const outcome = handleRpcMessage(snapshot, message);
  if (outcome.kind === "notification") {
    return new Response(null, {
      status: 202,
      headers: { ...securityHeaders(), ...corsHeaders(origin), "Cache-Control": "no-store" },
    });
  }
  if (outcome.kind === "error") {
    return jsonResponse(outcome.response, outcome.httpStatus, origin);
  }
  return jsonResponse(outcome.response, 200, origin, {
    ...(outcome.protocolVersion ? { "MCP-Protocol-Version": outcome.protocolVersion } : {}),
  });
};
