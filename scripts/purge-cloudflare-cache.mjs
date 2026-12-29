#!/usr/bin/env node
// Targeted Cloudflare cache purge for knowledge and MCP surfaces.
// Requires CLOUDFLARE_API_TOKEN (Zone.Cache Purge) and CLOUDFLARE_ZONE_ID.
// Does not purge the whole zone; only the listed public knowledge URLs.
const token = process.env.CLOUDFLARE_API_TOKEN;
const zone = process.env.CLOUDFLARE_ZONE_ID;
if (!token || !zone) {
  console.error("Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID to purge targeted knowledge URLs.");
  process.exit(2);
}
const files = [
  "https://mattiaciuni.com/knowledge/edge.json",
  "https://mattiaciuni.com/knowledge/graph.json",
  "https://mattiaciuni.com/knowledge/manifest.json",
  "https://mattiaciuni.com/knowledge/snapshot.json",
  "https://mattiaciuni.com/knowledge/updates.json",
  "https://mattiaciuni.com/.well-known/mcp.json",
  "https://mattiaciuni.com/.well-known/openapi.json",
  "https://mattiaciuni.com/llms.txt",
  "https://mattiaciuni.com/ai/index.json",
  "https://mattiaciuni.com/identity.jsonld",
  "https://mattiaciuni.com/mcp/",
  "https://mattiaciuni.com/mcp",
];
const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ files }),
});
const body = await res.json();
console.log(res.status, JSON.stringify(body));
if (!res.ok || body?.success === false) process.exit(1);
