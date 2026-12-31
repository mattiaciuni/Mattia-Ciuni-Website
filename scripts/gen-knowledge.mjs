// Canonical public knowledge engine (generated postbuild).
//
// Reads the public static export (pages + markdown cards already generated from
// the authoritative registries), filters anything that is not public knowledge,
// and emits one versioned snapshot consumed by:
//   - /mcp (Model Context Protocol)
//   - /api/v1 (REST + OpenAPI)
//   - /a2a (Agent-to-Agent)
//   - /sparql (read-only RDF graph)
//   - /markdown/* (clean markdown corpus)
//   - /dataset/* (portable dataset + checksums)
//   - /graph* (JSON-LD / Turtle / N-Triples)
//   - /identity.jsonld, /.well-known/webfinger
//
// No new content is invented here. Every document, quote and relationship is
// derived deterministically from the exported public site or the curated
// entity registry in content/knowledge/.
import {
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const PUB = join(ROOT, "public");
const IDENTITY_REGISTRY = JSON.parse(readFileSync(join(ROOT, "lib/identity-registry.json"), "utf8"));
const PROFILE_IMAGE = IDENTITY_REGISTRY.profileImage;
const PROFILE_IMAGE_RECORD = {
  url: PROFILE_IMAGE.url,
  mime_type: PROFILE_IMAGE.mimeType,
  width: PROFILE_IMAGE.width,
  height: PROFILE_IMAGE.height,
  sha256: PROFILE_IMAGE.sha256,
  last_verified: PROFILE_IMAGE.lastVerified,
  identity_owner: IDENTITY_REGISTRY.identityOwner,
  official_profile_url: IDENTITY_REGISTRY.officialLinkedInProfile,
  caption: PROFILE_IMAGE.caption,
  source_provenance: PROFILE_IMAGE.sourceProvenance,
};

if (!existsSync(OUT)) {
  console.log("knowledge: out/ not present (build not run) - skipped");
  process.exit(0);
}

const SCHEMA_VERSION = "knowledge/1";
const GENERATED_AT = new Date().toISOString();

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function writeBoth(rel, body) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
  for (const dir of [OUT, PUB]) {
    const dest = join(dir, ...rel.split("/"));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
  }
  return buf;
}

function writeOut(rel, body) {
  const dest = join(OUT, ...rel.split("/"));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, body);
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2019;/g, "\u2019")
    .replace(/&#x2018;/g, "\u2018")
    .replace(/&#x201C;/g, "\u201c")
    .replace(/&#x201D;/g, "\u201d")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .trim();
}

function cleanText(value) {
  return decodeEntities(value)
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function htmlToMarkdown(html) {
  let text = html;
  text = text
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, "")
    .replace(/<button\b[\s\S]*?<\/button>/gi, "")
    .replace(/<form\b[\s\S]*?<\/form>/gi, "")
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<pre\b[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, (_, code) => `\n\n\`\`\`\n${decodeEntities(code)}\n\`\`\`\n\n`)
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, value) => `\n\n${"#".repeat(Number(level))} ${value}\n\n`)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, value) => `\n\n> ${value}\n\n`)
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, value) => `\n- ${value}`)
    .replace(/<\/?(?:ul|ol)\b[^>]*>/gi, "\n")
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, value) => `[${value}](${href})`)
    .replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<b\b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**")
    .replace(/<em\b[^>]*>([\s\S]*?)<\/em>/gi, "*$1*")
    .replace(/<i\b[^>]*>([\s\S]*?)<\/i>/gi, "*$1*")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<hr\s*\/?>/gi, "\n\n---\n\n")
    .replace(/<p\b[^>]*>/gi, "\n\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/?(?:div|section|article|main|header|aside)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "");

  text = cleanText(text)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => `[${label.replace(/\s+/g, " ").trim()}](${href.trim()})`)
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n");
  return text;
}

function extractContent(html) {
  const article =
    html.match(/<div\b[^>]*data-article-content[^>]*>([\s\S]*?)<\/div>\s*<\/article>/i)?.[1] ||
    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ||
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ||
    "";
  return htmlToMarkdown(article);
}

const LANGUAGES = {
  it: [" che ", " della ", " sono ", " per ", " con ", " non ", " gli ", " una ", " il "],
  es: [" que ", " los ", " las ", " para ", " con ", " una ", " del ", " por "],
  fr: [" les ", " des ", " une ", " pour ", " avec ", " est ", " dans ", " pas "],
  de: [" der ", " die ", " das ", " und ", " mit ", " für ", " eine ", " nicht "],
};

function confirmLanguage(declared, text) {
  if (declared === "en") return "en";
  const haystack = ` ${text.toLowerCase()} `;
  const markers = LANGUAGES[declared] || [];
  let hits = 0;
  for (const marker of markers) hits += haystack.split(marker).length - 1;
  const density = (hits / Math.max(1, haystack.split(/\s+/).length)) * 100;
  return density >= 2.2 ? declared : "en";
}

const LOCALE_PREFIX = /^(de|fr|es|it)\//;

function listIndexPages(dir, rel = "", acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "_next" || entry.name === "_astro") continue;
      listIndexPages(abs, rel ? `${rel}/${entry.name}` : entry.name, acc);
    } else if (entry.name === "index.html") {
      acc.push(rel);
    }
  }
  return acc;
}

function metaOf(html, re) {
  return decodeEntities((html.match(re) || [])[1] || "");
}

function typeOfPath(base) {
  if (base === "") return { type: "profile", label: "Home" };
  if (base === "about") return { type: "profile", label: "Profile" };
  if (base === "work") return { type: "index", label: "Work index" };
  if (base === "work/anyone") return { type: "company", label: "Company page" };
  if (base === "work/archive") return { type: "archive", label: "Archive" };
  if (base === "thoughts") return { type: "index", label: "Thoughts index" };
  if (/^thoughts\/[^/]+$/.test(base)) return { type: "article", label: "Article" };
  if (base === "notes") return { type: "index", label: "Notes index" };
  if (/^notes\/[^/]+$/.test(base)) return { type: "note", label: "Note" };
  if (base === "feedback") return { type: "index", label: "Feedback index" };
  if (/^feedback\/[^/]+$/.test(base)) return { type: "feedback", label: "Feedback exchange" };
  if (/^p\/[^/]+$/.test(base)) return { type: "page", label: "Page" };
  return { type: "page", label: "Page" };
}



function isPublicContentPath(pagePath) {
  const segments = pagePath.split("/").filter(Boolean);
  if (!segments.length) return true;
  const first = segments[0];
  if (["_next", "_not-found", "admin", "nda", "ai", "mcp", "intelligence", "graph", "sparql", "api", "dataset", "markdown"].includes(first)) return false;
  if (first === "careers") return false;
  const base = LOCALE_PREFIX.test(pagePath) ? pagePath.replace(LOCALE_PREFIX, "") : pagePath;
  if (pagePath.startsWith("en/")) return false;
  if (["cookies", "legal", "link", "accessibility", "newsletter", "ai-transparency", "privacy", "terms"].includes(base)) return false;
  if (/^(?:de|fr|es|it)\/(?:cookies|legal|link|accessibility|newsletter|privacy|terms|careers)/.test(pagePath)) return false;
  return (
    base === "" ||
    base === "about" ||
    base === "work" ||
    base.startsWith("work/") ||
    base === "thoughts" ||
    base.startsWith("thoughts/") ||
    base === "notes" ||
    base.startsWith("notes/") ||
    base === "feedback" ||
    base.startsWith("feedback/") ||
    base.startsWith("p/")
  );
}

const homeHtml = readFileSync(join(OUT, "index.html"), "utf8");
const baseUrl = (homeHtml.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || "https://mattiaciuni.com/").replace(/\/$/, "");

const pagePaths = listIndexPages(OUT)
  .map((p) => p.replace(/\\/g, "/"))
  .filter(isPublicContentPath);

const docs = [];
for (const pagePath of pagePaths) {
  const htmlFile = join(OUT, ...pagePath.split("/"), "index.html");
  const html = readFileSync(htmlFile, "utf8");
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) continue;

  const canonical = metaOf(html, /<link rel="canonical" href="([^"]+)"/);
  if (!canonical.startsWith(baseUrl)) continue;

  const rawTitle = metaOf(html, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/) ||
    metaOf(html, /<title>([\s\S]*?)<\/title>/).replace(/\s*\|\s*Mattia Ciuni\s*$/, "");
  const description = metaOf(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/) ||
    metaOf(html, /<meta[^>]+property="og:description"[^>]+content="([^"]*)"/);
  const published = metaOf(html, /<meta[^>]+property="article:published_time"[^>]+content="([^"]*)"/).slice(0, 10);
  const modified = (metaOf(html, /<meta[^>]+property="article:modified_time"[^>]+content="([^"]*)"/).slice(0, 10)) || published;
  const tags = [...html.matchAll(/<meta[^>]+property="article:tag"[^>]+content="([^"]*)"/g)].map((m) => decodeEntities(m[1])).filter(Boolean);
  const content = extractContent(html);

  const declaredLanguage = (LOCALE_PREFIX.exec(pagePath) || [])[1] || "en";
  const language = confirmLanguage(declaredLanguage, `${rawTitle} ${description} ${content}`);
  if (declaredLanguage !== "en" && language === "en") continue; // untranslated duplicate

  const basePath = pagePath.replace(LOCALE_PREFIX, "");
  const { type, label } = typeOfPath(basePath);
  const id = pagePath || "home";
  const canonicalUrl = baseUrl + "/" + (pagePath ? pagePath + "/" : "");
  const contentHash = sha256(`${canonicalUrl}\n${rawTitle}\n${content}`);
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  docs.push({
    id,
    canonical_url: canonicalUrl,
    title: rawTitle,
    description,
    author: "Mattia Ciuni",
    language,
    content_type: type,
    content_type_label: label,
    published: published || null,
    modified: modified || published || null,
    content_version: "sha256:" + contentHash.slice(0, 16),
    content_hash: "sha256:" + contentHash,
    word_count: wordCount,
    tags,
    source_attribution: `Mattia Ciuni, "${rawTitle}", mattiaciuni.com`,
    publication_status: "published",
    access_classification: "public",
    license: {
      retrieval: "public read-only retrieval with attribution",
      redistribution: "not granted",
      training: "permitted per site Content-Signal: ai-train=yes",
    },
    content,
  });
}

docs.sort((a, b) => (a.canonical_url < b.canonical_url ? -1 : a.canonical_url > b.canonical_url ? 1 : 0));

const docById = new Map(docs.map((d) => [d.id, d]));

// --- entities and deterministic relationships -------------------------------
const registry = JSON.parse(readFileSync(join(ROOT, "content/knowledge/entities.json"), "utf8"));
const extraRelations = JSON.parse(readFileSync(join(ROOT, "content/knowledge/relationships.json"), "utf8"));
const tombstones = JSON.parse(readFileSync(join(ROOT, "content/knowledge/tombstones.json"), "utf8"));

const ENTITY_URI = (id) => `https://mattiaciuni.com/knowledge/entity/${id}`;
const DOC_URI = (id) => `https://mattiaciuni.com/knowledge/doc/${encodeURIComponent(id)}`;

const entities = registry.map((entity) => ({
  ...entity,
  uri: ENTITY_URI(entity.id),
}));

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

for (const doc of docs) {
  const haystack = `${doc.title}\n${doc.description}\n${doc.content}`;
  const matched = [];
  for (const entity of entities) {
    if (entity.id === "mattia-ciuni") {
      matched.push({ id: entity.id, mentions: 1 });
      continue;
    }
    let mentions = 0;
    for (const alias of entity.aliases || [entity.name]) {
      if (alias.length < 3) continue;
      const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(alias)}(?![A-Za-z0-9])`, "gi");
      mentions += (haystack.match(re) || []).length;
    }
    if (mentions > 0) matched.push({ id: entity.id, mentions });
  }
  matched.sort((a, b) => b.mentions - a.mentions || a.id.localeCompare(b.id));
  doc.entities = matched.slice(0, 16).map((m) => m.id);
  doc._entityMentions = matched;
}

const relationships = [];
for (const doc of docs) {
  relationships.push({
    subject: DOC_URI(doc.id),
    predicate: "authored_by",
    object: ENTITY_URI("mattia-ciuni"),
    subject_type: "document",
    subject_id: doc.id,
    object_type: "entity",
    object_id: "mattia-ciuni",
    evidence: {
      rule: "all published documents on this site are authored by Mattia Ciuni",
      source_document: doc.id,
    },
  });
  for (const mention of doc._entityMentions || []) {
    if (mention.id === "mattia-ciuni") continue;
    relationships.push({
      subject: DOC_URI(doc.id),
      predicate: "discusses",
      object: ENTITY_URI(mention.id),
      subject_type: "document",
      subject_id: doc.id,
      object_type: "entity",
      object_id: mention.id,
      evidence: {
        rule: "deterministic alias mention count in public document",
        mentions: mention.mentions,
        source_document: doc.id,
      },
    });
  }
}

for (const extra of extraRelations) {
  relationships.push({
    subject: ENTITY_URI(extra.subject),
    predicate: extra.predicate,
    object: ENTITY_URI(extra.object),
    subject_type: "entity",
    subject_id: extra.subject,
    object_type: "entity",
    object_id: extra.object,
    evidence: extra.derivedFrom || { rule: "curated relationship registry" },
  });
}

const internalReference = /\]\((\/(?:thoughts|notes|feedback)\/[^)#?]+)[^)]*\)/g;
for (const doc of docs) {
  const refs = new Set();
  for (const match of doc.content.matchAll(internalReference)) {
    const refPath = match[1].replace(/^\/|\/$/g, "");
    if (docById.has(refPath) && refPath !== doc.id) refs.add(refPath);
  }
  doc.references = [...refs].sort();
  for (const ref of doc.references) {
    relationships.push({
      subject: DOC_URI(doc.id),
      predicate: "references",
      object: DOC_URI(ref),
      subject_type: "document",
      subject_id: doc.id,
      object_type: "document",
      object_id: ref,
      evidence: {
        rule: "explicit internal markdown link in published content",
        source_document: doc.id,
      },
    });
  }
}

for (const doc of docs) {
  const scores = new Map();
  for (const other of docs) {
    if (other.id === doc.id) continue;
    if (other.language !== doc.language) continue;
    const sharedEntities = (doc.entities || []).filter((e) => e !== "mattia-ciuni" && (other.entities || []).includes(e));
    const sharedTags = (doc.tags || []).filter((t) => (other.tags || []).includes(t));
    if (doc.references.includes(other.id)) scores.set(other.id, (scores.get(other.id) || 0) + 5);
    if (sharedEntities.length) scores.set(other.id, (scores.get(other.id) || 0) + sharedEntities.length * 2);
    if (sharedTags.length) scores.set(other.id, (scores.get(other.id) || 0) + sharedTags.length);
  }
  doc.related = [...scores.entries()]
    .filter(([, score]) => score >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([id, score]) => ({ id, score, title: docById.get(id)?.title || id, canonical_url: docById.get(id)?.canonical_url }));
  for (const rel of doc.related) {
    if (rel.score >= 4 && doc.id < rel.id) {
      relationships.push({
        subject: DOC_URI(doc.id),
        predicate: "related_to",
        object: DOC_URI(rel.id),
        subject_type: "document",
        subject_id: doc.id,
        object_type: "document",
        object_id: rel.id,
        evidence: {
          rule: "deterministic related-content score (shared entities, tags and explicit links)",
          score: rel.score,
          source_document: doc.id,
        },
      });
    }
  }
}

for (const doc of docs) delete doc._entityMentions;

// --- RDF triples ------------------------------------------------------------
const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const RDFS_LABEL = "http://www.w3.org/2000/01/rdf-schema#label";
const SCHEMA = "https://schema.org/";
const MATTI = "https://mattiaciuni.com/vocab#";
const XSD = "http://www.w3.org/2001/XMLSchema#";

const triples = [];
const addTriple = (s, p, o, opts = {}) => {
  triples.push({
    subject: s,
    predicate: p,
    object: o,
    ...(opts.objectType ? { objectType: opts.objectType } : {}),
    ...(opts.datatype ? { datatype: opts.datatype } : {}),
    ...(opts.language ? { language: opts.language } : {}),
  });
};

const TYPE_IRI = {
  Person: "https://schema.org/Person",
  Organization: "https://schema.org/Organization",
  Project: "https://schema.org/CreativeWork",
  Concept: "https://schema.org/DefinedTerm",
  Technology: "https://schema.org/DefinedTerm",
};

for (const entity of entities) {
  addTriple(entity.uri, RDF_TYPE, TYPE_IRI[entity.type] || "https://schema.org/Thing", { objectType: "iri" });
  addTriple(entity.uri, RDFS_LABEL, entity.name, { language: "en" });
  if (entity.description) addTriple(entity.uri, SCHEMA + "description", entity.description, { language: "en" });
  if (entity.url) addTriple(entity.uri, SCHEMA + "url", entity.url, { objectType: "iri" });
  for (const same of entity.sameAs || []) addTriple(entity.uri, SCHEMA + "sameAs", same, { objectType: "iri" });
  if (entity.image) addTriple(entity.uri, SCHEMA + "image", entity.image, { objectType: "iri" });
}

for (const doc of docs) {
  const uri = DOC_URI(doc.id);
  const dType = doc.content_type === "article" || doc.content_type === "note" || doc.content_type === "feedback" ? "https://schema.org/Article" : "https://schema.org/WebPage";
  addTriple(uri, RDF_TYPE, dType, { objectType: "iri" });
  addTriple(uri, SCHEMA + "name", doc.title, { language: doc.language });
  addTriple(uri, SCHEMA + "url", doc.canonical_url, { objectType: "iri" });
  addTriple(uri, SCHEMA + "description", doc.description, { language: doc.language });
  addTriple(uri, SCHEMA + "author", ENTITY_URI("mattia-ciuni"), { objectType: "iri" });
  if (doc.published) addTriple(uri, SCHEMA + "datePublished", doc.published, { datatype: XSD + "date" });
  if (doc.modified) addTriple(uri, SCHEMA + "dateModified", doc.modified, { datatype: XSD + "date" });
  addTriple(uri, MATTI + "contentType", doc.content_type);
  addTriple(uri, MATTI + "contentHash", doc.content_hash);
  addTriple(uri, MATTI + "language", doc.language);
  for (const entityId of doc.entities || []) {
    if (entityId === "mattia-ciuni") continue;
    addTriple(uri, MATTI + "discusses", ENTITY_URI(entityId), { objectType: "iri" });
  }
  for (const ref of doc.references || []) {
    addTriple(uri, MATTI + "references", DOC_URI(ref), { objectType: "iri" });
  }
  for (const rel of doc.related || []) {
    if (rel.score >= 4) addTriple(uri, MATTI + "relatedTo", DOC_URI(rel.id), { objectType: "iri" });
  }
}

for (const rel of extraRelations) {
  addTriple(ENTITY_URI(rel.subject), MATTI + rel.predicate, ENTITY_URI(rel.object), { objectType: "iri" });
}
addTriple(ENTITY_URI("mattia-ciuni"), MATTI + "founded", ENTITY_URI("anyone"), { objectType: "iri" });

const PREFIXES = {
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  rdfs: "http://www.w3.org/2000/01/rdf-schema#",
  schema: SCHEMA,
  matti: MATTI,
  xsd: XSD,
};


function ntriplesLine(t) {
  const esc = String(t.object).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
  let obj = t.objectType === "iri" ? `<${t.object}>` : `"${esc}"`;
  if (t.language) obj += `@${t.language}`;
  else if (t.datatype) obj += `^^<${t.datatype}>`;
  return `<${t.subject}> <${t.predicate}> ${obj} .`;
}

function compressIri(iri) {
  for (const [prefix, base] of Object.entries(PREFIXES)) {
    if (iri.startsWith(base)) return `${prefix}:${iri.slice(base.length)}`;
  }
  return `<${iri}>`;
}

function turtleTermC(t) {
  if (t.objectType === "iri") return compressIri(t.object);
  const escaped = String(t.object).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
  if (t.language) return `"${escaped}"@${t.language}`;
  if (t.datatype) return `"${escaped}"^^${compressIri(t.datatype)}`;
  return `"${escaped}"`;
}

const turtle =
  Object.entries(PREFIXES).map(([p, iri]) => `@prefix ${p}: <${iri}> .`).join("\n") +
  "\n\n" +
  triples.map((t) => `${compressIri(t.subject)} ${compressIri(t.predicate)} ${turtleTermC(t)} .`).join("\n") +
  "\n";
const ntriples = triples.map(ntriplesLine).join("\n") + "\n";

// --- identity JSON-LD -------------------------------------------------------
const identity = {
  "@context": {
    "@vocab": "https://schema.org/",
    matti: MATTI,
    sameAs: { "@id": "https://schema.org/sameAs", "@type": "@id" },
  },
  "@id": "https://mattiaciuni.com/#mattia-ciuni",
  "@type": "Person",
  identifier: IDENTITY_REGISTRY.personId,
  name: "Mattia Ciuni",
  url: baseUrl + "/",
  image: {
    "@type": "ImageObject",
    "@id": PROFILE_IMAGE.url + "#image",
    url: PROFILE_IMAGE.url,
    contentUrl: PROFILE_IMAGE.url,
    encodingFormat: PROFILE_IMAGE.mimeType,
    width: PROFILE_IMAGE.width,
    height: PROFILE_IMAGE.height,
    caption: PROFILE_IMAGE.caption,
    sha256: PROFILE_IMAGE.sha256,
    creator: { "@id": IDENTITY_REGISTRY.personId },
    creditText: IDENTITY_REGISTRY.identityOwner,
    copyrightNotice: `© ${IDENTITY_REGISTRY.identityOwner}`,
    license: `${baseUrl}/terms/`,
    acquireLicensePage: `${baseUrl}/terms/#contact`,
  },
  jobTitle: "Founder & CEO of Anyone",
  description: "Founder & CEO of Anyone, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.",
  worksFor: {
    "@type": "Organization",
    "@id": "https://mattiaciuni.com/#anyone",
    name: "Anyone",
    url: "https://anyoneis.com",
    description: "An Intelligence Network in development, exploring the Human Intelligence Economy.",
  },
  email: "anyone@mattiaciuni.com",
  sameAs: [
    "https://www.linkedin.com/in/mattiaciuni",
    "https://github.com/mattiaciuni",
    "https://x.com/mattia0dev",
    "https://www.instagram.com/mattia0dev",
    "https://www.crunchbase.com/person/mattia-ciuni",
    "https://www.youtube.com/@mattiaciuni",
    "https://open.spotify.com/show/7n9YvyiUCS1xX4tp6518JQ",
  ],
  mainEntityOfPage: {
    "@type": "ProfilePage",
    "@id": baseUrl + "/about/",
    url: baseUrl + "/about/",
  },
  knowsAbout: [
    "Human Intelligence Economy",
    "Intelligence Network",
    "AI agent authorization",
    "Agentic commerce",
    "Deterministic authorization",
    "Personal context layers",
  ],
};

// --- precomputed search index for edge execution ---------------------------
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "if", "then", "else", "of", "to", "in", "on", "at", "for", "with", "by", "from", "as", "is", "are", "was", "were", "be", "been", "being", "it", "its", "this", "that", "these", "those", "about", "into", "over", "after", "before", "between", "under", "above", "what", "which", "who", "whom", "whose", "where", "when", "why", "how", "does", "do", "did", "can", "could", "should", "would", "will", "shall", "may", "might", "have", "has", "had", "i", "you", "he", "she", "we", "they", "me", "my", "your", "his", "her", "our", "their",
  "che", "della", "delle", "degli", "dello", "dei", "del", "sono", "per", "con", "non", "gli", "una", "uno", "un", "il", "lo", "la", "le", "i", "e", "di", "da", "in", "su", "tra", "fra", "come", "cosa", "chi", "quale", "quali", "quando", "dove", "perché", "anche", "più", "ma", "se", "nel", "nella", "sul", "sulla", "al", "alla", "ai", "alle", "è", "essere", "avere", "ha", "hanno", "si", "suo", "sua",
]);
function normText(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();
}
function tokenizeText(value) {
  const norm = normText(value);
  if (!norm) return [];
  return norm.split(/\s+/).map((t) => t.replace(/^'+|'+$/g, "")).filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}
const searchDocs = {};
const searchDf = {};
let searchTotalLength = 0;
for (const doc of docs) {
  const terms = {};
  const addField = (text, weight) => {
    for (const token of tokenizeText(text)) terms[token] = (terms[token] || 0) + weight;
  };
  addField(doc.title, 5);
  addField(doc.description, 3);
  addField((doc.tags || []).join(" "), 3);
  addField((doc.entities || []).join(" ").replace(/-/g, " "), 2);
  const headings = [...doc.content.matchAll(/^#{1,4}\s+(.+)$/gm)].map((m) => m[1].trim());
  addField(headings.join(" "), 2);
  addField(doc.content, 1);
  const length = Object.values(terms).reduce((a, b) => a + b, 0);
  for (const term of Object.keys(terms)) searchDf[term] = (searchDf[term] || 0) + 1;
  searchTotalLength += length;
  searchDocs[doc.id] = { terms, length, normalized: normText(`${doc.title} ${doc.description} ${doc.tags.join(" ")}`) };
}
const searchIndexData = {
  docs: searchDocs,
  df: searchDf,
  avgdl: docs.length ? searchTotalLength / docs.length : 1,
  vocab: Object.keys(searchDf),
};

// --- snapshot ---------------------------------------------------------------
const contentRoot = sha256(JSON.stringify(docs.map((d) => [d.id, d.content_hash, d.modified || d.published])));
const snapshotVersion = "k-" + contentRoot.slice(0, 12);

const publicDoc = (d) => {
  const meta = { ...d };
  delete meta.content;
  return meta;
};

const manifest = {
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  base_url: baseUrl,
  content_hash: "sha256:" + contentRoot,
  counts: {
    documents: docs.length,
    entities: entities.length,
    relationships: relationships.length,
    triples: triples.length,
    languages: [...new Set(docs.map((d) => d.language))].sort(),
  },
  documents: docs.map(publicDoc),
  entities: entities.map((e) => ({ id: e.id, type: e.type, name: e.name, aliases: e.aliases, url: e.url || null, sameAs: e.sameAs || [], description: e.description })),
  removed: tombstones,
  capabilities: {
    retrieval: "public read-only",
    authentication: "none",
    tools: [
      "search", "fetch", "get_profile", "get_perspective", "explore", "get_timeline",
      "get_research", "get_company", "get_updates", "get_context", "verify_claim", "get_contact",
    ],
    also_contains: ["knowledge_graph"],
  },
};

const snapshot = {
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  base_url: baseUrl,
  identity,
  profile_image: PROFILE_IMAGE_RECORD,
  manifest,
  documents: docs,
  entities: entities.map((e) => ({ ...e })),
  relationships,
  triples,
};

const snapshotJson = JSON.stringify(snapshot);
writeBoth("knowledge/snapshot.json", snapshotJson);
const edgeSnapshot = {
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  base_url: baseUrl,
  identity,
  profile_image: PROFILE_IMAGE_RECORD,
  manifest: {
    schema_version: SCHEMA_VERSION,
    snapshot_version: snapshotVersion,
    generated_at: GENERATED_AT,
    base_url: baseUrl,
    counts: manifest.counts,
    removed: tombstones,
    capabilities: manifest.capabilities,
  },
  documents: docs,
  entities: entities.map((e) => ({ ...e })),
  relationships: [],
  triples: [],
  search: searchIndexData,
};
writeBoth("knowledge/edge.json", JSON.stringify(edgeSnapshot));
writeBoth("knowledge/graph.json", JSON.stringify({
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  base_url: baseUrl,
  entities: entities.map((e) => ({ ...e })),
  relationships,
  triples,
}, null, 2) + "\n");
writeBoth("knowledge/manifest.json", JSON.stringify(manifest, null, 2) + "\n");

writeBoth("graph.jsonld", JSON.stringify({
  "@context": { "@vocab": "https://schema.org/", matti: MATTI },
  "@graph": triples.map((t) => ({
    "@id": t.subject,
    [t.predicate.startsWith(SCHEMA) ? t.predicate.slice(SCHEMA.length) : t.predicate.startsWith(MATTI) ? "matti:" + t.predicate.slice(MATTI.length) : t.predicate]: t.objectType === "iri"
      ? { "@id": t.object }
      : { "@value": t.object, ...(t.language ? { "@language": t.language } : {}) },
  })),
}, null, 2) + "\n");
writeBoth("graph.ttl", turtle);
writeBoth("graph.nt", ntriples);
writeBoth("identity.jsonld", JSON.stringify(identity, null, 2) + "\n");

// --- markdown corpus --------------------------------------------------------
const markdownIndex = [];
for (const doc of docs) {
  const basePath = doc.id.replace(/^[a-z]{2}\//, "");
  let mdPath;
  if (/^thoughts\/[^/]+$/.test(basePath)) mdPath = `markdown/articles/${basePath.split("/").pop()}.md`;
  else if (/^notes\/[^/]+$/.test(basePath)) mdPath = `markdown/notes/${basePath.split("/").pop()}.md`;
  else if (/^feedback\/[^/]+$/.test(basePath)) mdPath = `markdown/feedback/${basePath.split("/").pop()}.md`;
  else mdPath = `markdown/pages/${basePath === "" ? "home" : basePath.replace(/\//g, "-")}.md`;
  const localePrefix = /^([a-z]{2})\//.exec(doc.id)?.[1];
  if (localePrefix) mdPath = mdPath.replace("markdown/", `markdown/${localePrefix}/`);
  const frontMatter = [
    "---",
    `title: "${doc.title.replace(/"/g, '\\"')}"`,
    `canonical_url: ${doc.canonical_url}`,
    `author: ${doc.author}`,
    `language: ${doc.language}`,
    `content_type: ${doc.content_type}`,
    `published: ${doc.published || ""}`,
    `modified: ${doc.modified || ""}`,
    `content_version: ${doc.content_version}`,
    `content_hash: ${doc.content_hash}`,
    "license: retrieval allowed with attribution; redistribution not granted; training permitted per site Content-Signal",
    "---",
    "",
    `# ${doc.title}`,
    "",
  ].join("\n");
  writeOut(mdPath, frontMatter + doc.content + "\n");
  markdownIndex.push({
    id: doc.id,
    title: doc.title,
    language: doc.language,
    content_type: doc.content_type,
    markdown_url: `${baseUrl}/${mdPath}`,
    canonical_url: doc.canonical_url,
    content_hash: doc.content_hash,
  });
}
writeBoth("markdown/manifest.json", JSON.stringify({
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  documents: markdownIndex,
}, null, 2) + "\n");
writeBoth("markdown/index.md", [
  "# Mattia Ciuni — Markdown corpus",
  "",
  `Snapshot: ${snapshotVersion}`,
  "",
  ...docs.filter((d) => d.language === "en").map((d) => `- [${d.title}](${d.id.includes("thoughts/") ? `/markdown/articles/${d.id.split("/").pop()}.md` : d.id.includes("notes/") ? `/markdown/notes/${d.id.split("/").pop()}.md` : `/markdown/pages/${d.id.replace(/\//g, "-")}.md`})`),
  "",
].join("\n"));

// --- dataset ----------------------------------------------------------------
const datasetFiles = [];
function datasetFile(rel, body) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
  writeOut(rel, buf);
  datasetFiles.push({
    path: rel,
    bytes: buf.length,
    sha256: sha256(buf),
  });
  return buf;
}
datasetFile("dataset/documents.jsonl", docs.map((d) => JSON.stringify(d)).join("\n") + "\n");
datasetFile("dataset/documents.json", JSON.stringify(docs, null, 2) + "\n");
datasetFile("dataset/entities.jsonl", entities.map((e) => JSON.stringify(e)).join("\n") + "\n");
datasetFile("dataset/relationships.jsonl", relationships.map((r) => JSON.stringify(r)).join("\n") + "\n");
const csvEscape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
datasetFile(
  "dataset/metadata.csv",
  "id,title,content_type,language,published,modified,canonical_url,word_count,content_hash\n" +
    docs.map((d) => [d.id, d.title, d.content_type, d.language, d.published || "", d.modified || "", d.canonical_url, d.word_count, d.content_hash].map(csvEscape).join(",")).join("\n") +
    "\n",
);
datasetFile("dataset/graph.jsonld", readFileSync(join(OUT, "graph.jsonld")));
datasetFile("dataset/graph.ttl", turtle);
datasetFile("dataset/graph.nt", ntriples);
datasetFile("dataset/identity.jsonld", JSON.stringify(identity, null, 2) + "\n");
datasetFile(
  "dataset/dataset-card.md",
  [
    "# Mattia Ciuni — Public Knowledge Dataset",
    "",
    `Snapshot: \`${snapshotVersion}\``,
    `Generated: ${GENERATED_AT}`,
    "",
    "## Contents",
    "",
    `- ${docs.length} public documents (articles, notes, feedback and public pages) in ${[...new Set(docs.map((d) => d.language))].sort().join(", ")}.`,
    `- ${entities.length} entities and ${relationships.length} documented relationships with provenance.`,
    `- Canonical identity photograph: ${PROFILE_IMAGE.url} (SHA-256 ${PROFILE_IMAGE.sha256}).`,
    "- JSONL, JSON, CSV metadata, JSON-LD, Turtle and N-Triples exports.",
    "",
    "## Provenance",
    "",
    "Every document derives from the published public site. Every relationship carries a deterministic derivation rule or a curated source reference.",
    "",
    "## Licensing",
    "",
    "- Public retrieval: allowed with attribution to Mattia Ciuni and the canonical URL.",
    "- Redistribution: not granted by public availability.",
    "- AI model training: permitted as declared by the site Content-Signal (`ai-train=yes` in robots.txt). Redistribution of the standalone dataset is not granted.",
    "",
    "## Known limitations",
    "",
    "- Translating content is not performed; localized documents are included only when the published page is actually translated.",
    "- Deleted or unpublished documents are excluded at generation time; tombstones record removals for synchronizers.",
    "",
  ].join("\n"),
);
datasetFile(
  "dataset/manifest.json",
  JSON.stringify({
    schema_version: SCHEMA_VERSION,
    dataset_version: snapshotVersion,
    snapshot_version: snapshotVersion,
    generated_at: GENERATED_AT,
    base_url: baseUrl,
    record_counts: {
      documents: docs.length,
      entities: entities.length,
      relationships: relationships.length,
      triples: triples.length,
      markdown_documents: markdownIndex.length,
    },
    languages: [...new Set(docs.map((d) => d.language))].sort(),
    files: datasetFiles,
    license: {
      retrieval: "public read-only retrieval with attribution",
      redistribution: "not granted",
      training: "permitted per site Content-Signal: ai-train=yes",
    },
    provenance: "Generated from the public mattiaciuni.com export; see each document's canonical_url and content_hash.",
    limitations: [
      "Public availability does not grant standalone redistribution rights. Training permissions follow the site Content-Signal.",
      "Previously downloaded third-party copies cannot be revoked.",
      "No external paid services, embeddings or LLM inference are used.",
    ],
    changelog: [
      { version: snapshotVersion, generated_at: GENERATED_AT, changes: "Full snapshot generated from the current public export." },
    ],
  }, null, 2) + "\n",
);

// --- updates feed (cursor-friendly) ----------------------------------------
const updates = {
  schema_version: SCHEMA_VERSION,
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  cursor: "v1:0",
  items: docs
    .slice()
    .sort((a, b) => (b.modified || b.published || "").localeCompare(a.modified || a.published || "") || a.id.localeCompare(b.id))
    .map((d) => ({
      id: d.id,
      title: d.title,
      canonical_url: d.canonical_url,
      content_type: d.content_type,
      language: d.language,
      published: d.published,
      modified: d.modified,
      content_version: d.content_version,
      content_hash: d.content_hash,
      event: d.published && d.published === d.modified ? "published" : "modified",
    })),
  removed: tombstones,
};
writeBoth("knowledge/updates.json", JSON.stringify(updates, null, 2) + "\n");

// --- A2A agent card and discovery manifest ---------------------------------
const agentCard = {
  name: "Mattia Ciuni — Public Knowledge Agent",
  description: "An open, evidence-based interface to Mattia Ciuni's published knowledge, research, perspectives and professional work. It is not Mattia Ciuni personally and does not generate undocumented opinions.",
  url: baseUrl + "/a2a",
  provider: { organization: "Mattia Ciuni", url: baseUrl + "/" },
  version: snapshotVersion,
  protocolVersion: "0.3.0",
  documentationUrl: baseUrl + "/intelligence/",
  capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
  defaultInputModes: ["text/plain"],
  defaultOutputModes: ["application/json", "text/markdown"],
  skills: [
    { id: "public-knowledge-discovery", name: "Public knowledge discovery", description: "Search published articles, notes and pages.", tags: ["search", "knowledge"], examples: ["Search for essays about AI agent authorization"] },
    { id: "research-retrieval", name: "Research retrieval", description: "Retrieve published research and technical essays.", tags: ["research"], examples: ["What research did Mattia publish about AI agents?"] },
    { id: "perspective-retrieval", name: "Documented perspective retrieval", description: "Retrieve documented statements on a topic with dates and sources.", tags: ["perspectives"], examples: ["What has Mattia written about deterministic authorization?"] },
    { id: "professional-identity", name: "Professional identity", description: "Retrieve verified professional biography and public profile information.", tags: ["profile"], examples: ["Who is Mattia Ciuni?"] },
    { id: "knowledge-graph", name: "Knowledge graph exploration", description: "Explore bounded relationships between people, companies, concepts and documents.", tags: ["graph"], examples: ["Explore the concepts connected to Anyone"] },
    { id: "public-updates", name: "Publication updates", description: "Discover newly published or modified public knowledge.", tags: ["updates"], examples: ["What was published recently?"] },
  ],
};
writeBoth(".well-known/agent-card.json", JSON.stringify(agentCard, null, 2) + "\n");

const serverManifest = {
  schema_version: "mcp-server-manifest/1",
  name: "mattiaciuni.com",
  title: "Mattia Ciuni — Public Knowledge MCP Server",
  description: "Read-only, anonymous access to Mattia Ciuni's published knowledge, with citations and a deterministic knowledge graph.",
  endpoint: baseUrl + "/mcp",
  protocol: "mcp",
  transports: ["streamable-http"],
  authentication: "none",
  read_only: true,
  protocol_versions: ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"],
  snapshot_version: snapshotVersion,
  generated_at: GENERATED_AT,
  documentation: baseUrl + "/mcp/",
  related: {
    rest: baseUrl + "/api/v1",
    openapi: baseUrl + "/openapi.json",
    a2a: baseUrl + "/a2a",
    agent_card: baseUrl + "/.well-known/agent-card.json",
    markdown: baseUrl + "/markdown/",
    graph: baseUrl + "/graph.jsonld",
    sparql: baseUrl + "/sparql",
    dataset: baseUrl + "/dataset/manifest.json",
    webfinger: baseUrl + "/.well-known/webfinger?resource=acct:mattia@mattiaciuni.com",
    identity: baseUrl + "/identity.jsonld",
  },
};
writeBoth(".well-known/mcp.json", JSON.stringify(serverManifest, null, 2) + "\n");
writeBoth(".well-known/webfinger-stub.json", JSON.stringify({
  subject: "acct:mattia@mattiaciuni.com",
  aliases: [baseUrl + "/", baseUrl + "/about/"],
  links: [
    { rel: "http://webfinger.net/rel/profile-page", type: "text/html", href: baseUrl + "/about/" },
    { rel: "http://webfinger.net/rel/avatar", type: "image/jpeg", href: PROFILE_IMAGE.url },
    { rel: "describedby", type: "application/ld+json", href: baseUrl + "/identity.jsonld" },
    { rel: "https://mattiaciuni.com/rel/mcp", type: "application/json", href: baseUrl + "/mcp" },
    { rel: "https://mattiaciuni.com/rel/agent-card", type: "application/json", href: baseUrl + "/.well-known/agent-card.json" },
    { rel: "https://mattiaciuni.com/rel/openapi", type: "application/json", href: baseUrl + "/openapi.json" },
    { rel: "https://mattiaciuni.com/rel/dataset", type: "application/json", href: baseUrl + "/dataset/manifest.json" },
  ],
}, null, 2) + "\n");

console.log(
  `knowledge: ${docs.length} documents, ${entities.length} entities, ${relationships.length} relationships, ${triples.length} triples, snapshot ${snapshotVersion}`,
);
