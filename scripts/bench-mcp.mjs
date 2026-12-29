#!/usr/bin/env node
// Local benchmark of the public MCP endpoint on the Cloudflare Pages runtime.
// Not a load test: sequential requests against the local wrangler dev server.
//   node scripts/bench-mcp.mjs
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.BENCH_PORT || 8792);
const BASE = process.env.MCP_BASE_URL || `http://127.0.0.1:${PORT}`;
let child = null;

if (!process.env.MCP_BASE_URL) {
  child = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["wrangler", "pages", "dev", "out", "--port", String(PORT), "--ip", "127.0.0.1"], {
    cwd: ROOT,
    stdio: "ignore",
    shell: process.platform === "win32",
  });
}

async function waitForServer(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/v1/health`);
      if (res.ok) return true;
    } catch {
      /* not ready */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(1));
}

async function post(body) {
  const started = performance.now();
  const res = await fetch(`${BASE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { ms: performance.now() - started, bytes: Buffer.byteLength(text), status: res.status, text };
}

const ready = await waitForServer();
if (!ready) {
  console.error("server not reachable");
  if (child) child.kill();
  process.exit(1);
}

const calls = {
  initialize: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "bench", version: "1" } } },
  tools_list: { jsonrpc: "2.0", id: 2, method: "tools/list" },
  get_profile: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_profile", arguments: {} } },
  get_company: { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "get_company", arguments: { max_tokens: 1000 } } },
  search: { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "search", arguments: { query: "deterministic authorization for AI agents", limit: 5 } } },
  fetch: { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "fetch", arguments: { id: "thoughts/deterministic-authorization-for-ai-agents", max_tokens: 1200 } } },
  explore: { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "explore", arguments: { entity: "Anyone", depth: 2, limit: 10 } } },
  get_context: { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "get_context", arguments: { topic: "agent authorization", max_tokens: 800 } } },
};

const results = {};
for (const [name, body] of Object.entries(calls)) {
  const first = await post(body);
  const samples = [];
  let bytes = first.bytes;
  for (let i = 0; i < 15; i++) {
    const r = await post(body);
    samples.push(r.ms);
    bytes = r.bytes;
  }
  results[name] = {
    cold_ms: Number(first.ms.toFixed(1)),
    warm_p50_ms: percentile(samples, 50),
    warm_p95_ms: percentile(samples, 95),
    warm_p99_ms: percentile(samples, 99),
    response_bytes: bytes,
    estimated_tokens: Math.ceil(bytes / 4),
    http_status: first.status,
  };
}

const report = {
  generated_at: new Date().toISOString(),
  method: "sequential requests against local wrangler pages dev of out/ (not production, not a load test)",
  samples_per_endpoint: 15,
  results,
};
const outFile = join(ROOT, "out", "mcp-benchmark.json");
writeFileSync(outFile, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (child) child.kill();
