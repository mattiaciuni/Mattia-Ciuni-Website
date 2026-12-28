import { chromium } from "@playwright/test";
import os from "node:os"; import path from "node:path";
const EXE = path.join(os.homedir(), "AppData/Local/ms-playwright/chromium-1259/chrome-win64/chrome.exe");
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
const count = { modelBytes: 0, modelFiles: new Set() };
const watch = (page) => page.on("request", (r) => {
  const u = r.url();
  if (u.includes("huggingface.co") && !u.endsWith(".json")) { count.modelBytes += 1; count.modelFiles.add(new URL(u).pathname); }
});
const pages = [];
for (let i = 0; i < 2; i++) { const p = await ctx.newPage(); watch(p); pages.push(p); }
const t0 = Date.now();
await Promise.all(pages.map((p) => p.goto(BASE + "/", { waitUntil: "domcontentloaded" })));
await Promise.all(pages.map((p) => p.waitForFunction(() => Boolean(window.__mindReady), null, { timeout: 180000 }).catch(() => undefined)));
const coldMs = Date.now() - t0;
const cold = { files: count.modelFiles.size, requests: count.modelBytes, ms: coldMs, ready: await Promise.all(pages.map((p) => p.evaluate(() => window.__mindReady))) };
count.modelBytes = 0; count.modelFiles.clear();
const t1 = Date.now();
const p3 = await ctx.newPage(); watch(p3);
await p3.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await p3.waitForFunction(() => Boolean(window.__mindReady), null, { timeout: 180000 }).catch(() => undefined);
const warm = { requests: count.modelBytes, ms: Date.now() - t1, ready: await p3.evaluate(() => window.__mindReady) };
console.log("cold (2 tabs at once):", JSON.stringify(cold));
console.log("warm (new tab):", JSON.stringify(warm));
console.log("caches:", await p3.evaluate(() => caches.keys()));
await browser.close();
