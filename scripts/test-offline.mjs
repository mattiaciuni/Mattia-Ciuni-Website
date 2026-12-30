/**
 * Offline-first regression test: boots the built export through Wrangler
 * Pages (so Pages Functions and headers are present), waits for the service
 * worker to cache a batch of pages, cuts the network, and opens two pages the
 * browser never visited online.
 *
 * Usage: npm run build && npm run test:offline
 */
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 8795;
const BASE = `http://127.0.0.1:${PORT}`;
const child = spawn(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["wrangler", "pages", "dev", "out", "--port", String(PORT), "--ip", "127.0.0.1"],
  { stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" },
);

function waitForServer() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("wrangler did not start in 30s")), 30000);
    const onData = (chunk) => {
      const text = chunk.toString();
      if (text.includes("Ready on")) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`wrangler exited early (${code})`));
    });
  });
}

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failed += 1;
};

try {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 15000 });

  let pages = 0;
  for (let i = 0; i < 30 && pages < 12; i++) {
    await page.waitForTimeout(1000);
    pages = await page.evaluate(async () => {
      const names = await caches.keys();
      let count = 0;
      for (const name of names) {
        if (!name.endsWith("-pages")) continue;
        count += (await (await caches.open(name)).keys()).length;
      }
      return count;
    });
  }
  check("service worker registered and syncing pages", pages >= 12, `cached pages: ${pages}`);

  await context.setOffline(true);
  const about = await page.goto(`${BASE}/about/`, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null);
  check("offline navigation to an unvisited page", about?.status() === 200 && (await page.title()).includes("About"), `status ${about?.status()}`);
  const ai = await page.goto(`${BASE}/ai/`, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null);
  check(
    "offline AI View is Markdown",
    ai?.status() === 200 && (ai?.headers()["content-type"] || "").includes("text/markdown"),
    `status ${ai?.status()} type ${ai?.headers()["content-type"]}`,
  );
  const fallback = await page
    .goto(`${BASE}/offline-probe-not-in-manifest/`, { waitUntil: "domcontentloaded", timeout: 15000 })
    .catch(() => null);
  check(
    "offline fallback for an uncached page",
    fallback?.status() === 200 && (await page.title()).includes("Offline"),
    `status ${fallback?.status()}`,
  );
  await browser.close();
} catch (error) {
  check("offline browser test completed", false, String(error).slice(0, 220));
} finally {
  child.kill();
}

process.exit(failed ? 1 : 0);
