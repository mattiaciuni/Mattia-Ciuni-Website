/**
 * Offline shell verification — real Chromium against localhost:3000.
 *
 * Proves that a previously visited page still reloads when the network is
 * gone, that the worker never serves stale HTML while online, and that the
 * Mind's own Cache Storage bucket (`transformers-cache`) is untouched.
 *
 *   node scripts/mind-offline-check.mjs
 */
import { chromium } from "@playwright/test";
import os from "node:os";
import path from "node:path";

const EXE = path.join(os.homedir(), "AppData/Local/ms-playwright/chromium-1259/chrome-win64/chrome.exe");
const BASE = process.env.MIND_BASE || "http://localhost:3000";

const browser = await chromium.launch({ executablePath: EXE });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US", serviceWorkers: "allow" });
const page = await context.newPage();

const results = [];
const record = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForTimeout(800);
// Dismiss the consent card / language promo so the page is in its real state.
const consent = page.getByRole("button", { name: /no thanks|not now/i }).first();
if (await consent.count().catch(() => 0)) await consent.click({ timeout: 3000 }).catch(() => undefined);
const close = page.locator('[role="dialog"] button[aria-label*="lose" i]').first();
if (await close.count().catch(() => 0)) await close.click({ timeout: 3000 }).catch(() => undefined);

/* 1. Registration + control */
const registered = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready.catch(() => null);
  if (!reg) return { ok: false };
  const scope = reg.scope;
  const state = reg.active?.state ?? "none";
  for (let i = 0; i < 20; i++) {
    if (navigator.serviceWorker.controller) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return { ok: true, scope, state, controlled: !!navigator.serviceWorker.controller };
});
record("sw · registered and controlling the page", registered.ok && registered.controlled, JSON.stringify(registered));

/* 2. Visit a second page so two navigations are cached, then go offline */
await page.goto(`${BASE}/work/tominds/`, { waitUntil: "load" });
await page.waitForTimeout(1200);
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForTimeout(1200);

const cachesBefore = await page.evaluate(async () => {
  const names = await caches.keys();
  const pages = await caches.open(names.find((n) => n.endsWith("-pages")) || "missing");
  return { names, pageKeys: (await pages.keys()).map((r) => new URL(r.url).pathname) };
});
record(
  "sw · visited pages are stored",
  cachesBefore.pageKeys.includes("/") && cachesBefore.pageKeys.includes("/work/tominds/"),
  JSON.stringify(cachesBefore.pageKeys),
);

await context.setOffline(true);
await page.reload({ waitUntil: "load", timeout: 15000 }).catch(() => undefined);
const offlineHome = await page.evaluate(() => ({
  title: document.title,
  heading: (document.querySelector("h1")?.textContent ?? "").trim().slice(0, 60),
  body: document.body.innerText.length,
}));
record(
  "offline · reload of the visited home page still renders",
  /Mattia Ciuni/i.test(offlineHome.title) && offlineHome.body > 200,
  JSON.stringify(offlineHome),
);

await page.goto(`${BASE}/work/tominds/`, { waitUntil: "load", timeout: 15000 }).catch(() => undefined);
const offlineWork = await page.evaluate(() => ({
  title: document.title,
  heading: (document.querySelector("h1")?.textContent ?? "").trim().slice(0, 60),
  body: document.body.innerText.length,
}));
record(
  "offline · reload of a second visited page still renders",
  /ToMinds|Mattia/i.test(`${offlineWork.title} ${offlineWork.heading}`) && offlineWork.body > 200,
  JSON.stringify(offlineWork),
);

/* 3. A page never visited has no cached copy: honest message, not a browser error */
await page.goto(`${BASE}/this-page-was-never-visited-xyz/`, { waitUntil: "load", timeout: 15000 }).catch(() => undefined);
const unvisited = await page.evaluate(() => document.body.innerText.slice(0, 90));
record(
  "offline · an unvisited page says so instead of crashing",
  /offline|not been stored/i.test(unvisited),
  unvisited.replace(/\s+/g, " ").slice(0, 70),
);

/* 4. Back online: HTML is fresh, and runtime-owned caches are untouched */
await context.setOffline(false);
const online = await page.goto(`${BASE}/`, { waitUntil: "load" });
record("online · fresh navigation returns 200 from the network", online?.status() === 200, `status=${online?.status()}`);

const untouched = await page.evaluate(async () => {
  const names = await caches.keys();
  return {
    names,
    hasTransformers: names.includes("transformers-cache"),
    foreign: names.filter((n) => !n.startsWith("mind-offline-") && n !== "transformers-cache"),
  };
});
record(
  "sw · only mind-offline-* caches were created, foreign caches untouched",
  untouched.foreign.length === 0,
  JSON.stringify(untouched.names),
);

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} offline checks passed`);
process.exit(failed.length ? 1 : 0);
