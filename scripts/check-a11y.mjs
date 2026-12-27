// Structural accessibility check on the running site (or any base URL).
// Usage: node scripts/check-a11y.mjs [base-url]
import { existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const base = process.argv[2] || "http://localhost:3000";
const pages = [
  "/",
  "/about/",
  "/work/",
  "/work/tominds/",
  "/work/archive/",
  "/thoughts/",
  "/thoughts/why-im-building-knowcomputer/",
  "/notes/",
  "/link/",
  "/feedback/",
  "/it/",
  "/privacy/",
];
const browser = await chromium.launch({ executablePath: findBrowser() });
const results = [];
let failures = 0;
for (const path of pages) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + path, { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const text = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
    const name = (el) =>
      (el.getAttribute("aria-label") || "").trim() ||
      text(el) ||
      [...el.querySelectorAll("img")].map((i) => i.getAttribute("alt") || "").join(" ").trim();
    const images = [...document.querySelectorAll("img")];
    const links = [...document.querySelectorAll("a[href]")];
    const buttons = [...document.querySelectorAll("button")];
    const fields = [...document.querySelectorAll("input:not([type=hidden]), select, textarea")].filter((el) => el.getAttribute("aria-hidden") !== "true" && el.getAttribute("tabindex") !== "-1");
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    const duplicateIds = ids.filter((id, i) => ids.indexOf(id) !== i);
    return {
      lang: document.documentElement.lang,
      title: text(document.querySelector("title")),
      h1Count: document.querySelectorAll("h1").length,
      imagesMissingAlt: images.filter((img) => !img.hasAttribute("alt")).length,
      linksWithoutName: links.filter((a) => !name(a)).length,
      buttonsWithoutName: buttons.filter((b) => !name(b) && !b.hidden).length,
      fieldsWithoutLabel: fields.filter((f) => !(f.labels?.length || f.getAttribute("aria-label") || f.getAttribute("aria-labelledby"))).length,
      duplicateIds: [...new Set(duplicateIds)],
      skipLink: !!document.querySelector('a[href="#content"]') && !!document.getElementById("content"),
    };
  });
  const ok =
    data.lang &&
    data.title &&
    data.h1Count === 1 &&
    data.imagesMissingAlt === 0 &&
    data.linksWithoutName === 0 &&
    data.buttonsWithoutName === 0 &&
    data.fieldsWithoutLabel === 0 &&
    data.duplicateIds.length === 0 &&
    data.skipLink;
  if (!ok) failures += 1;
  results.push({ path, ok, ...data });
  await page.close();
}
await browser.close();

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
for (const r of results) {
  console.log(
    `${r.ok ? "PASS" : "FAIL"} ${r.path.padEnd(40)} lang=${r.lang} h1=${r.h1Count} imgNoAlt=${r.imagesMissingAlt} linkNoName=${r.linksWithoutName} btnNoName=${r.buttonsWithoutName} fieldNoLabel=${r.fieldsWithoutLabel} dupIds=${r.duplicateIds.length} skip=${r.skipLink}`,
  );
}
console.log(failures ? `${failures} page(s) failed structural accessibility checks` : `PASS: ${results.length} pages pass structural accessibility checks`);
process.exit(failures ? 1 : 0);
