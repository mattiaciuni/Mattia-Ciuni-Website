// Builds compact browser assets from the editorial PNG sources and brand SVG:
// - 800px WebP page images and cover-small WebP for every published Thought and Note
//   (the full PNG files stay for OG/social and as the source of truth)
// - 96x96 favicon from app/icon.png
// - 320x320 alpha-only logo mask for the dotted footer signature
// Usage: node scripts/optimize-images.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const browser = await chromium.launch({ executablePath: findBrowser() });
const page = await browser.newPage();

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

async function encode(buffer, mime, size, quality) {
  const b64 = buffer.toString("base64");
  const dataUrl = await page.evaluate(
    async ({ b64, mime, size, quality }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      const w = size?.w || img.naturalWidth;
      const h = size?.h || Math.round((img.naturalHeight * w) / img.naturalWidth);
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      return c.toDataURL(mime, quality);
    },
    { b64, mime, size, quality },
  );
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

let converted = 0;
let before = 0;
let after = 0;
function convertDir(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (!statSync(p).isDirectory()) continue;
    for (const [name, outName, width] of [
      ["cover.png", "cover-800.webp", 800],
      ["illustration.png", "illustration-800.webp", 800],
      ["cover-small.png", "cover-small.webp", 504],
    ]) {
      const src = join(p, name);
      if (!existsSync(src)) continue;
      jobs.push({ out: join(p, outName), buf: readFileSync(src), width });
    }
  }
}
const jobs = [];
convertDir(join(root, "public", "thoughts"));
convertDir(join(root, "public", "notes"));

for (const job of jobs) {
  const webp = await encode(job.buf, "image/webp", { w: job.width }, 0.75);
  writeFileSync(job.out, webp);
  before += job.buf.length;
  after += webp.length;
  converted += 1;
}

// Favicon: Next serves app/icon.png; 96px is sharp on 1x-2x tabs and 20x smaller.
const iconPath = join(root, "app", "icon.png");
if (existsSync(iconPath)) {
  const icon = await encode(readFileSync(iconPath), "image/png", { w: 96, h: 96 }, undefined);
  writeFileSync(iconPath, icon);
  console.log(`favicon 96x96: ${icon.length} B`);
}

// Alpha mask for DottedLogo: same SVG silhouette, rasterised once at 320px.
const logoSvg = join(root, "public", "logo.svg");
if (existsSync(logoSvg)) {
  const b64 = readFileSync(logoSvg).toString("base64");
  const dataUrl = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/svg+xml;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 320;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, 320, 320);
    const src = ctx.getImageData(0, 0, 320, 320);
    // Keep only alpha, with white RGB: the mask is read from alpha only.
    for (let i = 0; i < src.data.length; i += 4) {
      src.data[i] = 255;
      src.data[i + 1] = 255;
      src.data[i + 2] = 255;
    }
    ctx.putImageData(src, 0, 0);
    return c.toDataURL("image/png");
  }, b64);
  const mask = Buffer.from(dataUrl.split(",")[1], "base64");
  mkdirSync(dirname(join(root, "public", "logo-mask.png")), { recursive: true });
  writeFileSync(join(root, "public", "logo-mask.png"), mask);
  console.log(`logo-mask.png 320x320: ${mask.length} B`);
}

await browser.close();
console.log(`${converted} WebP images: ${(before / 1024).toFixed(0)} KB PNG -> ${(after / 1024).toFixed(0)} KB WebP`);
