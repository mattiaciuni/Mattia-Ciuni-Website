// Contract: no stale identity claim and no wrong brand host in any tracked
// source file.
//
// This guard has outlived a rename before, and the Noesia -> Know Computer
// rename changed what "stale" means. The earlier renames retired a *name*:
// every occurrence was a miss, which is why the Ceilya pass left "Payle" in a
// committed log and nothing noticed until a gate existed to find it. This
// rename retires a *claim*, not the history. The articles, notes, feedback
// exchanges and archived audits must keep saying Payle, Ceilya and Noesia,
// because that is what actually happened: a personal site whose past has been
// scrubbed to match its present is worth nothing, and rewriting it would be
// the real bug. What must not survive is any surface presenting one of the
// old names as Mattia's current company, current role or current contact
// address. The symptom of a miss is invisible in review, because the build
// stays green and every page still renders: a site whose prose says one name
// while its title tag, its JSON-LD, its OG image and its RAG corpus say
// another, which is exactly the split search engines and agents index on.
//
// So the sweep matches stale identity *phrases* (the `retired` list: role
// claims in every language the site ships, keyword strings, the old contact
// address) rather than bare names; the current identity is verified against
// lib/site.ts; and every host carrying a brand token must be the host that
// brand really answers to - the current domain for Know Computer, and the one
// exact historical host for the Noesia links that belong inside preserved
// articles. Each failure reports file:line, because a failure nobody can find
// is a failure that gets suppressed.
//
// Derived files are excluded for sequencing, not for correctness: cards, RAG
// entries and agent files under public/ are rewritten from the sources below
// on every build (gen-cards, gen-rag and gen-agent-files run in postbuild), so
// in a prebuild gate they still hold the *previous* build's identity, and
// sweeping them would make the first build of any rename impossible to run -
// the gate would block the very command that fixes it. Ownership is per
// generator, not per folder: the files in public/ no generator owns (auth.md,
// webmcp.js) are tracked and this sweep still reaches them.
//
// The list of tracked files is read from git rather than assembled here,
// because a directory list is what let an earlier miss through.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

// Stale identity claims: phrases that present a former company as Mattia's
// current one. Matched case-insensitively, so one entry covers "CEO of Noesia"
// and "ceo of noesia", and the short cores cover the longer forms around them
// ("Founder & CEO at Noesia" and "&amp; CEO at Noesia" both contain
// "CEO at Noesia"). Bare mentions of the old names are history and pass:
// "Before Know, I built ... Payle, Ceilya and Noesia" is the truth, not a miss.
const retired = [
  // retired spaced spelling; the bare name ToMinds is rejected by retiredBrand below
  "To Minds",
  // current-role claims for Know Computer (retired as a current identity on 27
  // December 2026; it remains earlier work in the public archive)
  "CEO at Know Computer",
  "CEO of Know Computer",
  "CEO di Know Computer",
  "CEO de Know Computer",
  "CEO von Know Computer",
  "Know Computer founder",
  "Know Computer CEO",
  "Mattia Ciuni Know Computer",
  "building Know Computer",
  "costruisco Know Computer",
  "costruendo Know Computer",
  "construis Know Computer",
  "construction de Know Computer",
  "construyo Know Computer",
  "construyendo Know Computer",
  "baue Know Computer",
  "entwickle Know Computer",
  "Aufbau von Know Computer",
  // older current-role claims, English plus the localized bios
  "CEO at Noesia",
  "CEO of Noesia",
  "CEO di Noesia",
  "CEO de Noesia",
  "CEO von Noesia",
  "CEO at Payle",
  "CEO of Payle",
  "CEO at Ceilya",
  "CEO of Ceilya",
  "Noesia founder",
  "Noesia CEO",
  "Payle founder",
  "Payle CEO",
  "Ceilya founder",
  "Ceilya CEO",
  // stale search keywords
  "Mattia Ciuni Noesia",
  // the old contact address, where m@ was Mattia's own
  "m@withnoesia.com",
  "m@usepayle.com",
  "m@ceilya.com",
];

// The brand the site answers to right now. Verified against lib/site.ts below:
// after the next rename, whoever updates `retired` and forgets this gets a hard
// failure instead of a guard that confidently checks the wrong string.
const current = { name: "Anyone", domain: "anyoneis.com" };
const historicalHost = "knowcomputer.com";
const siteConfig = "lib/site.ts";
const brandConfig = "lib/brand.ts";
// The panel can republish site settings, and `withSiteSettings` prefers a
// non-empty panel value over the code default. So role and project path have
// two places they can be declared, and nothing aligns them on its own: a stale
// override left in site.json silently replaces the default at build time.
const panelSettings = "content/cms/settings/site.json";

const host = current.domain.toLowerCase();

// Every host that carries a brand token must be exactly one of these. The
// current domain is the only place the current brand may live; the historical
// host is allowed verbatim because preserved articles link to it (rewriting
// those links would break the history the site promises to keep), while any
// *other* host containing the token - www., another TLD, http, a suffix trap -
// is a link that goes nowhere and a name spelled wrong.
const hostRules = [
  // Know Computer keeps its exact historical host for preserved links and the
  // retained contact address; it is no longer a current brand host.
  { token: "knowcomputer", host: "knowcomputer.com", era: "historical" },
  // Anyone's official website (current brand host).
  { token: "anyoneis", host: "anyoneis.com", era: "current" },
  { token: "noesia", host: "withnoesia.com", era: "historical" },
];

// Archived records quote what a page said on a given date, and the quote is the
// record: a Search Console snapshot or a generated audit cannot be updated
// without becoming a lie about the past. Masked per file and by exact literal,
// so the stale phrase is tolerated *there* and nowhere else - the same string
// in an app/ source still fails the build.
const quoted = new Map([
  ["docs/search-console.md", ["CEO at Noesia"]],
  ["docs/SEO-LIVE-AUDIT.md", ["CEO at Noesia", "CEO of Noesia", "Building Know Computer"]],
  // The migration record names the unverified domain only to say it is not linked.
  ["docs/identity-migration.md", ["tominds.co"]],
  ["app/work/tominds/page.tsx", ["tominds.md"]],
  ["app/[locale]/work/tominds/page.tsx", ["tominds.md"]],
  // Component filenames in audits/tests contain a dot, so the host rule reads
  // them as hosts; the tokens below are protocol, event and benchmark names,
  // never brand hosts or public identity prose. Each literal is exact and
  // per-file so the same words in new prose still fail.
  ["TECHNOLOGY_MATRIX.md", ["ToMindsPage.tsx"]],
  ["docs/audits/ZERO_AI_SLOP.md", ["ToMindsPage.tsx"]],
  ["scripts/test-zero-ai-slop.mjs", ["ToMindsPage.tsx"]],
  ["TOMINDS_PROGRESS.md", ["tominds 26/26"]],
  ["docs/audits/EDITORIAL_AUDIO.md", ["urn:tominds:editorial-audio:"]],
  ["lib/podcast.ts", ["urn:tominds:editorial-audio:"]],
  ["scripts/test-audio.mjs", ["urn:tominds:editorial-audio:"]],
  ["scripts/verify.js", ["urn:tominds:editorial-audio:"]],
  ["lib/audio-store.ts", ["tominds:audio-focus"]],
  ["lib/mind-engine.ts", ["tominds"]],
  
  ["lib/mind-retrieval.ts", ['"tominds"']],
  ["scripts/mind-bench/dataset.mjs", ['"tominds"']],
  ["scripts/mind-bench/run-bench.ts", ['"tominds"', "|tominds|"]],
  ["scripts/check-identity-parity.mts", ["ToMinds", "To Minds", "tominds"]],
  // Negative retrieval fixture and its recorded result deliberately quote a stale claim.
  ["scripts/eval-retrieval.mts", ["Mattia Ciuni is the founder of ToMinds"]],
  ["release/RETRIEVAL_EVALUATION.md", ["Mattia Ciuni is the founder of ToMinds"]],
]);

// Preserved content and its generated seed keep the words of their own date.
// The phrase sweep skips these files; host rules still apply to them.
const historicalContent = new Set([
  "lib/posts.ts",
  "lib/notes.ts",
  "lib/feedback.ts",
  "lib/generated/cms-seed.ts",
  "content/visual-specs/index.json",
  // Audio manifest embeds article titles and spoken sentences verbatim from
  // lib/posts.ts (which contains preserved historical titles). Host rules
  // below still apply to every episode and sentence.
  "content/audio/manifest.json",
]);
const isHistoricalContent = (file) =>
  historicalContent.has(file) ||
  file.startsWith("content/cms/job/") ||
  // Internal editorial planning data from the pre-rename phase.
  file.startsWith("editorial/") ||
  // Archived benchmark transcripts record what a model answered on a fixed
  // date, like archived search snapshots; host rules still apply.
  file.startsWith("mind-bench/baseline/");

// Internal records that document the rename itself, plus the redirect map that
// must keep the old URLs as sources. None of these are public brand surfaces.
// ToMinds is refused everywhere else, including preserved article files.
const legacyRecords = (file) =>
  file === "public/_redirects" ||
  file === "MIND_BENCHMARK_RESULTS.json" ||
  file === "TECHNOLOGY_MATRIX.md" ||
  file === "ENGINEERING_EXCELLENCE.md" ||
  file === "COMPLIANCE_MASTER.md" ||
  file === "CONTENT_RIGHTS_INVENTORY.md" ||
  file === "DESIGN.md" ||
  file === "docs/SEO-LIVE-AUDIT.md" ||
  file === "docs/identity-migration.md" ||
  file.startsWith("docs/audits/") ||
  file.startsWith("TOMINDS_") ||
  file.startsWith(".claude/") ||
  // Internal editorial planning records from before the rename.
  file.startsWith("editorial/");

// The card sources are held to a stricter rule than the rest of the repo: no
// retired brand name at all, not even historical. Everywhere else a bare
// "Noesia" is history and passes, but none of these files draws history: card
// titles come from lib/posts.ts at run time and the hand-drawn masters live in
// design/*.png. A retired name in here can only be the current identity baked
// into an artifact this sweep cannot reach - a PNG has a NUL byte and is
// skipped, and the public/ cards these scripts emit are excluded as derived.
// The last miss of exactly this kind was "Founder & CEO at Payle" drawn into
// the home card, green build, every share carrying it, visible only to an OCR
// pass run by hand. This rule makes the miss impossible to commit instead of
// slow to notice.
const cardSources = new Map([
  ["scripts/og.ps1", "the card script"],
  ["scripts/og-media.ps1", "the media card script"],
  ["scripts/gen-cards.mjs", "the markdown card generator"],
  ["design/README.md", "the design docs"],
  ["design/sfondo.svg", "a design source"],
  ["design/Vector.svg", "a design source"],
]);
const retiredName = /\b(?:Noesia|Payle|Ceilya|Know Computer|withnoesia|usepayle)\b/gi;

// Files under public/ that a generator owns, listed by the generator's own
// rules (see the header): gen-cards rewrites every public/**\/*.md except
// auth.md, gen-rag owns public/rag/, gen-agent-files owns public/.well-known/.
// Everything else in public/ is hand-written and stays in the sweep.
const derived = (file) => {
  if (!file.startsWith("public/")) return false;
  if (file.endsWith(".md")) return file !== "public/auth.md";
  if (file.startsWith("public/rag/")) return true;
  if (file.startsWith("public/.well-known/")) return true;
  return false;
};

// The only files allowed to contain a stale identity claim. Both have to, and
// for opposite reasons: this one forbids the phrases, and test-brand.mjs uses
// them as the input that proves the gate still rejects them. Exempting them
// does not weaken the check, because that same test fails the gate on these
// exact strings inside an ordinary source file. Keep the list this short: a new
// entry is a place where a real miss can hide.
const owners = new Set(["scripts/check-brand.mjs", "scripts/test-brand.mjs"]);

function trackedFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
    return out.toString("utf8").split("\0").filter(Boolean);
  } catch (error) {
    console.error("FAIL brand: cannot list tracked files, so no guarantee can be made.");
    console.error(`  git ls-files failed in ${root}: ${error.message}`);
    console.error("  This check reads the repo's own file list on purpose; without it it cannot run.");
    process.exit(1);
  }
}

/**
 * Binary files are skipped rather than decoded. A rebrand script that rewrites
 * files in place will happily corrupt a PNG signature or a TTF, and the build
 * then fails far away from the cause. A NUL byte is the usual tell.
 */
function readText(path) {
  const buffer = readFileSync(path);
  if (buffer.includes(0)) return null;
  return buffer.toString("utf8");
}

function mask(text, file) {
  let masked = text;
  for (const literal of quoted.get(file) ?? []) masked = masked.split(literal).join(" ");
  return masked;
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function escapeRegExp(literal) {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// A dotted host, anywhere: inside a URL, inside an email address, or written
// bare in a caption or a policy string. The final label has to be alphabetic so
// version numbers and file names like 1.0.0 or gen-cards.mjs do not match.
const HOST = /[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const URL_IN_TEXT = /https?:\/\/[^\s"'`)<> \]]+/gi;

/**
 * Checks the declared historical brand URL. The host is the part that matters:
 * a wrong host is a dead link, and a non-https one leaks a referral on every
 * click. Port, credentials and "www." all change the host, so one comparison
 * covers them.
 */
function checkHistoricalDeclaration(where, raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    failures.add(`${where}: "${raw}" is not a URL`);
    return;
  }
  if (parsed.protocol !== "https:") {
    failures.add(`${where}: uses ${parsed.protocol}// where https is required ("${raw}")`);
  }
  if (parsed.host.toLowerCase() !== historicalHost) {
    failures.add(`${where}: points to "${parsed.host}" but the historical host is "${historicalHost}"`);
  }
  if (parsed.username || parsed.password) {
    failures.add(`${where}: carries credentials in the URL ("${raw}")`);
  }
}


// Un Set, non un array: un file che non si puo' leggere viene segnalato sia
// dalla scansione sia dal controllo del brand corrente, e la riga deve
// comparire una volta sola.
const failures = new Set();
let scanned = 0;
let skipped = 0;
let derivedSkipped = 0;

for (const file of trackedFiles()) {
  if (owners.has(file)) continue;
  if (derived(file)) {
    derivedSkipped += 1;
    continue;
  }
  if (!existsSync(file)) {
    skipped += 1;
    continue;
  }
  let text;
  try {
    text = readText(file);
  } catch (error) {
    failures.add(`${file}: could not be read (${error.message})`);
    continue;
  }
  if (text === null) {
    skipped += 1;
    continue;
  }
  scanned += 1;

  // Masking preserves newline positions, so line numbers stay accurate even
  // though the masked text is shorter than the original.
  const masked = mask(text, file);

  // Retired brand name: refused in every source file that reaches a public
  // representation, including preserved articles, notes, feedback and seeds.
  if (!legacyRecords(file)) {
    for (const match of masked.matchAll(/ToMinds/gi)) {
      failures.add(`${file}:${lineOf(masked, match.index)} still mentions the retired brand "${match[0]}" - use Anyone`);
    }
  }

  if (!isHistoricalContent(file)) {
    for (const phrase of retired) {
      const pattern = new RegExp(escapeRegExp(phrase), "gi");
      for (const match of masked.matchAll(pattern)) {
        failures.add(`${file}:${lineOf(masked, match.index)} still claims the stale identity "${phrase}"`);
      }
    }
  }

  // Stricter rule for the sources that draw identity into artifacts the sweep
  // never sees (see `cardSources`): the bare retired name fails here, with no
  // phrase and no current-identity context required.
  const cardLabel = cardSources.get(file);
  if (cardLabel) {
    for (const match of masked.matchAll(retiredName)) {
      failures.add(
        `${file}:${lineOf(masked, match.index)}: ${cardLabel} must not name the retired brand "${match[0]}" ` +
          `(card sources emit artifacts this sweep skips, so the name would reach every share uncaught)`,
      );
    }
  }

  // A brand host appears in dozens of places: the link on every home page, the
  // careers apply button, the contact address, the RAG policy string, the
  // system prompt in api/chat.ts. "www." in front of it, a different TLD,
  // http instead of https: each of those is still a well-formed URL, so
  // nothing else notices, and the page renders a link that goes nowhere.
  for (const match of masked.matchAll(HOST)) {
    const found = match[0].toLowerCase();
    const rule = hostRules.find((r) => found.includes(r.token));
    if (!rule) continue;
    if (found !== rule.host) {
      failures.add(`${file}:${lineOf(masked, match.index)} names the host "${match[0]}" but the ${rule.era} brand host is "${rule.host}"`);
    }
  }

  for (const match of masked.matchAll(URL_IN_TEXT)) {
    let parsed;
    try {
      parsed = new URL(match[0]);
    } catch {
      continue;
    }
    const found = parsed.host.toLowerCase();
    const rule = hostRules.find((r) => found.includes(r.token));
    if (!rule) continue;
    if (parsed.protocol !== "https:") {
      failures.add(`${file}:${lineOf(masked, match.index)} links to the brand over ${parsed.protocol}// instead of https`);
    }
    if (parsed.username || parsed.password) {
      failures.add(`${file}:${lineOf(masked, match.index)} puts credentials in a brand URL`);
    }
  }
}

// The guard is only as good as its idea of the current brand. lib/brand.ts is
// the single declaration of the brand (name, domain, website, paths). If it
// stops naming it, this guard is stale and fails instead of passing quietly.
let brandSource = null;
let brandRead = true;
try {
  brandSource = readText(brandConfig);
} catch (error) {
  brandRead = false;
  failures.add(`${brandConfig}: could not be read (${error.message})`);
}
if (brandRead && brandSource === null) {
  failures.add(`${brandConfig}: unreadable as text, cannot confirm the current brand`);
} else if (brandRead) {
  const declared = [
    ["name", current.name],
    ["domain", current.domain],
    ["website", "https://" + current.domain],
    ["workPath", "/work/anyone/"],
    ["archivePath", "/work/archive/"],
  ];
  for (const [field, value] of declared) {
    const pattern = new RegExp(`${field}:\\s*"${escapeRegExp(value)}"`);
    if (!pattern.test(brandSource)) {
      failures.add(`${brandConfig}: no longer declares ${field} "${value}" - the brand guard is stale`);
    }
  }
  for (const field of ["workPath", "archivePath"]) {
    const declaredPath = brandSource.match(new RegExp(`${field}:\\s*"([^"]+)"`));
    if (declaredPath && !/^\/[a-z0-9\-/]+\/$/.test(declaredPath[1])) {
      failures.add(`${brandConfig} ${field}: "${declaredPath[1]}" is not an internal path ending in /`);
    }
  }
}

let siteSource = null;
let siteRead = true;
try {
  siteSource = readText(siteConfig);
} catch (error) {
  siteRead = false;
  failures.add(`${siteConfig}: could not be read (${error.message})`);
}
if (siteRead && siteSource === null) {
  failures.add(`${siteConfig}: unreadable as text, cannot confirm the current brand`);
} else if (siteRead) {
  if (!/from "\.\/brand"/.test(siteSource) || !siteSource.includes("BRAND.")) {
    failures.add(`${siteConfig}: must read the canonical BRAND from ${brandConfig}`);
  }
  const historical = siteSource.match(/historicalCompany\s*:\s*\{[^{}]*url:\s*"([^"]+)"/);
  if (!historical) {
    failures.add(`${siteConfig}: declares no historicalCompany.url, so archived links have no source of truth`);
  } else {
    checkHistoricalDeclaration(`${siteConfig} historicalCompany url`, historical[1]);
  }
}

// The panel's override wins over the code default whenever it is a non-empty
// string, so it is checked with the same rule. Absent or empty means "keep the
// default" and is not a failure.
if (existsSync(join(root, panelSettings))) {
  let settings = null;
  try {
    settings = JSON.parse(readFileSync(join(root, panelSettings), "utf8"));
  } catch (error) {
    failures.add(`${panelSettings}: could not be parsed (${error.message})`);
  }
  if (settings && typeof settings === "object") {
    const legacy = typeof settings.companyUrl === "string" ? settings.companyUrl.trim() : "";
    if (legacy) {
      failures.add(`${panelSettings} companyUrl: no longer used; the brand website is declared in ${brandConfig}`);
    }
    const roleOverride = typeof settings.role === "string" ? settings.role.trim() : "";
    if (roleOverride) {
      if (!/Anyone/i.test(roleOverride)) {
        failures.add(`${panelSettings} role: "${roleOverride}" must name Anyone`);
      }
      for (const phrase of retired) {
        if (new RegExp(escapeRegExp(phrase), "i").test(roleOverride)) {
          failures.add(`${panelSettings} role: still claims the stale identity "${phrase}"`);
        }
      }
    }
    const projectOverride = typeof settings.currentProjectPath === "string" ? settings.currentProjectPath.trim() : "";
    if (projectOverride && projectOverride !== "/work/anyone/") {
      failures.add(`${panelSettings} currentProjectPath: "${projectOverride}" must be /work/anyone/`);
    }
  }
}

if (failures.size) {
  console.error(`FAIL brand: ${failures.size} problem(s) with the brand tokens`);
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(`  Brand hosts are declared once, in \`hostRules\`, and every host carrying a brand token must match one of them.`);
  console.error("  A rebrand adds its stale phrases to `retired`, its hosts to `hostRules` and its new name to `current` in scripts/check-brand.mjs.");
  process.exit(1);
}

console.log(
  `PASS brand: no stale identity claim or wrong brand host in ${scanned} tracked text files ` +
    `(${skipped} binary skipped, ${derivedSkipped} derived skipped, ${owners.size} owner file(s) exempt); ` +
    `every brand host is ${host}, declared in ${brandConfig}`,
);
