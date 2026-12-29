#!/usr/bin/env node
// Measured performance, token-efficiency and retrieval quality benchmark.
// Runs against the local Cloudflare Pages runtime; numbers are local lab
// measurements, not production edge latency or provider token counts.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const BASE = process.env.MCP_BASE_URL || "http://127.0.0.1:8788";
const snapshot = JSON.parse(readFileSync(join(OUT, "knowledge/snapshot.json"), "utf8"));
const docs = snapshot.documents;
const docById = new Map(docs.map((d) => [d.id, d]));
let ipCounter = 0;
const nextIp = () => `10.${100 + Math.floor(ipCounter / 60000)}.${Math.floor(ipCounter / 250) % 250}.${(ipCounter++ % 250) + 1}`;
const est = (s) => Math.ceil(String(s).length / 4);

async function mcp(method, params) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "CF-Connecting-IP": nextIp() },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const text = await res.text();
  const ms = performance.now() - t0;
  return { ms, status: res.status, bytes: Buffer.byteLength(text), text, json: JSON.parse(text) };
}
async function rest(path) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`, { headers: { "CF-Connecting-IP": nextIp() } });
  const text = await res.text();
  return { ms: performance.now() - t0, status: res.status, bytes: Buffer.byteLength(text), text, json: JSON.parse(text) };
}
function stats(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return { n: values.length, mean: +mean.toFixed(2), p50: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), p99: +at(0.99).toFixed(2), min: +sorted[0].toFixed(2), max: +sorted[sorted.length - 1].toFixed(2) };
}

const results = {
  generated_at: new Date().toISOString(),
  environment: {
    runtime: "Cloudflare Pages local runtime (wrangler pages dev), Node " + process.version,
    base_url: BASE,
    note: "Local lab measurement. Excludes network latency and production edge distribution. Token counts use ~4 characters/token; providers tokenize differently.",
  },
  snapshot: { version: snapshot.snapshot_version, documents: docs.length, entities: snapshot.entities.length, triples: snapshot.triples.length },
};

// warm-up
for (let i = 0; i < 5; i++) await mcp("ping", {});

// instructions / tools overhead
const init = await mcp("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "bench", version: "1" } });
const toolsList = await mcp("tools/list", {});
results.tool_definition_overhead = {
  initialize_response_bytes: init.bytes,
  initialize_estimated_tokens: est(init.text),
  tools_list_bytes: toolsList.bytes,
  tools_list_estimated_tokens: est(toolsList.text),
  tool_count: toolsList.json.result.tools.length,
};

// latency measurements
const searchQueries = ["agent authorization", "deterministic policy engine", "Anyone human intelligence economy", "Noesia Know Computer", "idempotent payments"];
const searchLatency = [];
const searchBytes = [];
for (let i = 0; i < 100; i++) {
  const r = await mcp("tools/call", { name: "search", arguments: { query: searchQueries[i % searchQueries.length], limit: 8 } });
  searchLatency.push(r.ms);
  searchBytes.push(r.bytes);
}
results.search_latency_ms = stats(searchLatency);
results.search_response_bytes = { mean: Math.round(searchBytes.reduce((a, b) => a + b, 0) / searchBytes.length), max: Math.max(...searchBytes) };

const articles = docs.filter((d) => d.content_type === "article" && d.word_count > 500 && d.language === "en").slice(0, 5);
const fetchLatency = [];
const fetchBytes = [];
for (let i = 0; i < 100; i++) {
  const r = await mcp("tools/call", { name: "fetch", arguments: { id: articles[i % articles.length].id, max_tokens: 1500 } });
  fetchLatency.push(r.ms);
  fetchBytes.push(r.bytes);
}
results.fetch_latency_ms = stats(fetchLatency);
results.fetch_response_bytes = { mean: Math.round(fetchBytes.reduce((a, b) => a + b, 0) / fetchBytes.length), max: Math.max(...fetchBytes) };

const restLatency = [];
for (let i = 0; i < 100; i++) {
  const r = await rest(i % 2 ? "/api/v1/health" : "/api/v1/search?q=agent%20authorization&limit=8");
  restLatency.push(r.ms);
}
results.rest_latency_ms = stats(restLatency);

// token comparison: conventional HTML vs markdown card vs AI View vs MCP fetch
results.token_comparison = [];
for (const doc of articles.slice(0, 3)) {
  const htmlPath = join(OUT, doc.id, "index.html");
  const html = existsSync(htmlPath) ? readFileSync(htmlPath, "utf8") : "";
  const mdPath = join(OUT, doc.id + ".md");
  const card = existsSync(mdPath) ? readFileSync(mdPath, "utf8") : "";
  const aiPath = join(OUT, "ai/articles", doc.id.split("/").pop(), "index.html");
  const aiHtml = existsSync(aiPath) ? readFileSync(aiPath, "utf8") : "";
  const mcpFetch = await mcp("tools/call", { name: "fetch", arguments: { id: doc.id, max_tokens: 4000 } });
  const mcpJson = mcpFetch.text;
  const structured = mcpFetch.json.result.structuredContent;
  results.token_comparison.push({
    id: doc.id,
    title: doc.title,
    conventional_html: { bytes: Buffer.byteLength(html), estimated_tokens: est(html) },
    markdown_card: { bytes: Buffer.byteLength(card), estimated_tokens: est(card) },
    ai_view_html: { bytes: Buffer.byteLength(aiHtml), estimated_tokens: est(aiHtml) },
    mcp_fetch_response: { bytes: mcpFetch.bytes, estimated_tokens: est(mcpJson) },
    mcp_content_only: { bytes: Buffer.byteLength(structured.content || ""), estimated_tokens: est(structured.content || "") },
    reduction_vs_html_percent: Number((100 - (est(mcpJson) / Math.max(1, est(html))) * 100).toFixed(1)),
    markdown_vs_html_percent: Number((100 - (est(card) / Math.max(1, est(html))) * 100).toFixed(1)),
  });
}

// search relevance evaluation
const evalSet = [
  ["deterministic authorization for ai agents", "thoughts/deterministic-authorization-for-ai-agents"],
  ["why ai agents need permission systems", "thoughts/why-ai-agents-need-permission-systems"],
  ["Noesia is now Know Computer", "notes/noesia-is-now-know-computer"],
  ["hash chained ledger audit trail agent payments", "thoughts/why-agent-payments-need-an-append-only-audit-trail"],
  ["idempotent payments for ai agents", "notes/idempotent-payments-for-ai-agents"],
  ["Anyone human intelligence economy", "work/anyone"],
  ["who is Mattia Ciuni", "about"],
  ["personal context layer Know Computer", "thoughts/why-im-building-knowcomputer"],
  ["revocation stop an agent mid flight", "thoughts/revocation-how-to-stop-an-agent-mid-flight"],
  ["no llm in the authorization path", "thoughts/no-llm-in-the-authorization-path"],
  ["merchants tell an agent from a human", "thoughts/only-23-percent-of-merchants-can-tell-an-agent-from-a-human"],
  ["artifact based hiring", "thoughts/artifact-based-hiring"],
].filter(([, id]) => docById.has(id));
let hitsAt1 = 0;
let hitsAt3 = 0;
const perQuery = [];
for (const [query, expected] of evalSet) {
  const r = await mcp("tools/call", { name: "search", arguments: { query, limit: 5 } });
  const ids = (r.json.result.structuredContent.results || []).map((x) => x.id);
  const rank = ids.indexOf(expected) + 1;
  if (rank === 1) hitsAt1++;
  if (rank > 0 && rank <= 3) hitsAt3++;
  perQuery.push({ query, expected, rank: rank || null, top3: ids.slice(0, 3) });
}
results.search_relevance = {
  queries: evalSet.length,
  hit_at_1: hitsAt1,
  hit_at_3: hitsAt3,
  hit_at_1_rate: +(hitsAt1 / evalSet.length).toFixed(3),
  hit_at_3_rate: +(hitsAt3 / evalSet.length).toFixed(3),
  queries_detail: perQuery,
};

// end-to-end context vs raw page
const context = await mcp("tools/call", { name: "get_context", arguments: { topic: "deterministic authorization for AI agents", max_tokens: 1200 } });
const rawPages = docs
  .filter((d) => ["thoughts/deterministic-authorization-for-ai-agents", "thoughts/why-ai-agents-need-permission-systems", "notes/idempotent-payments-for-ai-agents"].includes(d.id))
  .map((d) => {
    const p = join(OUT, d.id, "index.html");
    return existsSync(p) ? est(readFileSync(p, "utf8")) : 0;
  })
  .reduce((a, b) => a + b, 0);
results.context_vs_raw_pages = {
  topic: "deterministic authorization for AI agents",
  mcp_context_estimated_tokens: context.json.result.structuredContent.meta.estimated_tokens,
  raw_html_pages_estimated_tokens: rawPages,
  reduction_percent: Number((100 - (context.json.result.structuredContent.meta.estimated_tokens / Math.max(1, rawPages)) * 100).toFixed(1)),
};

const target = join(ROOT, "docs", "knowledge-benchmarks.json");
writeFileSync(target, JSON.stringify(results, null, 2) + "\n");
console.log(JSON.stringify({
  snapshot: results.snapshot,
  search: results.search_latency_ms,
  fetch: results.fetch_latency_ms,
  rest: results.rest_latency_ms,
  relevance: { hit_at_1: results.search_relevance.hit_at_1_rate, hit_at_3: results.search_relevance.hit_at_3_rate, queries: results.search_relevance.queries },
  token_reduction: results.token_comparison.map((t) => ({ id: t.id, html_tokens: t.conventional_html.estimated_tokens, mcp_tokens: t.mcp_fetch_response.estimated_tokens, reduction: t.reduction_vs_html_percent })),
  context_reduction_percent: results.context_vs_raw_pages.reduction_percent,
}, null, 2));
