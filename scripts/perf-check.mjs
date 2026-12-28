// Local lab performance check against the static export in out/.
// Serves files with gzip like Cloudflare Pages, then measures LCP, CLS,
// long tasks, request count and transferred bytes in headless Chromium.
// This is lab data, not field data. Usage:
//   node scripts/perf-check.mjs [--json path]
import http from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const outDir = join(process.cwd(), "out");
const jsonIndex = process.argv.indexOf("--json");
const jsonPath = jsonIndex >= 0 ? process.argv[jsonIndex + 1] : null;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};
const COMPRESS = new Set([".html", ".js", ".css", ".json", ".xml", ".txt", ".md", ".svg"]);

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let file = normalize(join(outDir, decodeURIComponent(url.pathname)));
    if (!file.startsWith(outDir)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) {
      res.writeHead(404, { "content-type": "text/plain" }).end("not found");
      return;
    }
    const ext = extname(file);
    const type = MIME[ext] || "application/octet-stream";
    const body = readFileSync(file);
    const accept = String(req.headers["accept-encoding"] || "");
    if (COMPRESS.has(ext) && accept.includes("gzip")) {
      const gz = gzipSync(body, { level: 9 });
      res.writeHead(200, { "content-type": type, "content-encoding": "gzip", "cache-control": ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable" });
      res.end(gz);
    } else {
      res.writeHead(200, { "content-type": type, "cache-control": ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable" });
      res.end(body);
    }
  } catch {
    res.writeHead(500).end();
  }
});
await new Promise((resolve) => server.listen(4180, "127.0.0.1", resolve));
const base = "http://127.0.0.1:4180";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || findBrowser(),
});

function findBrowser() {
  const local = process.env.LOCALAPPDATA;
  for (const version of ["1259", "1254"]) {
    for (const rel of [
      `ms-playwright/chromium-${version}/chrome-win64/chrome.exe`,
      `ms-playwright/chromium_headless_shell-${version}/chrome-headless-shell-win64/chrome-headless-shell.exe`,
    ]) {
      const p = join(local || "", rel);
      if (local && existsSync(p)) return p;
    }
  }
  return undefined;
}

const pages = [
  ["home", "/"],
  ["article", "/thoughts/why-im-building-knowcomputer/"],
  ["about", "/about/"],
  ["work", "/work/tominds/"],
  ["link", "/link/"],
  ["feedback", "/feedback/"],
  ["localized-it", "/it/"],
];
const profiles = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, dpr: 1, cpu: 1, network: null },
  { name: "mobile", viewport: { width: 390, height: 844 }, dpr: 2, cpu: 4, network: { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 } },
];

const results = {};
for (const profile of profiles) {
  for (const [name, path] of pages) {
    const context = await browser.newContext({ viewport: profile.viewport, deviceScaleFactor: profile.dpr, isMobile: profile.name === "mobile", hasTouch: profile.name === "mobile" });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__perf = { lcp: 0, lcpElement: "", cls: 0, longTasks: 0, longTaskMs: 0 };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            window.__perf.lcp = e.startTime;
            const el = e.element;
            window.__perf.lcpElement = el ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className ? "." + String(el.className).split(" ").slice(0, 3).join(".") : ""}` : e.url || "";
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) { window.__perf.longTasks += 1; window.__perf.longTaskMs += e.duration; }
        }).observe({ type: "longtask", buffered: true });
      } catch {
        // PerformanceObserver unavailable: the counters stay at zero.
      }
    });
    const cdp = await context.newCDPSession(page);
    if (profile.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
    if (profile.network) {
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", profile.network);
    }
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    const data = await page.evaluate(() => {
      const res = performance.getEntriesByType("resource");
      const byType = { js: 0, css: 0, font: 0, image: 0, other: 0 };
      let requests = res.length + 1;
      for (const r of res) {
        const ext = (new URL(r.name)).pathname.split(".").pop()?.toLowerCase() || "";
        const bytes = r.transferSize || r.encodedBodySize || 0;
        if (ext === "js") byType.js += bytes;
        else if (ext === "css") byType.css += bytes;
        else if (ext === "woff2" || ext === "woff" || ext === "ttf") byType.font += bytes;
        else if (["png", "jpg", "jpeg", "webp", "avif", "svg", "gif"].includes(ext)) byType.image += bytes;
        else byType.other += bytes;
      }
      const nav = performance.getEntriesByType("navigation")[0];
      const perf = window.__perf || {};
      return {
        lcpMs: Math.round(perf.lcp || 0),
        cls: Number((perf.cls || 0).toFixed(4)),
        lcpElement: perf.lcpElement || "",
        longTasks: perf.longTasks || 0,
        longTaskMs: Math.round(perf.longTaskMs || 0),
        ttfbMs: Math.round(nav ? nav.responseStart : 0),
        domNodes: document.querySelectorAll("*").length,
        requests,
        transferKB: byType,
        totalKB: Math.round(Object.values(byType).reduce((a, b) => a + b, 0) / 1024),
        htmlGzipKB: Math.round((nav?.transferSize || 0) / 1024),
      };
    });
    results[`${name}:${profile.name}`] = data;
    await context.close();
  }
}
await browser.close();
await new Promise((resolve) => server.close(resolve));
const text = JSON.stringify(results, null, 2);
console.log(text);
if (jsonPath) writeFileSync(jsonPath, text + "\n");
