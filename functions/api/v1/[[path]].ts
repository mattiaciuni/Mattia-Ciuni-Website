/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Public REST API v1 at https://mattiaciuni.com/api/v1
 * Read-only, anonymous, cursor-paginated, ETag-aware, edge-executed.
 */

// @ts-expect-error Pages bundles ts imports; Node's offline loader needs the extension.
import { loadSnapshot, ensureGraph, searchKnowledge, fetchDocument, getPerspective, exploreGraph, getTimeline, getProfile, getCompany, getUpdates, getContext, ToolInputError, inputInt } from "../../lib/knowledge.ts";

type AssetFetcher = { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
type Env = { ASSETS: AssetFetcher };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, If-None-Match",
};

const buckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(request: Request): boolean {
  const key = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "anonymous";
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + 60000 };
    buckets.set(key, bucket);
  }
  bucket.count++;
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  return bucket.count <= 600;
}

function hashString(value: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function baseHeaders(origin: string | null, cache = "public, max-age=60, s-maxage=300"): Record<string, string> {
  const allowed = origin && (origin.startsWith("https://") || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) ? origin : "*";
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Access-Control-Allow-Origin": allowed,
    Vary: "Origin",
    "X-RateLimit-Limit": "600",
    "X-RateLimit-Window": "60",
  };
}

function json(data: unknown, status: number, origin: string | null, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...baseHeaders(origin, status >= 400 ? "no-store" : undefined), ...extra } });
}

function listCursor(offset: number, total: number): string | null {
  return offset < total ? `o:${offset}` : null;
}

function parseCursor(cursor: string | null): number {
  if (!cursor) return 0;
  const match = /^o:(\d{1,6})$/.exec(cursor);
  if (!match) throw new ToolInputError("invalid cursor");
  return Number(match[1]);
}

function parseLimit(url: URL, fallback: number, max = 100): number {
  if (!url.searchParams.has("limit")) return fallback;
  return inputInt(Number(url.searchParams.get("limit")), "limit", { min: 1, max, fallback });
}

function parseTokenBudget(url: URL): number | undefined {
  if (!url.searchParams.has("max_tokens")) return undefined;
  return inputInt(Number(url.searchParams.get("max_tokens")), "max_tokens", { min: 100, max: 8000, fallback: 2000 });
}

function listDocs(snapshot: any, docs: any[], url: URL) {
  const offset = parseCursor(url.searchParams.get("cursor"));
  const limit = parseLimit(url, 20);
  const page = docs.slice(offset, offset + limit);
  return {
    items: page.map((d: any) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      canonical_url: d.canonical_url,
      content_type: d.content_type,
      language: d.language,
      published: d.published,
      modified: d.modified,
      content_version: d.content_version,
      content_hash: d.content_hash,
      word_count: d.word_count,
      entities: (d.entities || []).filter((e: string) => e !== "mattia-ciuni").slice(0, 6),
      citation: { title: d.title, author: d.author, url: d.canonical_url, published: d.published, content_hash: d.content_hash },
    })),
    total: docs.length,
    next_cursor: listCursor(offset + page.length, docs.length),
    snapshot_version: snapshot.snapshot_version,
  };
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  const method = request.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...CORS, Vary: "Origin" } });
  }
  if (method !== "GET" && method !== "HEAD") {
    return json({ error: { code: "method_not_allowed", message: "Read-only API. Use GET." } }, 405, origin, { Allow: "GET, OPTIONS" });
  }
  if (!rateLimit(request)) {
    return json({ error: { code: "rate_limited", message: "Too many requests. Try again shortly." } }, 429, origin, { "Retry-After": "60" });
  }

  let snapshot: any;
  try {
    snapshot = await loadSnapshot(env, request.url);
  } catch {
    return json({ error: { code: "snapshot_unavailable", message: "Knowledge snapshot is temporarily unavailable." } }, 503, origin);
  }

  const url = new URL(request.url);
  const rawPath = url.pathname.replace(/^\/api\/v1\/?/, "").replace(/\/+$/, "");
  const segments = rawPath ? rawPath.split("/") : [];

  try {
    // ETag based on snapshot + path + query.
    const etag = `W/"${snapshot.snapshot_version}-${hashString(url.pathname + url.search)}"`;
    if (rawPath !== "health" && request.headers.get("If-None-Match") === etag) {
      return new Response(null, { status: 304, headers: { ...baseHeaders(origin), ETag: etag } });
    }

    let body: unknown;
    if (rawPath === "health") {
      body = {
        status: "ok",
        service: "mattiaciuni.com public knowledge API",
        snapshot_version: snapshot.snapshot_version,
        generated_at: snapshot.generated_at,
        counts: snapshot.manifest.counts,
        authentication: "none",
        read_only: true,
      };
      return json(body, 200, origin, { ETag: etag, "Cache-Control": "public, max-age=30, s-maxage=60" });
    }
    if (rawPath === "manifest") {
      const res = await env.ASSETS.fetch(new Request(new URL("/knowledge/manifest.json", url).toString()));
      if (!res.ok) throw new ToolInputError("Manifest unavailable");
      body = await res.json();
    } else if (rawPath === "profile") {
      body = getProfile(snapshot, { max_tokens: parseTokenBudget(url) });
    } else if (rawPath === "company") {
      body = getCompany(snapshot, { max_tokens: parseTokenBudget(url) });
    } else if (rawPath === "search") {
      const q = url.searchParams.get("q") || url.searchParams.get("query");
      if (!q) throw new ToolInputError("q is required");
      body = searchKnowledge(snapshot, {
        query: q,
        limit: parseLimit(url, 10, 50),
        language: url.searchParams.get("language") || undefined,
        type: url.searchParams.get("type") || undefined,
        cursor: url.searchParams.get("cursor") || undefined,
        max_tokens: parseTokenBudget(url),
      });
    } else if (rawPath === "articles" || rawPath === "research" || rawPath === "notes") {
      let docs = snapshot.documents.filter((d: any) =>
        rawPath === "articles" ? d.content_type === "article" : rawPath === "notes" ? d.content_type === "note" : d.content_type === "article" || d.content_type === "note",
      );
      const language = url.searchParams.get("language");
      if (language) docs = docs.filter((d: any) => d.language === language);
      const query = url.searchParams.get("q");
      if (query) {
        const search = searchKnowledge(snapshot, { query, limit: 100, language: language || undefined, max_tokens: 8000 }) as { results?: any[] };
        const ids = new Set((search.results || []).map((r: any) => r.id));
        docs = docs.filter((d: any) => ids.has(d.id));
      }
      docs = docs.sort((a: any, b: any) => (b.published || "").localeCompare(a.published || ""));
      body = listDocs(snapshot, docs, url);
    } else if (segments[0] === "articles" && segments.length === 2) {
      const id = decodeURIComponent(segments[1]);
      const doc = snapshot.documents.find((d: any) => d.content_type === "article" && (d.id === id || d.id === `thoughts/${id}` || d.id.endsWith(`/thoughts/${id}`)));
      if (!doc) {
        return json({ error: { code: "not_found", message: "Article not found." } }, 404, origin);
      }
      body = fetchDocument(snapshot, { id: doc.id, max_tokens: parseTokenBudget(url) });
    } else if (rawPath === "perspectives") {
      const topic = url.searchParams.get("topic");
      if (!topic) throw new ToolInputError("topic is required");
      body = getPerspective(snapshot, { topic, limit: parseLimit(url, 8, 25), language: url.searchParams.get("language") || undefined });
    } else if (rawPath === "entities") {
      const offset = parseCursor(url.searchParams.get("cursor"));
      const limit = parseLimit(url, 50);
      const type = url.searchParams.get("type");
      let entities = snapshot.entities as any[];
      if (type) entities = entities.filter((e: any) => e.type.toLowerCase() === type.toLowerCase());
      const page = entities.slice(offset, offset + limit);
      body = {
        items: page.map((e: any) => ({ id: e.id, type: e.type, name: e.name, url: e.url || null, description: e.description || null, uri: e.uri })),
        total: entities.length,
        next_cursor: listCursor(offset + page.length, entities.length),
        snapshot_version: snapshot.snapshot_version,
      };
    } else if (segments[0] === "entities" && segments.length === 2) {
      await ensureGraph(snapshot, env, request.url);
      const id = decodeURIComponent(segments[1]);
      const entity = snapshot.entities.find((e: any) => e.id === id);
      if (!entity) return json({ error: { code: "not_found", message: "Entity not found." } }, 404, origin);
      const relations = snapshot.relationships.filter((r: any) => r.subject_id === id || r.object_id === id);
      body = { entity, relationships: relations, snapshot_version: snapshot.snapshot_version };
    } else if (rawPath === "relationships") {
      await ensureGraph(snapshot, env, request.url);
      const offset = parseCursor(url.searchParams.get("cursor"));
      const limit = parseLimit(url, 50);
      const entity = url.searchParams.get("entity");
      const predicate = url.searchParams.get("predicate");
      let relationships = snapshot.relationships as any[];
      if (entity) relationships = relationships.filter((r: any) => r.subject_id === entity || r.object_id === entity);
      if (predicate) relationships = relationships.filter((r: any) => r.predicate === predicate);
      const page = relationships.slice(offset, offset + limit);
      body = {
        items: page,
        total: relationships.length,
        next_cursor: listCursor(offset + page.length, relationships.length),
        snapshot_version: snapshot.snapshot_version,
      };
    } else if (rawPath === "timeline") {
      body = getTimeline(snapshot, {
        topic: url.searchParams.get("topic") || undefined,
        limit: parseLimit(url, 25, 100),
        cursor: url.searchParams.get("cursor") || undefined,
      });
    } else if (rawPath === "context") {
      const topic = url.searchParams.get("topic");
      if (!topic) throw new ToolInputError("topic is required");
      body = getContext(snapshot, {
        topic,
        language: url.searchParams.get("language") || undefined,
        max_tokens: parseTokenBudget(url),
      });
    } else if (rawPath === "updates") {
      body = getUpdates(snapshot, {
        since: url.searchParams.get("since") || undefined,
        cursor: url.searchParams.get("cursor") || undefined,
        limit: parseLimit(url, 20, 100),
      });
    } else if (rawPath === "datasets") {
      const res = await env.ASSETS.fetch(new Request(new URL("/dataset/manifest.json", url).toString()));
      if (!res.ok) throw new ToolInputError("Dataset manifest unavailable");
      body = await res.json();
    } else if (rawPath === "graph") {
      await ensureGraph(snapshot, env, request.url);
      body = {
        schema_version: snapshot.schema_version,
        snapshot_version: snapshot.snapshot_version,
        entities: snapshot.entities,
        relationships: snapshot.relationships,
        triple_count: snapshot.triples.length,
        formats: {
          jsonld: snapshot.base_url + "/graph.jsonld",
          turtle: snapshot.base_url + "/graph.ttl",
          ntriples: snapshot.base_url + "/graph.nt",
        },
      };
    } else if (rawPath === "explore") {
      await ensureGraph(snapshot, env, request.url);
      body = exploreGraph(snapshot, {
        entity: url.searchParams.get("entity") || undefined,
        topic: url.searchParams.get("topic") || undefined,
        depth: url.searchParams.has("depth") ? Number(url.searchParams.get("depth")) : undefined,
        relation: url.searchParams.get("relation") || undefined,
        limit: parseLimit(url, 20, 50),
      });
    } else {
      return json({ error: { code: "not_found", message: "Unknown endpoint. See /openapi.json." } }, 404, origin);
    }

    return json(body, 200, origin, { ETag: etag });
  } catch (error) {
    if (error instanceof ToolInputError) {
      return json({ error: { code: "invalid_request", message: error.message } }, 400, origin);
    }
    return json({ error: { code: "internal_error", message: "Request failed." } }, 500, origin);
  }
};
