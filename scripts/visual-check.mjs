// Local browser visual check: desktop/mobile, light/dark, article, ToMinds, archive.
// Usage: node scripts/visual-check.mjs [baseUrl]
import { chromium } from "playwright";
import { mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] || "http://localhost:3000";
function findBrowser() {
  if (process.env.CHROMIUM_PATH && existsSync(process.env.CHROMIUM_PATH)) return process.env.CHROMIUM_PATH;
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

const outDir = join(process.cwd(), "..", "screenshots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: findBrowser(), args: ["--hide-scrollbars"] });
const errors = [];

async function shot(name, url, { width = 1440, height = 900, dark = false, fullPage = false, reducedMotion = false, wait = 1800 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: dark ? "dark" : "light",
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  if (name !== "not-found") {
    page.on("pageerror", (err) => errors.push(`${name}: PAGEERROR ${err.message}`));
    page.on("response", (res) => {
      if (res.status() < 400) return;
      // /api/locale is a Cloudflare Pages Function; Next dev has no such route.
      if (new URL(res.url()).pathname.startsWith("/api/locale")) return;
      errors.push(`${name}: HTTP ${res.status()} ${res.url()}`);
    });
  }
  await page.goto(base + url, { waitUntil: "networkidle" });
  const consent = page.getByRole("button", { name: /No thanks/i });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector("[data-generative-dots] canvas");
    const stage = document.querySelector(".generative-dots");
    const logo = document.querySelector("[data-dotted-logo]");
    return {
      title: document.title,
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      dotsCanvas: canvas ? { w: canvas.width, h: canvas.height, css: getComputedStyle(stage).zIndex } : null,
      logoDrawn: logo ? logo.dataset.drawn === "true" : false,
      h1: document.querySelector("h1")?.textContent?.trim().slice(0, 90),
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });
  await context.close();
  console.log(name, JSON.stringify(metrics));
}

await shot("home-desktop-light", "/");
await shot("home-desktop-dark", "/", { dark: true });
await shot("home-mobile-light", "/", { width: 390, height: 844 });
await shot("article-desktop-light", "/thoughts/why-im-building-knowcomputer/", { fullPage: false });
await shot("article-mobile-light", "/thoughts/why-im-building-knowcomputer/", { width: 390, height: 844 });
await shot("article-reduced", "/thoughts/why-im-building-knowcomputer/", { reducedMotion: true });
await shot("tominds-desktop-light", "/work/tominds/");
await shot("archive-desktop-light", "/work/archive/");
await shot("thoughts-index-light", "/thoughts/");
await shot("about-desktop-dark", "/about/", { dark: true });
await shot("localized-it", "/it/", { width: 1280, height: 800 });
await shot("home-footer-light", "/", { fullPage: true, wait: 2200 });
await shot("not-found", "/definitely-not-a-page/", { wait: 1200 });

await browser.close();
if (errors.length) {
  console.log("CONSOLE ERRORS:");
  for (const e of errors) console.log(" ", e);
  process.exitCode = 1;
} else {
  console.log("No console/page errors.");
}
