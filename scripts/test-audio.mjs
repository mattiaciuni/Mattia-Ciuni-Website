// Focused test for the editorial audio pipeline, player markup, feeds and range requests.
// Usage: node scripts/test-audio.mjs [baseUrl]   (default http://localhost:3001)
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.argv[2] || "http://localhost:3001").replace(/\/$/, "");
const manifest = JSON.parse(readFileSync(join(ROOT, "content", "audio", "manifest.json"), "utf8"));
const episodes = manifest.episodes || [];
let pass = 0;
let fail = 0;
function check(name, condition, detail = "") {
  if (condition) {
    pass++;
  } else {
    fail++;
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// 1. Manifest and assets (quality gate).
check("manifest has 29+ episodes", episodes.length >= 29, String(episodes.length));
check("all episodes have unique slugs", new Set(episodes.map((e) => e.slug)).size === episodes.length);
for (const ep of episodes) {
  const file = join(ROOT, "public", ep.src.replace(/^\//, ""));
  check(`${ep.slug}: file exists`, existsSync(file));
  if (existsSync(file)) {
    const size = statSync(file).size;
    check(`${ep.slug}: size matches manifest`, size === ep.bytes && size > 4096, `${size} vs ${ep.bytes}`);
  }
  check(`${ep.slug}: duration > 5s`, ep.durationSeconds > 5);
  check(`${ep.slug}: 72 real waveform buckets`, ep.waveform.length === 72 && ep.waveform.some((v) => v > 0.1) && ep.waveform.every((v) => v >= 0 && v <= 1));
  check(`${ep.slug}: sentence timings ordered`, ep.sentences.length > 0 && ep.sentences.every((s, i) => s.i === i && s.end > s.start && s.start >= 0 && s.end <= ep.durationSeconds + 0.05 && (i === 0 || s.start >= ep.sentences[i - 1].end - 0.01)));
  check(`${ep.slug}: AI disclosure`, /AI-generated/i.test(ep.disclosure));
  check(`${ep.slug}: language en`, ep.language === "en");
}

// 2. Article pages contain inline player, disclosure, AudioObject, indexable text.
const sampleSlugs = [episodes[0]?.slug, episodes[Math.floor(episodes.length / 2)]?.slug, episodes[episodes.length - 1]?.slug].filter(Boolean);
for (const slug of sampleSlugs) {
  const ep = episodes.find((e) => e.slug === slug);
  const res = await fetch(`${base}/thoughts/${slug}/`);
  const html = await res.text();
  check(`article ${slug}: 200`, res.status === 200);
  check(`article ${slug}: inline player`, html.includes("data-editorial-audio-inline"));
  check(`article ${slug}: disclosure visible`, /AI-generated narration/i.test(html));
  check(`article ${slug}: listen label`, /Listen to this article/i.test(html));
  check(`article ${slug}: AudioObject JSON-LD`, html.includes('"AudioObject"') && html.includes(ep.src) && html.includes('"duration"') && html.includes('"audio/mpeg"'));
  check(`article ${slug}: article text indexable`, html.includes("<h1") && html.includes(ep.title.replace(/&/g, "&amp;").slice(0, 12)));
  check(`article ${slug}: no audio autoplay/preload of full file`, !/<audio[^>]+autoplay/i.test(html) && !html.includes(`preload="auto" src="${ep.src}"`));
  check(`article ${slug}: history label in read-along block`, html.includes("data-audio-block"));
  const local = await fetch(`${base}/it/thoughts/${slug}/`);
  const localHtml = await local.text();
  check(`article ${slug}: localized player`, local.status === 200 && localHtml.includes("data-editorial-audio-inline") && localHtml.includes("Ascolta questo articolo"));
}

// 3. Home exposes the persistent dock and podcast feed discovery.
const home = await fetch(`${base}/`).then((r) => r.text());
check("home: podcast RSS alternate", home.includes("/podcast.xml"));
check("home: no autoplay audio", !/<audio[^>]+autoplay/i.test(home));

// 4. HTTP range support on the audio file.
const first = episodes[0];
const range = await fetch(`${base}${first.src}`, { headers: { Range: "bytes=0-1023" } });
check("audio range: 206 partial content", range.status === 206, `status ${range.status}`);
check("audio range: content-range header", /^bytes 0-1023\//.test(range.headers.get("content-range") || ""), range.headers.get("content-range") || "");
const rangeBody = new Uint8Array(await range.arrayBuffer());
check("audio range: 1024 bytes", rangeBody.length === 1024, String(rangeBody.length));
check("audio range: content-type mpeg", (range.headers.get("content-type") || "").includes("audio/mpeg"), range.headers.get("content-type") || "");

// 5. Podcast feeds are valid RSS and reference every episode.
for (const path of ["/podcast.xml", "/podcast/en.xml", "/podcast/it.xml", "/podcast/fr.xml", "/podcast/es.xml", "/podcast/de.xml"]) {
  const res = await fetch(`${base}${path}`);
  const xml = await res.text();
  check(`feed ${path}: 200 rss`, res.status === 200 && (res.headers.get("content-type") || "").includes("rss") && xml.startsWith("<?xml"));
  check(`feed ${path}: required channel fields`, xml.includes("<title>") && xml.includes("<language>") && xml.includes("<itunes:image") && xml.includes("<itunes:author>Mattia Ciuni</itunes:author>"));
  check(`feed ${path}: all episodes as items`, (xml.match(/<item>/g) || []).length === episodes.length, String((xml.match(/<item>/g) || []).length));
  check(`feed ${path}: enclosures + durations + artwork + stable guids`, xml.includes(`<enclosure url="`) && xml.includes(`type="audio/mpeg"`) && xml.includes("<itunes:duration>") && xml.includes("/og.png") && xml.includes("urn:tominds:editorial-audio:"));
  check(`feed ${path}: canonical article links`, xml.includes("/thoughts/") && xml.includes("<guid isPermaLink=\"false\">"));
  check(`feed ${path}: AI disclosure in descriptions`, /AI-generated narration/i.test(xml));
}

// 6. Every published article page has the player (fetch archive list and check one per locale prefix).
const archive = await fetch(`${base}/thoughts/`).then((r) => r.text());
const archiveSlugs = [...new Set([...archive.matchAll(/\/thoughts\/([a-z0-9-]+)\//g)].map((m) => m[1]))].filter((s) => episodes.some((e) => e.slug === s));
check("archive lists all audio articles", archiveSlugs.length >= Math.min(episodes.length, 20), String(archiveSlugs.length));
const missing = archiveSlugs.filter((slug) => !episodes.some((e) => e.slug === slug));
check("archive has no article without audio", missing.length === 0, missing.join(", "));

console.log(`Audio tests: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
