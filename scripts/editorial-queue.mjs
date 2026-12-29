/**
 * Editorial queue importer.
 *
 * Usage:
 *   node scripts/editorial-queue.mjs <path-to-zip-or-folder> [--dry-run]
 *
 * Reads a cumulative editorial package (`articles/*.md`), adds only the
 * articles that are not already in `lib/posts.ts`, and appends them to the
 * editorial queue. The calendar rules are fixed:
 *
 *   - at most four pieces per day;
 *   - slots 09:00, 12:00, 15:00 and 18:00 Europe/Rome;
 *   - existing published and scheduled pieces are never moved;
 *   - new pieces fill the next free slots, never increase the daily rate;
 *   - order alternates topics and search intent inside the batch;
 *   - duplicates are skipped by slug, title and canonical URL, so running the
 *     same cumulative ZIP again changes nothing.
 *
 * Revisions (`operation: candidate_revision_existing_slug`) are not inserted
 * twice: the existing canonical URL, date and history stay equal, and the
 * script reports the revision as skipped so it can be reconciled by hand.
 */

import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const POSTS_PATH = join(ROOT, "lib", "posts.ts");
const TIME_ZONE = "Europe/Rome";
const SLOTS = ["09:00", "12:00", "15:00", "18:00"];
const MAX_PER_DAY = 4;
const MIN_WORDS = 1000;

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
if (!input) {
  console.error("Usage: node scripts/editorial-queue.mjs <path-to-zip-or-folder> [--dry-run]");
  process.exit(1);
}

function fail(message) {
  console.error(`editorial-queue: ${message}`);
  process.exit(1);
}

function romeNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const v = (t) => parts.find((p) => p.type === t)?.value ?? "00";
  return { day: `${v("year")}-${v("month")}-${v("day")}`, minutes: Number(v("hour")) * 60 + Number(v("minute")) };
}

function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function minutesOf(time) {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Extracts a ZIP into a temp folder; returns the folder and a cleanup fn. */
function openPackage(path) {
  const stat = statSync(path);
  if (stat.isDirectory()) return { dir: path, cleanup: () => {} };
  if (!/\.zip$/i.test(path)) fail(`not a folder or a .zip: ${path}`);
  const dir = mkdtempSync(join(tmpdir(), "anyone-editorial-"));
  const result =
    process.platform === "win32"
      ? spawnSync("powershell.exe", [
          "-NoProfile",
          "-Command",
          `Expand-Archive -LiteralPath '${path.replace(/'/g, "''")}' -DestinationPath '${dir.replace(/'/g, "''")}' -Force`,
        ], { encoding: "utf8" })
      : spawnSync("unzip", ["-q", "-o", path, "-d", dir], { encoding: "utf8" });
  if (result.status !== 0) {
    rmSync(dir, { recursive: true, force: true });
    fail(`cannot extract ${path}: ${result.stderr || result.stdout}`);
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

function parseFrontmatter(source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) fail(`${file}: missing frontmatter`);
  const fm = match[1];
  const body = match[2].trim();
  const data = {};
  let listKey = null;
  for (const line of fm.split(/\r?\n/)) {
    const item = line.match(/^\s*-\s+(.*)$/);
    if (item && listKey) {
      data[listKey].push(item[1].trim().replace(/^['"]|['"]$/g, ""));
      continue;
    }
    const pair = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!pair) continue;
    listKey = null;
    if (pair[2].trim() === "") {
      data[pair[1]] = [];
      listKey = pair[1];
    } else {
      data[pair[1]] = pair[2].trim().replace(/^['"]|['"]$/g, "");
    }
  }
  return { data, body };
}

/** Markdown body -> Post content blocks. The cumulative packages use H2 and paragraphs. */
function blocksFromBody(body) {
  const lines = body.split(/\r?\n/);
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    const text = paragraph.join(" ").replace(/\s+/g, " ").trim();
    if (text) blocks.push({ type: "p", text });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (trimmed.startsWith("# ")) {
      flush();
      continue; // page title is rendered from `title`, not from the body
    }
    if (trimmed.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", text: trimmed.slice(3).trim() });
      continue;
    }
    if (trimmed.startsWith("```")) {
      flush();
      const lang = trimmed.slice(3).trim() || "text";
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push({ type: "code", lang, code: codeLines.join("\n").replace(/\s+$/, "") });
      continue;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      flush();
      const items = [];
      while (i < lines.length && /^\s*[-*] /.test(lines[i])) {
        items.push(lines[i].trim().slice(2).trim());
        i++;
      }
      i--;
      blocks.push({ type: "list", items });
      continue;
    }
    if (trimmed.startsWith("> ")) {
      flush();
      blocks.push({ type: "quote", text: trimmed.slice(2).trim() });
      continue;
    }
    paragraph.push(trimmed);
  }
  flush();
  return blocks;
}

function wordCount(body) {
  return body.replace(/[#>*_`[\]()]/g, " ").split(/\s+/).filter(Boolean).length;
}

function normalizeTitle(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const TS_ESCAPES = { "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t", '"': '\\"', "\\": "\\\\" };
function tsString(value) {
  return '"' + String(value).replace(/[\\"\u0000-\u001f]/g, (ch) => TS_ESCAPES[ch] ?? `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`) + '"';
}

function parseExisting(source) {
  const posts = [];
  for (const block of source.split(/\r?\n  \{\r?\n(?=    slug: ")/).slice(1)) {
    const slug = block.match(/^\s*slug:\s*"([^"]+)"/)?.[1];
    if (!slug) continue;
    const title = block.match(/^\s*title:\s*(?:\r?\n\s*)?"([^"]+)"/m)?.[1] ?? "";
    const date = block.match(/^\s*date:\s*"([^"]+)"/m)?.[1] ?? "";
    const time = block.match(/^\s*time:\s*"([^"]+)"/m)?.[1];
    const tagsRaw = block.match(/^\s*tags:\s*\[([^\]]*)\]/m)?.[1] ?? "";
    const tags = [...tagsRaw.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    posts.push({ slug, title, date, time, tags });
  }
  return posts;
}

function intentFamily(intent) {
  const s = String(intent || "").toLowerCase().replace(/informational:\s*/, "").trim();
  const m = s.match(/^(understand and \w+|understand|learn|explore|evaluate|explain|design|distinguish|compare|describe)/);
  return m ? m[1] : s.split(/\s+/)[0] || "other";
}

const STOP = new Set("the a an of to in and or for on with is are be by from that this how why what when should can not more than into as at it its their your you we our".split(" "));
function tokens(value) {
  return new Set(String(value || "").toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => !STOP.has(w)) ?? []);
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared++;
  return shared / (a.size + b.size - shared);
}

/** Orders new pieces so neighbours differ in topic, target and search intent. */
function alternate(items, previous) {
  const enriched = items.map((item) => ({
    item,
    tagset: new Set((item.tags || []).map((t) => t.toLowerCase())),
    tokens: tokens(`${item.query || ""} ${String(item.description || "").slice(0, 100)}`),
    fam: intentFamily(item.intent),
  }));
  const ordered = [];
  let prev = previous
    ? { tagset: new Set((previous.tags || []).map((t) => t.toLowerCase())), tokens: tokens(previous.query || previous.title), fam: intentFamily(previous.intent), tags: previous.tags || [] }
    : null;
  const remaining = [...enriched];
  while (remaining.length) {
    let best = 0;
    let bestScore = Infinity;
    remaining.forEach((candidate, index) => {
      let score = index * 0.05;
      if (prev) {
        score += 120 * [...candidate.tagset].filter((t) => prev.tagset.has(t)).length;
        score += candidate.fam === prev.fam ? 90 : 0;
        score += 60 * jaccard(candidate.tokens, prev.tokens);
      }
      for (const earlier of ordered.slice(-2)) {
        score += 50 * [...candidate.tagset].filter((t) => earlier.tagset.has(t)).length;
        score += earlier.fam === candidate.fam ? 40 : 0;
        score += 20 * jaccard(candidate.tokens, earlier.tokens);
      }
      if (score < bestScore) {
        bestScore = score;
        best = index;
      }
    });
    const [chosen] = remaining.splice(best, 1);
    ordered.push(chosen);
    prev = chosen;
  }
  return ordered.map((x) => x.item);
}

function serializePost(post) {
  const lines = [];
  lines.push("  {");
  lines.push(`    slug: ${tsString(post.slug)},`);
  lines.push(`    title: ${tsString(post.title)},`);
  lines.push(`    category: ${tsString(post.category)},`);
  lines.push(`    description: ${tsString(post.description)},`);
  lines.push(`    date: ${tsString(post.date)},`);
  lines.push(`    time: ${tsString(post.time)},`);
  lines.push(`    tags: [${post.tags.map(tsString).join(", ")}],`);
  lines.push(`    keywords: [${post.keywords.map(tsString).join(", ")}],`);
  lines.push("    content: [");
  for (const block of post.content) {
    if (block.type === "list") {
      lines.push(`      { type: "list", items: [${block.items.map(tsString).join(", ")}] },`);
    } else if (block.type === "code") {
      lines.push(`      { type: "code", lang: ${tsString(block.lang)}, code: ${tsString(block.code)} },`);
    } else {
      lines.push(`      { type: ${tsString(block.type)}, text: ${tsString(block.text)} },`);
    }
  }
  lines.push("    ],");
  lines.push("  }");
  return lines.join("\n");
}

function main() {
  const pkgPath = resolve(input);
  if (!existsSync(pkgPath)) fail(`path not found: ${pkgPath}`);
  const { dir, cleanup } = openPackage(pkgPath);
  try {
    const articlesDir = existsSync(join(dir, "articles")) ? join(dir, "articles") : dir;
    const files = readdirSync(articlesDir).filter((f) => f.toLowerCase().endsWith(".md"));
    if (!files.length) fail(`no .md articles found in ${articlesDir}`);

    const source = readFileSync(POSTS_PATH, "utf8");
    const existing = parseExisting(source);
    const existingSlugs = new Set(existing.map((p) => p.slug));
    const existingTitles = new Set(existing.map((p) => normalizeTitle(p.title)));
    const existingCanonicals = new Set(existing.map((p) => `https://mattiaciuni.com/thoughts/${p.slug}/`.toLowerCase()));

    const skipped = [];
    const fresh = [];
    for (const file of files.sort()) {
      const raw = readFileSync(join(articlesDir, file), "utf8");
      const { data, body } = parseFrontmatter(raw, file);
      const slug = String(data.slug || "").trim();
      const title = String(data.title || "").trim();
      const canonical = String(data.canonical || "").trim().toLowerCase();
      if (!slug || !title) {
        skipped.push(`${file}: missing slug or title`);
        continue;
      }
      const titleKey = normalizeTitle(title);
      if (existingSlugs.has(slug) || existingCanonicals.has(canonical) || existingTitles.has(titleKey)) {
        const revision = String(data.operation || "").includes("revision");
        skipped.push(`${file}: duplicate (${revision ? "revision candidate, existing canonical URL kept" : "already in lib/posts.ts"})`);
        continue;
      }
      if (wordCount(body) < MIN_WORDS) {
        skipped.push(`${file}: below ${MIN_WORDS} words (${wordCount(body)})`);
        continue;
      }
      const tags = Array.isArray(data.tags) ? data.tags : [];
      const keywords = Array.isArray(data.keywords) ? data.keywords : [];
      const content = blocksFromBody(body);
      if (!content.some((b) => b.type === "p")) {
        skipped.push(`${file}: body has no paragraphs`);
        continue;
      }
      fresh.push({
        id: String(data.id || file),
        slug,
        title,
        category: String(data.category || "Thoughts"),
        description: String(data.description || ""),
        tags,
        keywords,
        query: String(data.primary_query || ""),
        intent: String(data.search_intent || ""),
        content,
      });
    }

    if (!fresh.length) {
      console.log(`editorial-queue: no new articles (${skipped.length} skipped, duplicates included). Nothing to do.`);
      for (const line of skipped.filter((s) => !s.includes("duplicate") && !s.includes("revision"))) console.log(`  - ${line}`);
      return;
    }

    // Occupied calendar: existing pieces from today onward count against the cap.
    const now = romeNow();
    const occupied = new Map();
    for (const post of existing) {
      if (!post.date || post.date < now.day) continue;
      if (!occupied.has(post.date)) occupied.set(post.date, { count: 0, times: new Set() });
      const entry = occupied.get(post.date);
      entry.count++;
      if (post.time) entry.times.add(post.time);
    }
    // The most recent scheduled piece is the boundary for topic alternation.
    const lastScheduled = existing
      .filter((p) => p.date >= now.day)
      .sort((a, b) => (a.date === b.date ? String(a.time || "").localeCompare(String(b.time || "")) : a.date.localeCompare(b.date)))
      .at(-1);

    const ordered = alternate(fresh, lastScheduled || null);
    let day = now.day;
    let guard = 0;
    const takeSlot = () => {
      while (guard++ < 3650 * SLOTS.length) {
        const entry = occupied.get(day) || { count: 0, times: new Set() };
        if (!occupied.has(day)) occupied.set(day, entry);
        if (entry.count < MAX_PER_DAY) {
          for (const slot of SLOTS) {
            if (entry.times.has(slot)) continue;
            if (day === now.day && minutesOf(slot) <= now.minutes) continue;
            entry.times.add(slot);
            entry.count++;
            return { date: day, time: slot };
          }
        }
        day = addDays(day, 1);
      }
      fail("could not find a free slot in the next ten years");
    };

    const added = [];
    for (const post of ordered) {
      const slot = takeSlot();
      added.push({ ...post, ...slot });
    }

    if (dryRun) {
      console.log(`editorial-queue: DRY RUN, ${added.length} new article(s) would be queued, ${skipped.length} skipped.`);
    } else {
      const cmsIndex = source.indexOf("const cmsPosts =");
      if (cmsIndex < 0) fail("cannot find the raw array end in lib/posts.ts");
      const rawEnd = source.lastIndexOf("\n];", cmsIndex);
      if (rawEnd < 0) fail("cannot find the raw array end in lib/posts.ts");
      const serialized = added.map(serializePost).join(",\n");
      const updated = `${source.slice(0, rawEnd)}\n${serialized},${source.slice(rawEnd)}`;
      writeFileSync(POSTS_PATH, updated, "utf8");
      console.log(`editorial-queue: added ${added.length} article(s) to lib/posts.ts, ${skipped.length} skipped.`);
    }
    for (const post of added) {
      console.log(`  + ${post.date} ${post.time}  ${post.id}  ${post.slug}`);
    }
    for (const line of skipped) console.log(`  - ${line}`);
    console.log("Next: run the visual pipeline for the new slugs (og/cover/illustration) before their date, then npm run build && node scripts/verify.js.");
  } finally {
    cleanup();
  }
}

main();
