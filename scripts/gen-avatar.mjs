// L'avatar della home, dal master al file che la pagina serve davvero.
//
// Il master è `design/mattia.png`. Brand override 28 dicembre 2026: ogni
// ritratto è fatto solo di microdots quadrati Heaven Blue, mai di una foto
// convenzionale o in scala di grigi. Qui il master diventa una griglia 40×40 di
// microdots quadrati (dimensione, densità e opacità seguono la luce del volto;
// il colore interpola la scala Ice/Heaven/Sky/Azure/Deep). Sfondo trasparente:
// bianco in light mode, near-black in dark mode, con gli stessi microdots.
//
//   node scripts/gen-avatar.mjs            # rigenera public/mattia.webp
//
// Il risultato è committato (come le OG card): il build su Cloudflare non deve
// dipendere da `sharp`, disponibile qui perché lo porta Next.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const master = join(root, "design", "mattia.png");
const dest = join(root, "public", "mattia.webp");

if (!existsSync(master)) {
  console.error("avatar: manca il master design/mattia.png");
  process.exit(1);
}

// Quanto è grande il quadrato disegnato nella pagina, per il fattore 2.
const SIZE = 80;
const GRID = 40; // 40×40 microdots quadrati
const CELL = SIZE / GRID;

// Scala Heaven Blue approvata: Ice, Heaven, Sky, Azure, Deep.
const STOPS = [
  [230, 245, 255],
  [143, 205, 244],
  [105, 184, 237],
  [57, 142, 213],
  [8, 119, 216],
];

function colorFor(heat) {
  const h = Math.max(0, Math.min(1, heat)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(h));
  const f = h - i;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

const { data } = await sharp(master)
  .resize(GRID, GRID, { fit: "cover", position: "centre" })
  .grayscale()
  .raw()
  .toBuffer({ resolveWithObject: true });

const rects = [];
for (let y = 0; y < GRID; y++) {
  for (let x = 0; x < GRID; x++) {
    const lum = data[y * GRID + x] / 255;
    const darkness = 1 - lum;
    if (darkness < 0.16) continue; // sfondo chiaro: resta negativo
    const strength = Math.min(1, (darkness - 0.14) / 0.72);
    const size = CELL * (0.42 + strength * 0.52);
    const px = (x * CELL + (CELL - size) / 2).toFixed(2);
    const py = (y * CELL + (CELL - size) / 2).toFixed(2);
    const [r, g, b] = colorFor(0.2 + strength * 0.78);
    const alpha = (0.34 + strength * 0.6).toFixed(2);
    rects.push(`<rect x="${px}" y="${py}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" fill="rgb(${r},${g},${b})" fill-opacity="${alpha}"/>`);
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${rects.join("")}</svg>`;

let quality = 80;
await sharp(Buffer.from(svg)).webp({ quality, effort: 6 }).toFile(dest);
// Keep the served tile under the repository avatar budget (~4 KB).
if (readFileSync(dest).length > 3900) {
  quality = 60;
  await sharp(Buffer.from(svg)).webp({ quality, effort: 6 }).toFile(dest);
}
const bytes = readFileSync(dest).length;
console.log(
  `avatar: mattia.webp ${SIZE}×${SIZE} · ${rects.length} square Heaven Blue microdots · ${(bytes / 1024).toFixed(1)}KB`,
);
