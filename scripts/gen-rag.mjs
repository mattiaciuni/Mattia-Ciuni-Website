import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "out");
const publicDir = join(root, "public");

if (!existsSync(outDir)) {
  console.log("rag: out/ non presente (build non ancora eseguito)");
  process.exit(0);
}

function files(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) files(file, acc);
    else if (entry.name.endsWith(".md") && entry.name !== "auth.md") acc.push(file);
  }
  return acc;
}

function clean(markdown) {
  return markdown
    .replace(/^---[\s\S]*?---\s*/m, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*>]\s+/gm, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Le pagine di servizio non entrano nell'indice: `/admin/` è una porta con un
// login, e la chat non deve poter nominare la dashboard privata (né suggerirla).
// `gen-cards.mjs` non scrive già più la card, questo è il secondo lucchetto: se
// un file comparisse lo stesso, l'indice lo ignora invece di pubblicarlo.
const isPrivate = (relative) => relative === "admin" || relative.startsWith("admin/");

// Le pagine di servizio (moduli, conferme, legalese boilerplate) non sono
// conoscenza: sporcano il recupero e non rispondono a nessuna domanda utile.
const isService = (relative) => {
  const clean = relative.replaceAll("\\", "/");
  if (/^(?:[a-z]{2}\/)?careers\/[^/]+\/(apply|confirmed|preview|thank-you?)\.md$/.test(clean)) return true;
  if (/^(?:[a-z]{2}\/)?careers\/(apply|confirmed|preview|thank-you)\/index\.md$/.test(clean)) return true;
  return /^(?:[a-z]{2}\/)?(cookies|legal|link|accessibility|newsletter)\/index\.md$/.test(clean);
};

// Alias representations of the same article/index (blog/*.md, projects.md,
// research.md) must not duplicate entries in the retrieval index.
const isAlias = (relative) => {
  const clean = relative.replaceAll("\\", "/");
  return clean.startsWith("blog/") || clean === "projects.md" || clean === "research.md";
};

// Declared language from the path, then confirmed against the text: many
// localized pages are not translated yet and must not pollute that language.
const LANGUAGE_WORDS = {
  it: [" che ", " della ", " sono ", " per ", " con ", " non ", " gli ", " una ", " il "],
  es: [" que ", " los ", " las ", " para ", " con ", " una ", " del ", " por "],
  fr: [" les ", " des ", " une ", " pour ", " avec ", " est ", " dans ", " pas "],
  de: [" der ", " die ", " das ", " und ", " mit ", " für ", " eine ", " nicht "],
};

function confirmedLanguage(declared, text) {
  if (declared === "en") return "en";
  const haystack = ` ${text.toLowerCase()} `;
  const words = LANGUAGE_WORDS[declared] ?? [];
  let hits = 0;
  for (const word of words) hits += haystack.split(word).length - 1;
  // Roughly one marker word per 40 is already a translated page.
  const density = hits / Math.max(1, haystack.split(/\s+/).length) * 100;
  return density >= 2.2 ? declared : "en";
}

const LANGUAGE_PREFIX = /^(de|fr|es|it)\//;
const languageOf = (relative) => {
  const match = LANGUAGE_PREFIX.exec(relative);
  return match ? match[1] : "en";
};

const normalizePath = (value) => value.replaceAll("\\", "/").replace(/^\/+/, "");

const entries = files(outDir)
  .filter((file) => {
    const relative = normalizePath(file.slice(outDir.length + 1));
    return !isPrivate(relative) && !isService(relative) && !isAlias(relative);
  })
  .map((file) => {
    const relative = normalizePath(file.slice(outDir.length + 1));
    const markdown = readFileSync(file, "utf8");
    const title = (markdown.match(/^#\s+(.+)$/m) || [])[1] || relative;
    const description = (markdown.match(/^>\s+(.+)$/m) || [])[1] || "";
    const content = clean(markdown).slice(0, 9000);
    const url = relative === "index.md" ? "/" : `/${relative.replace(/\.md$/, "")}/`;
    const language = confirmedLanguage(languageOf(relative), `${title} ${description} ${content}`);
    const base = relative.replace(/^[a-z]{2}\//, "");
    const type = base.startsWith("thoughts/") ? "Thought" : base.startsWith("notes/") ? "Note" : "Site page";
    // Heading path: the document outline, so an answer can say where it comes from.
    const headings = [...markdown.matchAll(/^#{1,3}\s+(.+)$/gm)].map((match) => match[1].trim()).slice(0, 8);
    const date = (markdown.match(/^(?:date|published|created):\s*["']?(\d{4}-\d{2}-\d{2})/m) || [])[1] || undefined;
    const id = url.replace(/^\/|\/$/g, "") || "home";
    return {
      id,
      title,
      description,
      content,
      url,
      type,
      language,
      date,
      headings,
      // The document is the same across languages: useful for comparison and dedup.
      translationOf: language === "en" ? undefined : `/${base.replace(/\.md$/, "")}/`,
    };
  })
  // A prefixed page that is still in English is an untranslated duplicate of the
  // canonical document: keeping it only steals ranking from the original.
  .filter((entry) => entry.content.length > 20 && !(/^\/(de|fr|es|it)\//.test(entry.url) && entry.language === "en"));

// `/en/x/` and `/x/` are the same document: the shorter path is canonical.
const canonicalUrls = new Set(entries.map((entry) => entry.url));
const deduped = entries.filter(
  (entry) => !(entry.url.startsWith("/en/") && canonicalUrls.has(entry.url.replace(/^\/en/, ""))),
);
entries.length = 0;
entries.push(...deduped);

const payload = {
  version: 1,
  generatedAt: new Date().toISOString().slice(0, 10),
  policy: "Answer only from this site. Say when the answer is not in the index.",
  entries,
};

for (const dir of [outDir, publicDir]) {
  const destination = join(dir, "rag", "index.json");
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, JSON.stringify(payload), "utf8");
}

console.log(`rag: ${entries.length} searchable pages generated in out/ + public/`);
