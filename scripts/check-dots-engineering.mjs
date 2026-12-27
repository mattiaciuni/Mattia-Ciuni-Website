// Behavioral verification for the generative-dots system:
// reduced motion, normal motion, pause/resume, no-JS, CPU, memory and client navigation.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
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

const browser = await chromium.launch({ executablePath: findBrowser(), args: ["--hide-scrollbars"] });
const report = {};

async function canvasHash(page) {
  return page.evaluate(() => {
    const c = document.querySelector("[data-generative-dots] canvas");
    if (!c) return { hash: 0, nonzero: 0, w: 0, h: 0 };
    const ctx = c.getContext("2d");
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let hash = 2166136261 >>> 0;
    let nonzero = 0;
    for (let i = 0; i < data.length; i += 16) {
      if (data[i + 3] > 0) nonzero += 1;
      hash ^= data[i];
      hash = Math.imul(hash, 16777619) >>> 0;
      hash ^= data[i + 3] + i;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return { hash, nonzero, w: c.width, h: c.height };
  });
}

// 1. Normal motion + incremental CPU vs paused + heap after GC.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const a = await canvasHash(page);
  await page.waitForTimeout(1200);
  const b = await canvasHash(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const metric = async () =>
    Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const m0 = await metric();
  await page.waitForTimeout(5000);
  const m1 = await metric();
  const runningCpu = m1.TaskDuration - m0.TaskDuration;

  await cdp.send("HeapProfiler.collectGarbage");
  const heapStart = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0);
  await page.waitForTimeout(8000);
  await cdp.send("HeapProfiler.collectGarbage");
  const heapEnd = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0);

  await page.getByRole("button", { name: /Pause background motion/i }).click();
  await page.waitForTimeout(300);
  const m2 = await metric();
  await page.waitForTimeout(5000);
  const m3 = await metric();
  const pausedCpu = m3.TaskDuration - m2.TaskDuration;

  report.motion = {
    canvas: a,
    staysDrawn: b.nonzero > 0,
    hashChanged: a.hash !== b.hash,
    cpuSecondsPer5sRunning: Number(runningCpu.toFixed(3)),
    cpuSecondsPer5sPaused: Number(pausedCpu.toFixed(3)),
    incrementalCpuPercentOfCore: Number((((runningCpu - pausedCpu) / 5) * 100).toFixed(2)),
    heapDeltaKBOver8sAfterGC: Math.round((heapEnd - heapStart) / 1024),
  };
  await page.close();
}

// 2. Reduced motion: static composition, hash does not change.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "networkidle" });
  let a = await canvasHash(page);
  let settled = 0;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(400);
    const next = await canvasHash(page);
    if (next.w > 300 && next.hash === a.hash) { a = next; settled = i * 400; break; }
    a = next;
  }
  await page.waitForTimeout(1200);
  const b = await canvasHash(page);
  report.reducedMotion = { drawn: a.nonzero > 0, static: a.hash === b.hash, settledAfterMs: settled, nonzeroSample: a.nonzero };
  await ctx.close();
}

// 3. Pause control: clears canvas, persists; resume starts motion again.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /Pause background motion/i }).click();
  await page.waitForTimeout(500);
  const paused = await canvasHash(page);
  const stored = await page.evaluate(() => localStorage.getItem("mattia-ciuni-dots"));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const afterReload = await canvasHash(page);
  await page.getByRole("button", { name: /Resume background motion/i }).click();
  await page.waitForTimeout(1000);
  const resumedA = await canvasHash(page);
  await page.waitForTimeout(800);
  const resumedB = await canvasHash(page);
  report.pauseControl = {
    cleared: paused.nonzero === 0,
    stored,
    staysClearedAfterReload: afterReload.nonzero === 0,
    resumes: resumedA.nonzero > 0 && resumedA.hash !== resumedB.hash,
  };
  await ctx.close();
}

// 4. No-JS: content and typography render, no dots layer required.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "load" });
  const content = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent?.trim(),
    links: document.querySelectorAll("a").length,
    text: document.body.innerText.includes("Founder & CEO of ToMinds"),
    canvas: !!document.querySelector("[data-generative-dots] canvas"),
  }));
  report.noJs = content;
  await ctx.close();
}

// 5. Client-side navigation: one canvas, no accumulation, heap stable.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const path of ["/about/", "/work/", "/thoughts/", "/notes/", "/feedback/", "/privacy/"]) {
    const clicked = await page.evaluate((p) => {
      const a = Array.from(document.querySelectorAll("footer a")).find((el) => el.getAttribute("href") === p);
      if (!a) return false;
      a.click();
      return true;
    }, path);
    if (!clicked) await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("HeapProfiler.collectGarbage");
  const nav = await page.evaluate(() => ({
    canvases: document.querySelectorAll("[data-generative-dots] canvas").length,
    canvasWidth: document.querySelector("[data-generative-dots] canvas")?.width,
    heapKB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1024),
  }));
  await page.waitForTimeout(4000);
  await cdp.send("HeapProfiler.collectGarbage");
  nav.heapAfter4sKB = await page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1024));
  report.navigation = nav;
  await page.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
