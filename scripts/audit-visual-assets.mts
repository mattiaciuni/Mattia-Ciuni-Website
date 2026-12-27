import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { isPublished } from "../lib/publication";

const ROOT = process.cwd();
let missing = 0;
let bad = 0;
const rows = [];

async function check(path, expectedW, expectedH) {
  if (!existsSync(path)) { missing++; return "MISSING"; }
  try {
    const m = await sharp(path).metadata();
    if (m.width !== expectedW || m.height !== expectedH) { bad++; return `BAD ${m.width}x${m.height}`; }
    return "OK";
  } catch (e) { bad++; return "ERR"; }
}

// Can't await in sync; do async main
async function main() {
  const items = [];
  for (const p of posts) if (isPublished(p.date)) items.push({ kind: "thoughts", slug: p.slug, title: p.title });
  for (const n of notes) if (isPublished(n.date)) items.push({ kind: "notes", slug: n.slug, title: n.title });

  for (const it of items) {
    const base = join(ROOT, "public", it.kind, it.slug);
    const cover = await check(join(base, "cover.png"), 1200, 630);
    const og = await check(join(base, "og.png"), 1200, 630);
    const illus = existsSync(join(base, "illustration.png")) ? "OK" : "MISSING";
    if (illus === "MISSING") missing++;
    const webp = existsSync(join(base, "cover-800.webp")) ? "OK" : "MISSING";
    rows.push({ ...it, cover, og, illus, webp });
  }

  console.log("Total published articles:", items.length);
  console.log("Missing/bad:", missing + bad);
  console.log("\nSample rows:");
  for (const r of rows.slice(0, 5)) console.log(JSON.stringify(r));
  // write csv
  const fs = await import("node:fs");
  const csv = ["kind,slug,cover,og,illustration,cover-800webp", ...rows.map(r => `${r.kind},${r.slug},${r.cover},${r.og},${r.illus},${r.webp}`)].join("\n");
  fs.writeFileSync(join(ROOT, "out", "visual-audit", "asset-audit.csv"), csv);
  console.log("\nWrote asset-audit.csv");
}

main();
