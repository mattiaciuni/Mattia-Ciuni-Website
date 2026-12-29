// Inject the ViewSwitch tooltip metrics into every exported HTML page.
//
// ViewSwitch is a client component, so its first server render has no runtime
// metrics. Visitors without JavaScript still need the tooltip text and data.
// This postbuild step fills it from out/ai/metrics.json, then recomputes the
// metrics until the figures in the tooltip and the final HTML agree exactly.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "out");
const metricsFile = join(out, "ai", "metrics.json");
const indexPath = join(out, "ai", "index.json");

if (!existsSync(metricsFile)) {
  console.error("view tooltip: out/ai/metrics.json is missing; run gen-ai-view first");
  process.exit(1);
}

const locales = new Set(["en", "it", "fr", "es", "de"]);
const CHARS_PER_TOKEN = 4;
const ESC = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) walk(file, files);
    else if (entry.name.endsWith(".html")) files.push(file);
  }
  return files;
}

// Same path mapping as lib/ai-view.ts basePath.
function pageKey(file) {
  let rel = relative(out, file).split(sep).join("/");
  if (rel.endsWith("/index.html")) rel = rel.slice(0, -"/index.html".length);
  else if (rel === "index.html") rel = "";
  else rel = rel.replace(/\.html$/, "");
  if (!rel) return "/";
  const parts = rel.split("/").filter(Boolean);
  // An index.html at a directory root becomes `dir/index` in the walk above;
  // strip the trailing index segment so `/about/index` maps to `/about`.
  if (parts[parts.length - 1] === "index") parts.pop();
  if (parts.length && locales.has(parts[0])) parts.shift();
  return parts.length ? `/${parts.join("/")}` : "/";
}

function pageKeyWithSlash(key) {
  return key.endsWith("/") ? key : `${key}/`;
}

function pagePathFromKey(key) {
  if (key === "/") return join(out, "index.html");
  return join(out, ...key.replace(/^\/|\/$/g, "").split("/"), "index.html");
}

function aiPathForHuman(key) {
  if (key === "/") return "/ai/";
  if (key === "/about/") return "/ai/about/";
  if (key === "/thoughts/") return "/ai/articles/";
  if (key.startsWith("/thoughts/")) return `/ai/articles/${key.slice("/thoughts/".length)}`;
  if (key === "/notes/") return "/ai/notes/";
  if (key.startsWith("/notes/")) return `/ai/notes/${key.slice("/notes/".length)}`;
  if (key === "/feedback/") return "/ai/feedback/";
  if (key === "/work/") return "/ai/work/";
  if (key === "/research/") return "/ai/research/";
  return null;
}

function tooltipHtml(m) {
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const safe = (n) => ESC(String(n));
  return (
    `<p>Human View: ${safe(fmt(m.humanRawTokens))} tokens (raw HTML)</p>` +
    `<p>AI View: ${safe(fmt(m.aiRawTokens))} tokens (raw HTML)</p>` +
    `<p>Saved: ${safe(fmt(m.savedRawTokens))} tokens · ${safe(m.reductionPercent)}% less markup</p>` +
    `<p>Response size: ${safe((m.humanBytes / 1024).toFixed(1))} KB → ${safe((m.aiBytes / 1024).toFixed(1))} KB</p>` +
    `<p class="mt-1 border-t border-[#69B8ED]/20 pt-1 text-[9px] opacity-80">` +
    `Extracted content: ${safe(fmt(m.humanContentTokens))} → ${safe(fmt(m.aiContentTokens))} tokens. Estimate at ~4 characters per token; providers tokenize differently.</p>`
  );
}

function extractText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const tokens = (text) => Math.ceil(text.length / CHARS_PER_TOKEN);

function recomputeMetrics(oldMetrics) {
  const next = JSON.parse(JSON.stringify(oldMetrics));
  for (const [key, old] of Object.entries(oldMetrics.pages)) {
    const humanFile = pagePathFromKey(key);
    const aiPath = aiPathForHuman(key);
    if (!existsSync(humanFile) || !aiPath) continue;
    const aiFile = join(out, aiPath.replace(/^\/|\/$/g, ""), "index.html");
    if (!existsSync(aiFile)) continue;
    const humanHtml = readFileSync(humanFile, "utf8");
    const aiHtml = readFileSync(aiFile, "utf8");
    const humanRawTokens = tokens(humanHtml);
    const aiRawTokens = tokens(aiHtml);
    const savedRawTokens = humanRawTokens - aiRawTokens;
    next.pages[key] = {
      humanRawTokens,
      humanContentTokens: tokens(extractText(humanHtml)),
      aiRawTokens,
      aiContentTokens: tokens(extractText(aiHtml)),
      savedRawTokens,
      reductionPercent: humanRawTokens > 0 ? Math.round((savedRawTokens / humanRawTokens) * 1000) / 10 : 0,
      humanBytes: Buffer.byteLength(humanHtml),
      aiBytes: Buffer.byteLength(aiHtml),
    };
  }
  const values = Object.values(next.pages);
  const sum = (pick) => values.reduce((acc, m) => acc + pick(m), 0);
  next.summary = {
    humanRawTokens: sum((m) => m.humanRawTokens),
    humanContentTokens: sum((m) => m.humanContentTokens),
    aiRawTokens: sum((m) => m.aiRawTokens),
    aiContentTokens: sum((m) => m.aiContentTokens),
    savedRawTokens: sum((m) => m.savedRawTokens),
    reductionPercent: 0,
    humanBytes: sum((m) => m.humanBytes),
    aiBytes: sum((m) => m.aiBytes),
  };
  next.summary.reductionPercent = next.summary.humanRawTokens
    ? Math.round((next.summary.savedRawTokens / next.summary.humanRawTokens) * 1000) / 10
    : 0;
  return next;
}

const humanFiles = walk(out).filter((file) => !file.startsWith(join(out, "ai") + sep));
const filesWithTooltip = humanFiles.filter((file) => readFileSync(file, "utf8").includes("data-view-tooltip-inner"));
const markerRe = /(<div\b[^>]*data-view-tooltip-inner[^>]*>)([\s\S]*?)(<\/div>)/;
const fallback = readFileSync(filesWithTooltip[0], "utf8").match(markerRe)?.[2] ?? "";

let metrics = JSON.parse(readFileSync(metricsFile, "utf8"));
let stable = false;
let iterations = 0;

for (let i = 0; i < 10; i++) {
  iterations += 1;
  for (const file of filesWithTooltip) {
    const html = readFileSync(file, "utf8");
    const key = pageKeyWithSlash(pageKey(file));
    const data = metrics.pages[key] || metrics.summary;
    const inner = data ? tooltipHtml(data) : fallback;
    const updated = html.replace(markerRe, (_m, open, _old, close) => `${open}${inner}${close}`);
    if (updated !== html) writeFileSync(file, updated, "utf8");
  }
  const next = recomputeMetrics(metrics);
  const same = JSON.stringify(next.pages) === JSON.stringify(metrics.pages) &&
    JSON.stringify(next.summary) === JSON.stringify(metrics.summary);
  metrics = next;
  writeFileSync(metricsFile, JSON.stringify(metrics, null, 2) + "\n", "utf8");
  if (same) {
    stable = true;
    break;
  }
}

if (existsSync(indexPath)) {
  const index = JSON.parse(readFileSync(indexPath, "utf8"));
  index.summary = metrics.summary;
  writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n", "utf8");
}

console.log(
  `view tooltip: filled ${filesWithTooltip.length} pages in ${iterations} pass(es), metrics ${stable ? "stable" : "NOT STABLE"}`
);
if (!stable) process.exit(1);
