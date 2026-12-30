/**
 * Builds out/offline-manifest.json: every public HTML page, the AI View
 * Markdown documents, and the static assets referenced by them. The service
 * worker uses content hashes to sync only changed resources and to skip
 * already-cached files.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const OUT = join(process.cwd(), "out");
if (!existsSync(OUT)) {
  console.log("offline-manifest: out/ missing; skipped");
  process.exit(0);
}

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "_next" || entry.name === "admin") continue;
      walk(full, files);
    } else {
      files.push(full);
    }
  }
  return files;
}

function pagePathFor(rel) {
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return null;
}

const titleFromHtml = (html) => (html.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "").replace(/\s+/g, " ").trim();
const descFromHtml = (html) => (html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] || "").replace(/\s+/g, " ").trim();
const langFromHtml = (html) => (html.match(/<html[^>]*\blang="([^"]+)"/)?.[1] || "en").slice(0, 12);

const files = walk(OUT);
const pages = [];
const paths = new Set();
const assetPaths = new Set();

for (const file of files) {
  const rel = relative(OUT, file).split("\\").join("/");
  const pagePath = pagePathFor(rel);
  if (pagePath) {
    if (rel.startsWith("404") || rel.startsWith("ai/")) continue;
    const html = readFileSync(file, "utf8");
    if (/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html)) continue;
    const buffer = readFileSync(file);
    pages.push({
      path: pagePath,
      kind: "page",
      hash: sha256(buffer),
      bytes: buffer.length,
      title: titleFromHtml(html),
      description: descFromHtml(html),
      lang: langFromHtml(html),
      priority: ["/", "/about/", "/work/", "/work/anyone/", "/thoughts/", "/notes/", "/feedback/", "/ai/"].includes(pagePath) ? 0 : 1,
    });
    paths.add(pagePath);
    for (const match of html.matchAll(/(?:href|src)="(\/[^"#?]+\.(?:css|js|woff2?|ttf|otf|png|jpe?g|webp|avif|svg|ico))"/g)) {
      const asset = match[1];
      if (!asset.startsWith("/_next/") && !asset.startsWith("/fonts/") && !asset.startsWith("/flags/") && !/\.(?:png|jpe?g|webp|avif|svg)$/i.test(asset)) continue;
      assetPaths.add(asset);
    }
  }
}

// AI View Markdown is served at /ai/ and /ai/<section>/; cache the route URL,
// not the .md source filename, so clicking an AI link works offline.
for (const file of files) {
  const rel = relative(OUT, file).split("\\").join("/");
  if (!rel.startsWith("ai/") || !rel.endsWith(".md")) continue;
  const stem = rel.slice("ai/".length, -".md".length);
  const route = stem === "index" ? "/ai/" : `/ai/${stem}/`;
  if (paths.has(route)) continue;
  const buffer = readFileSync(file);
  const text = buffer.toString("utf8");
  const title = (text.match(/^#\s+(.+)$/m)?.[1] || stem.replace(/-/g, " ")).trim();
  const description = (text.match(/^([^#>\n][^\n]*)$/m)?.[1] || "").trim().slice(0, 240);
  pages.push({
    path: route,
    kind: "ai",
    hash: sha256(buffer),
    bytes: buffer.length,
    title,
    description,
    lang: "en",
    priority: 1,
  });
  paths.add(route);
}

pages.sort((a, b) => a.priority - b.priority || a.path.localeCompare(b.path));

const assets = [];
for (const pathname of [...assetPaths].sort()) {
  const file = join(OUT, pathname.replace(/^\//, ""));
  if (!existsSync(file) || !statSync(file).isFile()) continue;
  const buffer = readFileSync(file);
  if (buffer.length > 2 * 1024 * 1024) continue; // keep optional media out of the automatic budget
  assets.push({
    path: pathname,
    kind: /\.(?:png|jpe?g|webp|avif|gif|svg|ico)$/i.test(pathname) ? "image" : "asset",
    hash: sha256(buffer),
    bytes: buffer.length,
  });
}

// Essential discovery / offline fallback / canonical media.
for (const pathname of ["/offline.html", "/offline-manifest.json", "/manifest.webmanifest", "/logo.svg", "/identity/profile.jpg", "/mattia.webp", "/flags/it.svg", "/flags/gb.svg"]) {
  if (assets.some((asset) => asset.path === pathname) || pages.some((page) => page.path === pathname)) continue;
  const file = join(OUT, pathname.replace(/^\//, ""));
  if (!existsSync(file)) continue;
  const buffer = readFileSync(file);
  assets.push({ path: pathname, kind: "asset", hash: sha256(buffer), bytes: buffer.length });
}

const manifestCore = {
  pages,
  assets,
};
const manifest = {
  version: sha256(JSON.stringify(manifestCore)).slice(0, 24),
  generatedAt: new Date().toISOString(),
  ...manifestCore,
  counts: {
    pages: pages.length,
    aiDocuments: pages.filter((page) => page.kind === "ai").length,
    assets: assets.length,
    pagesBytes: pages.reduce((sum, page) => sum + page.bytes, 0),
    assetsBytes: assets.reduce((sum, asset) => sum + asset.bytes, 0),
  },
};
writeFileSync(join(OUT, "offline-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(
  `offline-manifest: ${manifest.counts.pages} pages (${manifest.counts.aiDocuments} AI docs), ${manifest.counts.assets} assets, ` +
    `${((manifest.counts.pagesBytes + manifest.counts.assetsBytes) / 1024 / 1024).toFixed(1)} MB total`,
);
