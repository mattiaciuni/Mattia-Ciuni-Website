// AI View acceptance checks: raw HTTP plus Chromium with JavaScript disabled.
// Run after `npm run build`.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "out");
const BRAND = JSON.parse(
  readFileSync(join(OUT, "ai", "index.json"), "utf8")
);
const metrics = JSON.parse(readFileSync(join(OUT, "ai", "metrics.json"), "utf8"));
const REPORT = { pass: 0, fail: 0, failures: [], groups: {} };
let group = "general";

function check(name, ok, detail = "") {
  REPORT.groups[group] ??= { pass: 0, fail: 0 };
  if (ok) {
    REPORT.pass++;
    REPORT.groups[group].pass++;
  } else {
    REPORT.fail++;
    REPORT.groups[group].fail++;
    REPORT.failures.push({ group, name, detail });
  }
  console.log(`${ok ? "PASS" : "FAIL"} [${group}] ${name}${detail && !ok ? ` — ${detail}` : ""}`);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let rel = decodeURIComponent(url.pathname);
    if (!rel.startsWith("/")) rel = `/${rel}`;
    const target = resolve(OUT, `.${normalize(rel)}`);
    if (!target.startsWith(OUT) && target !== OUT) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    let file = target;
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!url.pathname.endsWith("/")) {
        res.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end();
        return;
      }
      file = join(file, "index.html");
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      const notFound = join(OUT, "404.html");
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      res.end(existsSync(notFound) ? readFileSync(notFound) : "Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(readFileSync(file));
  } catch (error) {
    res.writeHead(500).end(String(error));
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
const BASE = `http://127.0.0.1:${address.port}`;
const PROD = "https://mattiaciuni.com";

const htmlFiles = [];
function walk(dir, base = "") {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(p, rel);
    else if (entry.name.endsWith(".html")) htmlFiles.push(rel);
  }
}
walk(OUT);

const aiHtmlFiles = htmlFiles.filter((f) => f.startsWith("ai/"));
const aiUrlForFile = (rel) => {
  const dir = rel.replace(/index\.html$/, "").replace(/\/$/, "");
  return `/${dir}/`;
};
const humanUrlForFile = (rel) => {
  const dir = rel.replace(/\/?index\.html$/, "").replace(/\/$/, "");
  return dir ? `/${dir}/` : "/";
};

async function get(pathname, headers = {}) {
  const response = await fetch(BASE + pathname, { headers });
  const text = await response.text();
  return { status: response.status, type: response.headers.get("content-type") || "", text };
}

function hrefs(html) {
  return [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
}

function canonicalOf(html) {
  return html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1] || "";
}

// ---- raw HTTP: all AI View pages -----------------------------------------
const internalUrls = new Map();
for (const rel of aiHtmlFiles) {
  const url = aiUrlForFile(rel);
  const r = await get(url);
  const local = rel.replace(/\\/g, "/");
  const pure =
    r.status === 200 &&
    r.type.startsWith("text/html") &&
    r.text.toLowerCase().startsWith("<!doctype html>") &&
    !/<script\b|<style\b|<img\b|<svg\b|<link\b[^>]*rel="stylesheet"|\sstyle=|\son[a-z]+\s*=/i.test(r.text) &&
    !/<link\b[^>]*rel="preload"/i.test(r.text);
  check(`raw AI ${url} is 200 and pure semantic HTML`, pure, `status=${r.status} type=${r.type}`);
  const viewport = /<meta name="viewport" content="width=device-width, initial-scale=1">/.test(r.text);
  check(`raw AI ${url} has a mobile viewport`, viewport);
  const canon = canonicalOf(r.text);
  const canonicalOk = canon.startsWith(`${PROD}/`) && !canon.includes("/ai/");
  check(`raw AI ${url} canonical is the Human View URL`, canonicalOk, canon);
  const humanPath = canon.replace(PROD, "");
  const hr = await get(humanPath);
  check(`raw Human ${humanPath} for ${url} is 200`, hr.status === 200, `status=${hr.status}`);
  check(
    `raw AI ${url} canonical matches the Human View canonical`,
    canonicalOf(hr.text) === canon,
    `ai=${canon} human=${canonicalOf(hr.text)}`
  );
  const alt = r.text.match(/<link rel="alternate" type="text\/html" href="([^"]+)">/)?.[1] || "";
  check(`raw AI ${url} alternate HTML URL is its own AI URL`, alt === `${PROD}${url}`, alt);
  check(
    `raw AI ${url} contains its Human View link`,
    hrefs(r.text).includes(humanPath),
    `expected ${humanPath}`
  );
  for (const href of hrefs(r.text)) {
    if (/^(mailto:|#)/.test(href)) continue;
    if (href === "https://anyoneis.com" || href === "https://anyoneis.com/") continue;
    let target = href;
    if (href.startsWith(PROD)) target = href.slice(PROD.length);
    if (/^https?:\/\//.test(target)) {
      // Articles legitimately cite external sources; only retired-brand hosts are wrong.
      const retired = "to" + "minds";
      check(`raw AI ${url} external link is not a retired brand host`, !href.toLowerCase().includes(retired), href);
      continue;
    }
    if (!target.startsWith("/")) continue;
    internalUrls.set(target, (internalUrls.get(target) || []).concat(url));
  }
  if (local === "ai/index.html") {
    check("AI home has no CSS/JS dependency and lists key sections", pure && /href="\/ai\/articles\/"/.test(r.text) && /href="\/llms\.txt"/.test(r.text));
  }
}
check("raw AI HTML page count", aiHtmlFiles.length === 63, `got ${aiHtmlFiles.length}`);

// Fetch every distinct internal URL linked from AI pages.
let brokenInternal = [];
for (const target of [...internalUrls.keys()].sort()) {
  const r = await get(target);
  if (r.status !== 200) brokenInternal.push({ target, status: r.status });
}
check(
  `raw all ${internalUrls.size} distinct internal links used by AI pages resolve with status 200`,
  brokenInternal.length === 0,
  JSON.stringify(brokenInternal.slice(0, 10))
);

// ---- raw HTTP: machine files ---------------------------------------------
for (const pathname of ["/ai/index.json", "/ai/metrics.json", "/llms.txt", "/llms-full.txt"]) {
  const r = await get(pathname);
  check(`raw ${pathname} is 200 and non-empty`, r.status === 200 && r.text.trim().length > 0, `status=${r.status}`);
}
const rawIndex = await get("/ai/index.json");
const rawMetrics = await get("/ai/metrics.json");
let parsedIndex = null;
let parsedMetrics = null;
try {
  parsedIndex = JSON.parse(rawIndex.text);
} catch {}
try {
  parsedMetrics = JSON.parse(rawMetrics.text);
} catch {}
check("raw /ai/index.json is valid JSON with brand Anyone and 63 pages", parsedIndex?.brand?.name === "Anyone" && parsedIndex?.brand?.domain === "anyoneis.com" && parsedIndex?.pages?.length === 63, JSON.stringify(parsedIndex?.brand));
check("raw /ai/index.json counts articles=47 notes=9 feedback=1", parsedIndex?.counts?.articles === 47 && parsedIndex?.counts?.notes === 9 && parsedIndex?.counts?.feedback === 1, JSON.stringify(parsedIndex?.counts));
check("raw /ai/metrics.json is valid JSON with 62 page entries", !!parsedMetrics && Object.keys(parsedMetrics.pages || {}).length === 62 && parsedMetrics.summary?.reductionPercent >= 80, `pages=${Object.keys(parsedMetrics?.pages || {}).length}`);
const rawLlms = await get("/llms.txt");
const rawLlmsFull = await get("/llms-full.txt");
check("raw /llms.txt has canonical brand and AI View entry", rawLlms.text.includes("Canonical brand: Anyone") && rawLlms.text.includes("https://anyoneis.com") && rawLlms.text.includes("/ai/"), "missing expected text");
check("raw /llms-full.txt begins with Anyone and contains all 47 articles", rawLlmsFull.text.includes("Anyone") && (rawLlmsFull.text.match(/^## /gm) || []).length >= 47);

// ---- raw HTTP: Human footer switch, tooltip data, AI links --------------
const humanPages = [
  { path: "/", key: "/", ai: "/ai/", aiCanonical: `${PROD}/` },
  { path: "/about/", key: "/about/", ai: "/ai/about/", aiCanonical: `${PROD}/about/` },
  { path: "/thoughts/", key: "/thoughts/", ai: "/ai/articles/", aiCanonical: `${PROD}/thoughts/` },
  { path: "/thoughts/money-layer-for-ai-agents/", key: "/thoughts/money-layer-for-ai-agents/", ai: "/ai/articles/money-layer-for-ai-agents/", aiCanonical: `${PROD}/thoughts/money-layer-for-ai-agents/` },
  { path: "/notes/about-the-name/", key: "/notes/about-the-name/", ai: "/ai/notes/about-the-name/", aiCanonical: `${PROD}/notes/about-the-name/` },
  { path: "/feedback/", key: "/feedback/", ai: "/ai/feedback/", aiCanonical: `${PROD}/feedback/` },
  { path: "/work/", key: "/work/", ai: "/ai/work/", aiCanonical: `${PROD}/work/` },
  { path: "/work/anyone/", key: null, ai: "/ai/work/", aiCanonical: `${PROD}/work/` },
  { path: "/it/", key: "/", ai: "/ai/", aiCanonical: `${PROD}/` },
  { path: "/privacy/", key: null, ai: "/ai/", aiCanonical: `${PROD}/` },
  { path: "/en/p/press/", key: null, ai: "/ai/", aiCanonical: `${PROD}/` },
];

function tooltipInner(html) {
  return html.match(/<div[^>]*data-view-tooltip-inner[^>]*>([\s\S]*?)<\/div>/)?.[1] || "";
}
function tooltipPlain(html) {
  return tooltipInner(html).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
function expectedTooltip(m) {
  const fmt = (n) => Number(n).toLocaleString("en-US");
  return `Human View: ${fmt(m.humanRawTokens)} tokens (raw HTML) AI View: ${fmt(m.aiRawTokens)} tokens (raw HTML) Saved: ${fmt(m.savedRawTokens)} tokens · ${m.reductionPercent}% less markup Response size: ${(m.humanBytes / 1024).toFixed(1)} KB → ${(m.aiBytes / 1024).toFixed(1)} KB Extracted content: ${fmt(m.humanContentTokens)} → ${fmt(m.aiContentTokens)} tokens. Estimate at ~4 characters per token; providers tokenize differently.`;
}
function switchHref(html) {
  return html.match(/<button[^>]*aria-describedby="view-switch-tooltip"[^>]*>[\s\S]*?<\/button><a href="([^"]+)"/)?.[1] || "";
}
function forAiHref(html) {
  return html.match(/For AI: <a href="([^"]+)">[^<]+<\/a>/)?.[1] || "";
}

for (const page of humanPages) {
  const r = await get(page.path);
  check(`raw Human ${page.path} is 200`, r.status === 200, `status=${r.status}`);
  const html = r.text;
  check(`raw Human ${page.path} has one view-switch tooltip target`, (html.match(/id="view-switch-tooltip"/g) || []).length === 1 && html.includes('role="tooltip"'), "");
  check(`raw Human ${page.path} aria-describedby points to the tooltip`, html.includes('aria-describedby="view-switch-tooltip"'));
  const sw = switchHref(html);
  check(`raw Human ${page.path} footer switch AI href is ${page.ai}`, sw === page.ai, `got ${sw}`);
  const ai = sw ? await get(sw) : { status: 0 };
  check(`raw Human ${page.path} footer switch AI link resolves 200`, ai.status === 200, `status=${ai.status}`);
  const key = page.key ?? (metrics.pages[page.path] ? page.path : null);
  const expected = expectedTooltip(key ? metrics.pages[key] || metrics.summary : metrics.summary);
  const plain = tooltipPlain(html);
  check(
    `raw Human ${page.path} tooltip data equals metrics.json`,
    plain === expected,
    `got="${plain.slice(0, 120)}" expected="${expected.slice(0, 120)}"`
  );
  const md = forAiHref(html);
  if (page.path === "/en/p/press/") {
    check("raw Human /en/p/press/ For AI card keeps the localized path", md === "/en/p/press.md", `got ${md}`);
  }
  if (md) {
    const mr = await get(md);
    check(`raw Human ${page.path} For AI card ${md} resolves 200`, mr.status === 200, `status=${mr.status}`);
  }
  const hcanon = canonicalOf(html);
  check(`raw Human ${page.path} canonical is on mattiaciuni.com`, hcanon.startsWith(PROD), hcanon);
  const aiCanon = canonicalOf(ai.text);
  check(
    `raw Human ${page.path} AI View canonical is ${page.aiCanonical}`,
    aiCanon === page.aiCanonical,
    `ai=${aiCanon} expected=${page.aiCanonical}`
  );
}
const nda = await get("/nda/");
check("raw /nda/ has no dead For AI card link", nda.status === 200 && !forAiHref(nda.text));

// Every exported page with the footer switch: exact tooltip data, AI View link and card link.
function baseKeyForHtml(rel) {
  const url = humanUrlForFile(rel);
  const parts = url.split("/").filter(Boolean);
  if (parts.length && ["en", "it", "fr", "es", "de"].includes(parts[0])) parts.shift();
  if (!parts.length) return "/";
  return `/${parts.join("/")}/`;
}
const humanHtmlFiles = htmlFiles.filter((rel) => !rel.startsWith("ai/") && readFileSync(join(OUT, rel), "utf8").includes("data-view-tooltip-inner"));
const allTooltipMismatch = [];
const allSwitchBroken = [];
const allCardBroken = [];
for (const rel of humanHtmlFiles) {
  const url = humanUrlForFile(rel);
  const r = await get(url);
  const key = baseKeyForHtml(rel);
  const expected = expectedTooltip(metrics.pages[key] || metrics.summary);
  if (tooltipPlain(r.text) !== expected) allTooltipMismatch.push(url);
  const sw = switchHref(r.text);
  if (!sw) allSwitchBroken.push({ url, href: "" });
  else {
    const sr = await get(sw);
    if (sr.status !== 200) allSwitchBroken.push({ url, href: sw, status: sr.status });
  }
  const md = forAiHref(r.text);
  if (md) {
    const mr = await get(md);
    if (mr.status !== 200) allCardBroken.push({ url, card: md, status: mr.status });
  }
}
check(
  `raw all ${humanHtmlFiles.length} Human pages with the footer switch have tooltip data equal to metrics.json`,
  allTooltipMismatch.length === 0,
  JSON.stringify(allTooltipMismatch.slice(0, 10))
);
check(
  `raw all ${humanHtmlFiles.length} Human footer-switch AI View links resolve 200`,
  allSwitchBroken.length === 0,
  JSON.stringify(allSwitchBroken.slice(0, 10))
);
check(
  `raw all ${humanHtmlFiles.length} Human For AI card links resolve 200`,
  allCardBroken.length === 0,
  JSON.stringify(allCardBroken.slice(0, 10))
);

// ---- browser with JavaScript disabled ------------------------------------
const browser = await chromium.launch({ headless: true });
const VIEWPORTS = [
  { name: "desktop", options: { viewport: { width: 1440, height: 900 }, javaScriptEnabled: false } },
  { name: "mobile", options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, javaScriptEnabled: false } },
  { name: "mobile-small", options: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, javaScriptEnabled: false } },
];

for (const vp of VIEWPORTS) {
  group = `browser-${vp.name}`;
  const context = await browser.newContext(vp.options);
  const page = await context.newPage();
  const width = vp.options.viewport.width;

  // Every AI page: no scripts, layout does not widen the mobile viewport, canonical present.
  for (const rel of aiHtmlFiles) {
    const url = aiUrlForFile(rel);
    const response = await page.goto(BASE + url, { waitUntil: "load" });
    const info = await page.evaluate((w) => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      scripts: document.scripts.length,
      styles: document.querySelectorAll("style,link[rel=stylesheet]").length,
      images: document.querySelectorAll("img,svg").length,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
      viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute("content") || "",
      h1: document.querySelectorAll("h1").length,
    }), width);
    check(`browser ${vp.name} ${url} status 200`, response?.status() === 200, `status=${response?.status()}`);
    check(
      `browser ${vp.name} ${url} no scripts, styles or images and one h1`,
      info.scripts === 0 && info.styles === 0 && info.images === 0 && info.h1 === 1,
      JSON.stringify(info)
    );
    check(
      `browser ${vp.name} ${url} layout fits ${width}px without expanding the viewport`,
      info.innerWidth === width && info.scrollWidth <= width && info.viewportMeta === "width=device-width, initial-scale=1",
      `innerWidth=${info.innerWidth} scrollWidth=${info.scrollWidth} viewport=${info.viewportMeta}`
    );
  }

  // Human pages: footer switch, CSS-only tooltip, AI navigation, layout.
  const browserPages = [
    { path: "/", key: "/", ai: "/ai/" },
    { path: "/about/", key: "/about/", ai: "/ai/about/" },
    { path: "/thoughts/money-layer-for-ai-agents/", key: "/thoughts/money-layer-for-ai-agents/", ai: "/ai/articles/money-layer-for-ai-agents/" },
    { path: "/work/anyone/", key: null, ai: "/ai/work/" },
    { path: "/it/", key: "/", ai: "/ai/" },
    { path: "/privacy/", key: null, ai: "/ai/" },
    { path: "/en/p/press/", key: null, ai: "/ai/" },
  ];
  for (const bp of browserPages) {
    const response = await page.goto(BASE + bp.path, { waitUntil: "load" });
    check(`browser ${vp.name} ${bp.path} status 200`, response?.status() === 200, `status=${response?.status()}`);
    const layout = await page.evaluate((w) => {
      const footer = document.querySelector("footer");
      const btn = document.querySelector('button[aria-describedby="view-switch-tooltip"]');
      const link = btn?.nextElementSibling;
      const tip = document.getElementById("view-switch-tooltip");
      const fr = footer?.getBoundingClientRect();
      const lr = link?.getBoundingClientRect();
      const tr = tip?.getBoundingClientRect();
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        footer: fr && { left: fr.left, right: fr.right },
        link: lr && { left: lr.left, right: lr.right, top: lr.top, width: lr.width, height: lr.height },
        tip: tr && { left: tr.left, right: tr.right, top: tr.top, width: tr.width, height: tr.height },
        href: link?.getAttribute("href") || "",
        tipText: tip?.innerText.replace(/\s+/g, " ").trim() || "",
        tipOpacity: tip ? getComputedStyle(tip).opacity : "",
        tipRole: tip?.getAttribute("role") || "",
        describedBy: btn?.getAttribute("aria-describedby") || "",
      };
    }, width);
    check(
      `browser ${vp.name} ${bp.path} no horizontal overflow at ${width}px`,
      layout.innerWidth === width && layout.scrollWidth <= width,
      `innerWidth=${layout.innerWidth} scrollWidth=${layout.scrollWidth}`
    );
    check(
      `browser ${vp.name} ${bp.path} footer switch is visible inside the viewport`,
      !!layout.link && layout.link.width > 0 && layout.link.height > 0 && layout.link.left >= 0 && layout.link.right <= width,
      JSON.stringify(layout.link)
    );
    check(
      `browser ${vp.name} ${bp.path} footer switch links to ${bp.ai}`,
      layout.href === bp.ai,
      `got ${layout.href}`
    );
    check(
      `browser ${vp.name} ${bp.path} tooltip element exists with role=tooltip and aria-describedby`,
      layout.tipRole === "tooltip" && layout.describedBy === "view-switch-tooltip",
      `role=${layout.tipRole} describedby=${layout.describedBy}`
    );
    const data = bp.key ? metrics.pages[bp.key] || metrics.summary : metrics.summary;
    check(
      `browser ${vp.name} ${bp.path} tooltip text matches metrics.json`,
      layout.tipText === expectedTooltip(data),
      `got="${layout.tipText.slice(0, 100)}"`
    );
    check(`browser ${vp.name} ${bp.path} tooltip is hidden before hover/focus`, layout.tipOpacity === "0", `opacity=${layout.tipOpacity}`);

    // Focus the Human View button (works with keyboard and touch, no JS).
    await page.locator('button[aria-describedby="view-switch-tooltip"]').focus();
    await page.waitForTimeout(180);
    const shown = await page.evaluate((w) => {
      const tip = document.getElementById("view-switch-tooltip");
      const tr = tip?.getBoundingClientRect();
      return {
        opacity: tip ? getComputedStyle(tip).opacity : "",
        left: tr?.left ?? -1,
        right: tr?.right ?? -1,
        top: tr?.top ?? -1,
        width: tr?.width ?? 0,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    }, width);
    check(
      `browser ${vp.name} ${bp.path} tooltip shows on focus without JavaScript`,
      Number(shown.opacity) > 0.9 && shown.width > 0,
      `opacity=${shown.opacity} width=${shown.width}`
    );
    check(
      `browser ${vp.name} ${bp.path} visible tooltip stays inside the ${width}px viewport`,
      shown.left >= -0.5 && shown.right <= width + 0.5 && shown.innerWidth === width && shown.scrollWidth <= width,
      JSON.stringify(shown)
    );
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(200);

    if (vp.name === "desktop") {
      // Smooth scrolling makes locator.hover() see a moving target; scroll
      // instantly and put the mouse over the button directly.
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await page.waitForTimeout(50);
      const buttonBox = await page.locator('button[aria-describedby="view-switch-tooltip"]').boundingBox();
      if (buttonBox) await page.mouse.move(buttonBox.x + buttonBox.width / 2, buttonBox.y + buttonBox.height / 2);
      await page.waitForTimeout(220);
      const hoverOpacity = await page.evaluate(() => getComputedStyle(document.getElementById("view-switch-tooltip")).opacity);
      check(`browser desktop ${bp.path} tooltip shows on hover`, Number(hoverOpacity) > 0.9, `opacity=${hoverOpacity}`);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
    }
  }

  // Click through footer switch from home to AI View and back to Human View.
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.locator('button[aria-describedby="view-switch-tooltip"] + a').click();
  await page.waitForLoadState("load");
  const aiAfterClick = await page.evaluate(() => ({
    url: location.pathname,
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
    scripts: document.scripts.length,
    hasHumanLink: [...document.querySelectorAll("a")].some((a) => a.textContent?.trim() === "Human View" && a.getAttribute("href") === "/"),
  }));
  check(
    `browser ${vp.name} footer AI View link navigates to /ai/ without JavaScript`,
    aiAfterClick.url === "/ai/" && aiAfterClick.title.includes("AI View") && aiAfterClick.canonical === `${PROD}/` && aiAfterClick.scripts === 0 && aiAfterClick.hasHumanLink,
    JSON.stringify(aiAfterClick)
  );
  await page.locator('a', { hasText: /^Human View$/ }).first().click();
  await page.waitForLoadState("load");
  const back = await page.evaluate(() => ({
    url: location.pathname,
    hasSwitch: !!document.querySelector('button[aria-describedby="view-switch-tooltip"]'),
    tip: document.getElementById("view-switch-tooltip")?.innerText.includes("Human View:") || false,
  }));
  check(
    `browser ${vp.name} AI View Human View link returns to the canonical Human View page`,
    back.url === "/" && back.hasSwitch && back.tip,
    JSON.stringify(back)
  );

  await context.close();
}

await browser.close();
server.close();

console.log(`\nSUMMARY: ${REPORT.pass} PASS, ${REPORT.fail} FAIL`);
for (const [name, counts] of Object.entries(REPORT.groups)) {
  console.log(`  ${name}: ${counts.pass} PASS, ${counts.fail} FAIL`);
}
if (REPORT.failures.length) {
  console.log("\nFAILURES:");
  for (const f of REPORT.failures) console.log(`- [${f.group}] ${f.name}: ${f.detail}`);
  process.exitCode = 1;
}
