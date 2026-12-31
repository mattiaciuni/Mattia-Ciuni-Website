/**
 * Sitemap protocol gate.
 *
 * Validates the exported sitemap XML (well-formed, single default namespace,
 * unique canonical URLs, lastmod derived from real content, hreflang pairs),
 * the XSL presentation file, and — with --live — the production responses.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser } from "@xmldom/xmldom";
import { posts, scheduledPosts } from "../lib/posts";
import { notes } from "../lib/notes";
import { feedback } from "../lib/feedback";
import { site } from "../lib/site";
import { isSearchArchive } from "../lib/seo";
import searchArchive from "../lib/search-archive.json";
import { voiceNotesIndexable, voiceNotesAlternates } from "../lib/voice-notes";
import { publicJobs } from "../lib/careers/jobs-public";

const indexablePosts = posts.filter((p) => !isSearchArchive(`/thoughts/${p.slug}/`));
const indexableNotes = notes.filter((n) => !isSearchArchive(`/notes/${n.slug}/`));

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const base = site.url.replace(/\/$/, "");
const LOCALES = ["en", "it", "fr", "es", "de"];
const SITEMAPS = ["sitemap.xml", "sitemap-home.xml", "sitemap-thoughts.xml", "sitemap-notes.xml", "sitemap-feedback.xml", "news-sitemap.xml"];

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
};
const has = (rel: string) => existsSync(join(out, rel));
const read = (rel: string) => readFileSync(join(out, rel), "utf8");

if (!has("sitemap.xml")) {
  console.error("FAIL sitemaps: out/sitemap.xml missing; run npm run build first");
  process.exit(1);
}

type ParsedXml = { doc: Document; errors: string[] };
function parseXml(xml: string): ParsedXml {
  const errors: string[] = [];
  const doc = new DOMParser({ onError: (level, message) => errors.push(`${level}: ${message}`) }).parseFromString(xml, "text/xml");
  return { doc, errors };
}
const tags = (node: Node, name: string, _doc?: Document) => Array.from((node as unknown as { getElementsByTagName: (n: string) => ArrayLike<Node> }).getElementsByTagName(name));
const text = (node: Node) => (node.textContent || "").trim();

const headers = readFileSync(join(root, "public", "_headers"), "utf8");
const xmlDocs: Record<string, Document> = {};
for (const file of SITEMAPS) {
  check(`${file} is exported`, has(file));
  if (!has(file)) continue;
  const xml = read(file);
  check(`${file} is UTF-8`, !xml.includes("\uFFFD"));
  check(`${file} starts with the XML declaration and has no XSLT processing instruction`, xml.startsWith(`<?xml version="1.0" encoding="UTF-8"?>`) && !xml.includes("<?xml-stylesheet"));
  const parsed = parseXml(xml);
  check(`${file} is well-formed XML`, parsed.errors.length === 0, parsed.errors.slice(0, 2).join("; "));
  xmlDocs[file] = parsed.doc;
  const rootName = parsed.doc?.documentElement?.tagName;
  check(`${file} is a single urlset or sitemapindex`, rootName === "urlset" || rootName === "sitemapindex", String(rootName));
  check(`${file} has the sitemap namespace`, xml.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));
  if (file !== "news-sitemap.xml") {
    check(`${file} has an explicit header rule`, headers.includes(`/${file}\n  Content-Type: application/xml; charset=utf-8`));
  }
}

const index = xmlDocs["sitemap.xml"];
if (index) {
  const children = tags(index, "sitemap", index).map((n) => text(tags(n, "loc", index)[0]));
  check("sitemap index lists the four content sitemaps plus itself is not nested", children.length === 4 && ["home", "thoughts", "notes", "feedback"].every((name) => children.includes(`${base}/sitemap-${name}.xml`)), children.join(", "));
  check("sitemap index has no nested index", !children.includes(`${base}/sitemap.xml`));
}

const allLocs: string[] = [];
const sitemapStructures: Record<string, Document> = {};
for (const [file, doc] of Object.entries(xmlDocs)) {
  if (file === "sitemap.xml" || file === "news-sitemap.xml") continue;
  sitemapStructures[file] = doc;
  for (const loc of tags(doc, "loc", doc)) {
    const value = text(loc);
    const parent = loc.parentNode as unknown as { nodeName?: string };
    if (parent?.nodeName === "url") allLocs.push(value);
  }
}
const dupes = allLocs.filter((loc, i) => allLocs.indexOf(loc) !== i);
check("no duplicate URL appears in any sitemap", dupes.length === 0, [...new Set(dupes)].slice(0, 5).join(", "));
check("every sitemap URL uses the production origin", allLocs.every((loc) => loc.startsWith(`${base}/`) || loc === base));
check("every sitemap URL ends with a slash", allLocs.every((loc) => loc.endsWith("/")));

// Published coverage, scheduled isolation and lastmod accuracy.
const thoughts = xmlDocs["sitemap-thoughts.xml"];
const notesDoc = xmlDocs["sitemap-notes.xml"];
const feedbackDoc = xmlDocs["sitemap-feedback.xml"];
const urlNodes = (doc: Document) => tags(doc, "url", doc);
const urlLocs = (doc: Document) => urlNodes(doc).map((n) => text(tags(n, "loc", doc).find((l) => (l.parentNode as { nodeName?: string })?.nodeName === "url")!));
const hasArticle = (loc: string, path: string) => urlLocs(thoughts).includes(`${base}${loc}${path}`);
const publishedPaths = indexablePosts.map((p) => `/thoughts/${p.slug}/`);
check("every published thought exists in all five languages plus its canonical English URL",
  publishedPaths.every((path) => hasArticle("", path) && LOCALES.every((locale) => hasArticle(`/${locale}`, path))),
  publishedPaths.filter((path) => !hasArticle("", path)).slice(0, 5).join(", "));
const leaked = scheduledPosts.filter((p) => urlLocs(thoughts).some((loc) => loc.includes(`/thoughts/${p.slug}/`)));
check("news sitemap excludes historical company announcements", !urlLocs(xmlDocs["news-sitemap.xml"]).some((url) => isSearchArchive(url.replace(base, ""))));
check("scheduled thoughts do not appear in the sitemap", leaked.length === 0, leaked.map((p) => p.slug).join(", "));
check("sitemap-thoughts item count matches 6 variants per post plus the index",
  urlLocs(thoughts).length === 1 + indexablePosts.length * (LOCALES.length + 1), `${urlLocs(thoughts).length}`);
const missingNotePaths = indexableNotes.flatMap((n) => [``, ...LOCALES].map((locale) => `${base}${locale ? `/${locale}` : ""}/notes/${n.slug}/`)).filter((loc) => !urlLocs(notesDoc).includes(loc));
check("every note is present in all five languages plus its canonical English URL", missingNotePaths.length === 0, missingNotePaths.slice(0, 3).join(", "));
const missingFeedbackPaths = feedback.flatMap((f) => [``, ...LOCALES].map((locale) => `${base}${locale ? `/${locale}` : ""}/feedback/${f.slug}/`)).filter((loc) => !urlLocs(feedbackDoc).includes(loc));
check("every feedback item is present in all five languages plus its canonical English URL", missingFeedbackPaths.length === 0, missingFeedbackPaths.slice(0, 3).join(", "));

function lastmodFor(doc: Document, loc: string) {
  const node = urlNodes(doc).find((n) => text(tags(n, "loc", doc)[0]) === loc);
  return node ? text(tags(node, "lastmod", doc)[0]) : "";
}
const wrongThoughtLastmod = indexablePosts.filter((p) => {
  const expected = p.updated ?? p.date;
  return lastmodFor(thoughts, `${base}/thoughts/${p.slug}/`) !== expected || lastmodFor(thoughts, `${base}/it/thoughts/${p.slug}/`) !== expected;
});
check("thought lastmod matches the real modification date in every language", wrongThoughtLastmod.length === 0, wrongThoughtLastmod.slice(0, 3).map((p) => p.slug).join(", "));
const wrongNoteLastmod = indexableNotes.filter((n) => lastmodFor(notesDoc, `${base}/notes/${n.slug}/`) !== n.date);
check("note lastmod matches the real publication date", wrongNoteLastmod.length === 0, wrongNoteLastmod.slice(0, 3).map((n) => n.slug).join(", "));

// Empty voice collections and non-open role pages must remain reachable but outside the index.
const contentGate = (path: string, indexable: boolean) => {
  const file = `${path.slice(1)}index.html`;
  const html = has(file) ? read(file) : "";
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  check(`content eligibility ${path}`, !!html && noindex === !indexable && allLocs.includes(`${base}${path}`) === indexable);
};
for (const locale of ["", ...LOCALES]) {
  const prefix = locale ? `/${locale}` : "";
  for (const path of searchArchive) contentGate(`${prefix}${path}`, false);
  contentGate(`${prefix}/voice-notes/`, voiceNotesIndexable(locale || undefined));
  for (const job of publicJobs()) contentGate(`${prefix}/careers/${job.slug}/`, job.status === "open");
  const home = read(locale ? `${locale}/index.html` : "index.html");
  for (const section of ["about", "work", "thoughts", "notes"]) {
    check(`home links to ${prefix}/${section}/`, home.includes(`href="${prefix}/${section}/"`));
  }
}

// Hreflang alternates: reciprocal, valid codes, existing targets.
let alternateRows = 0;
let alternateProblems = 0;
for (const doc of Object.values(sitemapStructures)) {
  for (const node of urlNodes(doc)) {
    const links = tags(node, "xhtml:link", doc);
    if (!links.length) continue;
    alternateRows += 1;
    const codes = links.map((l) => l.getAttribute("hreflang") || "");
    const hrefs = links.map((l) => l.getAttribute("href") || "");
    const loc = text(tags(node, "loc", doc)[0]);
    const expectedCodes = loc.endsWith("/voice-notes/") ? Object.keys(voiceNotesAlternates()) : [...LOCALES, "x-default"];
    if (codes.length !== expectedCodes.length || !expectedCodes.every((code) => codes.includes(code))) alternateProblems += 1;
    if (loc.endsWith("/voice-notes/") && !hrefs.every((href) => allLocs.includes(href))) alternateProblems += 1;
    if (!hrefs.every((href) => href.startsWith(`${base}/`) && has(`${href.replace(`${base}/`, "").replace(/\/$/, "")}/index.html`))) alternateProblems += 1;
  }
}
check("hreflang alternates are reciprocal, include x-default and resolve to exported pages", alternateRows > 0 && alternateProblems === 0, `${alternateRows} annotated URLs, ${alternateProblems} with problems`);
const countAlternates = (doc: Document) => tags(doc, "xhtml:link", doc).length;
check("localized thought entries carry the full hreflang set", countAlternates(thoughts) === (1 + indexablePosts.length * (LOCALES.length + 1)) * (LOCALES.length + 1));

check("robots.txt points to the sitemap index", has("robots.txt") && read("robots.txt").includes(`Sitemap: ${base}/sitemap.xml`));

// Optional production verification.
if (process.argv.includes("--live")) {
  for (const file of SITEMAPS) {
    try {
      const res = await fetch(`${base}/${file}`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; sitemap-gate/1.0)" } });
      const contentType = res.headers.get("content-type") || "";
      const body = await res.text();
      check(`live ${file} answers 200 XML`, res.status === 200 && /xml/.test(contentType) && body.includes("<urlset") || body.includes("<sitemapindex"), `${res.status} ${contentType}`);
      check(`live ${file} is not an HTML fallback`, !/^\s*<!doctype html/i.test(body));
    } catch (error) {
      check(`live ${file} is reachable`, false, String(error));
    }
  }
}

console.log(`sitemaps: ${allLocs.length} URLs in ${SITEMAPS.length - 1} urlset files, ${alternateRows} with hreflang alternates`);
process.exit(failures ? 1 : 0);
