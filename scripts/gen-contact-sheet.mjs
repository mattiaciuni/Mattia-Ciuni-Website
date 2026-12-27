import { readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT = join(ROOT, "out", "visual-audit");
mkdirSync(OUT, { recursive: true });

// Collect OG images
const ogImages = [];
function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f === "og.png") ogImages.push(p);
  }
}
walk(join(ROOT, "public"));

console.log("OG images found:", ogImages.length);

// Build thumbnails 240x126
const thumbs = [];
for (const p of ogImages) {
  const buf = await sharp(p).resize(240, 126, { fit: "cover" }).png().toBuffer();
  thumbs.push({ path: relative(ROOT, p), buf });
}

// Grid 6 columns
const cols = 6;
const rows = Math.ceil(thumbs.length / cols);
const pad = 4;
const cellW = 240 + pad;
const cellH = 126 + pad;
const width = cols * cellW + pad;
const height = rows * cellH + pad;

const composites = thumbs.map((t, i) => ({
  input: t.buf,
  left: pad + (i % cols) * cellW,
  top: pad + Math.floor(i / cols) * cellH,
}));

const sheet = await sharp({
  create: { width, height, channels: 3, background: { r: 20, g: 20, b: 20 } },
})
  .composite(composites)
  .png()
  .toBuffer();

writeFileSync(join(OUT, "og-contact-sheet.png"), sheet);
console.log("Wrote", join(OUT, "og-contact-sheet.png"), `${width}x${height}`);
