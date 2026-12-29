/**
 * AI View generator (postbuild).
 *
 * Reads the same authoritative registries as Human View (lib/posts.ts,
 * lib/notes.ts, lib/feedback.ts, lib/identity.ts, lib/site.ts) and writes
 * standalone, pure semantic HTML documents under out/ai/ plus:
 *   out/llms-full.txt   full public content as compact markdown
 *   out/ai/index.json   machine index of every representation
 *   out/ai/metrics.json measured token/size comparison per page
 *
 * AI View pages have no CSS, no inline styles, no JavaScript, no images or
 * icons, and no framework runtime. Canonical URLs point to the Human View page
 * so search engines treat the pair as one document; AI pages link back to the
 * Human page and to the markdown card.
 *
 * Token figures are an estimate from a documented rule of thumb
 * (OpenAI: ~4 characters per token for English). They distinguish raw HTML
 * tokens (bytes/4 over the full response) from extracted content tokens
 * (visible text/4). They are not a provider tokenizer and providers differ.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { feedback } from "../lib/feedback";
import { identity } from "../lib/identity";
import { site } from "../lib/site";
import { BRAND } from "../lib/brand";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const AI = join(OUT, "ai");
const BASE = site.url.replace(/\/$/, "");
const CHARS_PER_TOKEN = 4;
const GENERATED = new Date().toISOString();


if (!existsSync(OUT)) {
  console.log("ai-view: out/ missing (build not run) - skipped");
  process.exit(0);
}
rmSync(AI, { recursive: true, force: true });
mkdirSync(AI, { recursive: true });

type Block = { type: string; text?: string; items?: string[]; code?: string; title?: string };

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeHref(href: string): string | null {
  const url = href.trim();
  if (/^(https?:\/\/|\/|#|mailto:)/i.test(url)) return url;
  return null;
}

/** Minimal markdown inline -> HTML: links, bold, italic, code. */
function inline(text: string): string {
  let out = esc(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const safe = safeHref(href.replace(/&amp;/g, "&"));
    return safe ? `<a href="${esc(safe)}">${label}</a>` : label;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[\s(])\*([^*]+)\*/g, "$1<em>$2</em>");
  return out;
}

// AI View pages have no CSS, so a wide <pre> line makes a phone expand the
// layout viewport. Short code stays in <pre>; longer blocks use inline <code>
// inside a paragraph, which wraps naturally and keeps its line breaks.
function codeBlockHtml(code: string): string {
  const lines = code.split("\n");
  if (lines.every((line) => line.length <= 42)) return `<pre><code>${esc(code)}</code></pre>`;
  const keepSpaces = (line: string) =>
    esc(line).replace(/ {2,}/g, (run: string) => "&nbsp;".repeat(run.length));
  return `<p><code>${lines.map(keepSpaces).join("<br>")}</code></p>`;
}

function blocksToHtml(blocks: Block[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.type === "h2") parts.push(`<h2>${inline(b.text ?? "")}</h2>`);
    else if (b.type === "p") parts.push(`<p>${inline(b.text ?? "")}</p>`);
    else if (b.type === "quote") parts.push(`<blockquote><p>${inline(b.text ?? "")}</p></blockquote>`);
    else if (b.type === "list") parts.push(`<ul>${(b.items ?? []).map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`);
    else if (b.type === "code") parts.push(codeBlockHtml(b.code ?? ""));
    // audio blocks are not part of the public AI representation
  }
  return parts.join("\n");
}

function blocksToMarkdown(blocks: Block[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.type === "h2") parts.push(`## ${b.text ?? ""}`);
    else if (b.type === "p") parts.push(b.text ?? "");
    else if (b.type === "quote") parts.push(`> ${b.text ?? ""}`);
    else if (b.type === "list") parts.push((b.items ?? []).map((i) => `- ${i}`).join("\n"));
    else if (b.type === "code") parts.push("```\n" + (b.code ?? "") + "\n```");
  }
  return parts.join("\n\n");
}

type PageSpec = {
  aiPath: string;
  humanPath: string;
  title: string;
  description: string;
  markdownPath?: string;
  body: string;
  indexEntry?: Record<string, unknown>;
};

const pages: PageSpec[] = [];

function aiShell(spec: { title: string; description: string; canonical: string; aiPath: string; markdownPath?: string; body: string }): string {
  const canonical = `${BASE}${spec.canonical}`;
  const aiUrl = `${BASE}${spec.aiPath}`;
  const markdown = spec.markdownPath ? `<link rel="alternate" type="text/markdown" href="${BASE}${spec.markdownPath}">` : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)} | AI View</title>
<meta name="description" content="${esc(spec.description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" type="text/html" href="${esc(aiUrl)}">
${markdown}
</head>
<body>
<header>
<nav aria-label="View switch">
<a href="${esc(spec.canonical)}">Human View</a> · <strong>AI View</strong> · <a href="/mcp/">MCP</a> · <a href="/ai/articles/">All articles</a> · <a href="/ai/index.json">index.json</a> · <a href="/llms.txt">llms.txt</a> · <a href="/llms-full.txt">llms-full.txt</a>
</nav>
</header>
<main>
${spec.body}
</main>
<footer>
<p>Founder: ${BRAND.founder}. Company: ${BRAND.name} (<a href="${BRAND.website}">${BRAND.domain}</a>). Personal site: <a href="${BASE}/">mattiaciuni.com</a>.</p>
<p>This is the AI-readable representation of <a href="${esc(canonical)}">${esc(canonical)}</a>. Published date and canonical URL are the same as the Human View page.</p>
</footer>
</body>
</html>
`;
}

function addPage(spec: PageSpec) {
  pages.push(spec);
  const dir = join(AI, spec.aiPath.replace(/^\/ai\/?/, "").replace(/\/$/, ""));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), aiShell({
    title: spec.title,
    description: spec.description,
    canonical: spec.humanPath,
    aiPath: spec.aiPath,
    markdownPath: spec.markdownPath,
    body: spec.body,
  }), "utf8");
}

addPage({
  aiPath: "/ai/",
  humanPath: "/",
  title: BRAND.founder,
  description: identity.descriptor,
  body: `<h1>${BRAND.founder}</h1>
<p>Founder of ${BRAND.name}, an Intelligence Network in development exploring the Human Intelligence Economy. Company website: <a href="${BRAND.website}">${BRAND.website}</a>.</p>
<p>${esc(identity.tagline)}</p>
<h2>AI View</h2>
<p>This is the dedicated machine-readable representation of mattiaciuni.com. It is pure semantic HTML with no CSS, JavaScript, analytics, images or icons. Every page links back to its Human View canonical URL.</p>
<ul>
<li><a href="/ai/about/">About</a></li>
<li><a href="/ai/articles/">All published articles (${posts.length})</a></li>
<li><a href="/ai/research/">Research and technical index</a></li>
<li><a href="/ai/notes/">Notes (${notes.length})</a></li>
<li><a href="/ai/feedback/">Feedback exchanges (${feedback.length})</a></li>
<li><a href="/ai/work/">Work</a></li>
<li><a href="/ai/index.json">index.json — structured index of every representation</a></li>
<li><a href="/llms.txt">llms.txt — short guide for language models</a></li>
<li><a href="/llms-full.txt">llms-full.txt — full public content as compact markdown</a></li>
<li><a href="/mcp/">MCP — public read-only Model Context Protocol server</a></li>
<li><a href="/api/">REST API</a> · <a href="/openapi.json">OpenAPI</a> · <a href="/dataset/">Dataset</a> · <a href="/graph/">Knowledge graph</a></li>
</ul>
<p>Human View: <a href="/">${BASE}/</a>. Markdown cards for every public page use the same path with a .md extension. Content negotiation: send <code>Accept: text/markdown</code> to a public page URL.</p>`,
  indexEntry: { type: "home", title: BRAND.founder, description: identity.descriptor, humanUrl: `${BASE}/`, aiUrl: `${BASE}/ai/` },
});

const aboutBio = identity.bio;
addPage({
  aiPath: "/ai/about/",
  humanPath: "/about/",
  title: "About Mattia Ciuni",
  description: identity.profileDescriptor,
  markdownPath: "/about.md",
  body: `<h1>About ${BRAND.founder}</h1>
<p>Founder: ${BRAND.founder}. Role: Founder of <a href="${BRAND.website}">${BRAND.name}</a>. Category: Intelligence Network. Vision: Human Intelligence Economy. Status: in development.</p>
<h2>Profile</h2>
<p>${esc(aboutBio).replace(/\n/g, "</p><p>")}</p>
<h2>Brand</h2>
<p>Company: <a href="${BRAND.website}">${BRAND.name}</a> — ${BRAND.website}. Founder: ${BRAND.founder}.</p>
<h2>Previous work</h2>
<p>Explore previous work in the public archive: <a href="/work/archive/">/work/archive/</a>.</p>`,
  indexEntry: { type: "page", title: "About Mattia Ciuni", description: identity.profileDescriptor, humanUrl: `${BASE}/about/`, aiUrl: `${BASE}/ai/about/`, markdownUrl: `${BASE}/about.md` },
});

addPage({
  aiPath: "/ai/articles/",
  humanPath: "/thoughts/",
  title: "Articles",
  description: "All published articles by Mattia Ciuni in the AI View.",
  markdownPath: "/thoughts.md",
  body: `<h1>Articles</h1>
<p>${posts.length} published articles, newest first. Each entry links to its AI View page and its Human View canonical URL.</p>
<ol>
${posts.map((p) => `<li><a href="/ai/articles/${p.slug}/">${esc(p.title)}</a> — <time datetime="${p.date}">${p.date}</time> — ${esc(p.description)}</li>`).join("\n")}
</ol>`,
  indexEntry: { type: "index", title: "Articles", description: "All published articles by Mattia Ciuni.", humanUrl: `${BASE}/thoughts/`, aiUrl: `${BASE}/ai/articles/`, markdownUrl: `${BASE}/thoughts.md` },
});

function relatedTo(slug: string, tags: string[]) {
  const tagSet = new Set(tags.map((t) => t.toLowerCase()));
  return posts
    .filter((p) => p.slug !== slug)
    .map((p) => ({ p, shared: p.tags.filter((t) => tagSet.has(t.toLowerCase())).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || (a.p.date < b.p.date ? 1 : -1))
    .slice(0, 3)
    .map((x) => x.p);
}

for (const post of posts) {
  const related = relatedTo(post.slug, post.tags);
  const description = post.description;
  const body = `<article>
<header>
<p><a href="/">Home</a> / <a href="/ai/articles/">Articles</a></p>
<h1>${esc(post.title)}</h1>
<p><time datetime="${post.date}">${post.date}</time> · By ${BRAND.founder} · ${post.category} · ${post.readingMinutes} min read</p>
<p>${esc(description)}</p>
<p>Tags: ${esc(post.tags.join(", "))}. Keywords: ${esc(post.keywords.join(", "))}.</p>
<p>Illustration: generative square-dot editorial illustration inspired by "${esc(post.title)}".</p>
</header>
${blocksToHtml(post.content as Block[])}
<footer>
<h2>Canonical and representations</h2>
<p>Human View: <a href="/thoughts/${post.slug}/">${BASE}/thoughts/${post.slug}/</a>. Markdown: <a href="/thoughts/${post.slug}.md">${BASE}/thoughts/${post.slug}.md</a>. AI View: <a href="/ai/articles/${post.slug}/">${BASE}/ai/articles/${post.slug}/</a>.</p>
${related.length ? `<h2>Related articles</h2>\n<ul>\n${related.map((r) => `<li><a href="/ai/articles/${r.slug}/">${esc(r.title)}</a> — <time datetime="${r.date}">${r.date}</time></li>`).join("\n")}\n</ul>` : ""}
</footer>
</article>`;
  addPage({
    aiPath: `/ai/articles/${post.slug}/`,
    humanPath: `/thoughts/${post.slug}/`,
    title: post.title,
    description,
    markdownPath: `/thoughts/${post.slug}.md`,
    body,
    indexEntry: { type: "article", title: post.title, description, date: post.date, tags: post.tags, author: BRAND.founder, humanUrl: `${BASE}/thoughts/${post.slug}/`, aiUrl: `${BASE}/ai/articles/${post.slug}/`, markdownUrl: `${BASE}/thoughts/${post.slug}.md` },
  });
}

const TECH_TAGS = /technical|research|architecture|retrieval|evaluation|privacy|governance|data integrity|engineering|authorization|localization|metrics|credential|evidence|ai assistants/i;
addPage({
  aiPath: "/ai/research/",
  humanPath: "/thoughts/",
  title: "Research",
  description: "Research and technical index of Mattia Ciuni's public work.",
  body: `<h1>Research</h1>
<p>Technical, evaluative and design-led articles from the public archive. Every entry links to its AI View page; the Human View canonical URL lives on mattiaciuni.com/thoughts/.</p>
<ul>
${posts.filter((p) => TECH_TAGS.test(`${p.tags.join(" ")} ${p.keywords.join(" ")}`)).map((p) => `<li><a href="/ai/articles/${p.slug}/">${esc(p.title)}</a> — <time datetime="${p.date}">${p.date}</time> — ${esc(p.description)}</li>`).join("\n")}
</ul>
<h2>All articles</h2>
<p><a href="/ai/articles/">Browse all ${posts.length} published articles</a>.</p>`,
  indexEntry: { type: "index", title: "Research", description: "Research and technical index of the public archive.", humanUrl: `${BASE}/thoughts/`, aiUrl: `${BASE}/ai/research/` },
});

addPage({
  aiPath: "/ai/notes/",
  humanPath: "/notes/",
  title: "Notes",
  description: "Shorter dated notes by Mattia Ciuni.",
  markdownPath: "/notes.md",
  body: `<h1>Notes</h1>
<ol>
${notes.map((n) => `<li><a href="/ai/notes/${n.slug}/">${esc(n.title)}</a> — <time datetime="${n.date}">${n.date}</time> — ${esc(n.description)}</li>`).join("\n")}
</ol>`,
  indexEntry: { type: "index", title: "Notes", description: "Shorter dated notes by Mattia Ciuni.", humanUrl: `${BASE}/notes/`, aiUrl: `${BASE}/ai/notes/`, markdownUrl: `${BASE}/notes.md` },
});

for (const note of notes) {
  addPage({
    aiPath: `/ai/notes/${note.slug}/`,
    humanPath: `/notes/${note.slug}/`,
    title: note.title,
    description: note.description,
    markdownPath: `/notes/${note.slug}.md`,
    body: `<article>
<h1>${esc(note.title)}</h1>
<p><time datetime="${note.date}">${note.date}</time> · By ${BRAND.founder}</p>
<p>${esc(note.description)}</p>
${blocksToHtml(note.content as Block[])}
<p>Human View: <a href="/notes/${note.slug}/">${BASE}/notes/${note.slug}/</a>. Markdown: <a href="/notes/${note.slug}.md">${BASE}/notes/${note.slug}.md</a>.</p>
</article>`,
    indexEntry: { type: "note", title: note.title, description: note.description, date: note.date, author: BRAND.founder, humanUrl: `${BASE}/notes/${note.slug}/`, aiUrl: `${BASE}/ai/notes/${note.slug}/`, markdownUrl: `${BASE}/notes/${note.slug}.md` },
  });
}

addPage({
  aiPath: "/ai/feedback/",
  humanPath: "/feedback/",
  title: "Feedback exchanges",
  description: "Public feedback exchanges reviewed by Mattia Ciuni.",
  markdownPath: "/feedback.md",
  body: `<h1>Feedback exchanges</h1>
<ol>
${feedback.map((f) => `<li><a href="/feedback/${f.slug}/">${esc(f.title)}</a> — <time datetime="${f.date}">${f.date}</time> — ${esc(f.description)}</li>`).join("\n")}
</ol>`,
  indexEntry: { type: "index", title: "Feedback exchanges", description: "Public feedback exchanges reviewed by Mattia Ciuni.", humanUrl: `${BASE}/feedback/`, aiUrl: `${BASE}/ai/feedback/`, markdownUrl: `${BASE}/feedback.md` },
});

addPage({
  aiPath: "/ai/work/",
  humanPath: "/work/",
  title: "Work",
  description: `Current work of ${BRAND.founder}: ${BRAND.name}.`,
  markdownPath: "/work.md",
  body: `<h1>Work</h1>
<p>Current company: <a href="${BRAND.website}">${BRAND.name}</a> — ${BRAND.website}. Founder: ${BRAND.founder}.</p>
<p>${BRAND.name} is an Intelligence Network in development exploring the Human Intelligence Economy. The public writing describes the direction and does not claim launched features, funding, revenue, users or launch milestones.</p>
<p>Anyone page: <a href="${BRAND.workPath}">${BRAND.workPath}</a>. Official website: <a href="${BRAND.website}">${BRAND.website}</a>.</p>
<p>Previous work is preserved in the public archive: <a href="${BRAND.archivePath}">${BRAND.archivePath}</a>.</p>`,
  indexEntry: { type: "page", title: "Work", description: `Current work of ${BRAND.founder}: ${BRAND.name}.`, humanUrl: `${BASE}/work/`, aiUrl: `${BASE}/ai/work/`, markdownPath: `${BASE}/work.md` },
});

// ---- llms-full.txt -------------------------------------------------------
const llmsFull: string[] = [];
llmsFull.push(`# ${BRAND.founder} — ${BRAND.name}`);
llmsFull.push(`> Founder: ${BRAND.founder}. Company: ${BRAND.name} (${BRAND.website}). Personal site: ${BASE}.`);
llmsFull.push(`> Human View: ${BASE}/ AI View: ${BASE}/ai/ Structured index: ${BASE}/ai/index.json Short guide: ${BASE}/llms.txt`);
llmsFull.push(`> This file is the full public content in compact markdown, generated at build time from the same source as the Human View pages.`);
llmsFull.push(`\n# Articles (${posts.length})`);
for (const post of posts) {
  llmsFull.push(`\n## ${post.title}\nURL: ${BASE}/thoughts/${post.slug}/ | AI View: ${BASE}/ai/articles/${post.slug}/ | Date: ${post.date} | Tags: ${post.tags.join(", ")}\n\n${post.description}\n\n${blocksToMarkdown(post.content as Block[])}`);
}
llmsFull.push(`\n# Notes (${notes.length})`);
for (const note of notes) {
  llmsFull.push(`\n## ${note.title}\nURL: ${BASE}/notes/${note.slug}/ | AI View: ${BASE}/ai/notes/${note.slug}/ | Date: ${note.date}\n\n${note.description}\n\n${blocksToMarkdown(note.content as Block[])}`);
}
llmsFull.push(`\n# Feedback (${feedback.length})`);
for (const f of feedback) {
  llmsFull.push(`\n## ${f.title}\nURL: ${BASE}/feedback/${f.slug}/ | Date: ${f.date} | Author: ${f.author}\n\n${f.description}\n\n${blocksToMarkdown(f.content as Block[])}`);
}
const fullText = llmsFull.join("\n") + "\n";
writeFileSync(join(OUT, "llms-full.txt"), fullText, "utf8");

// ---- metrics -------------------------------------------------------------
function extractText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const tokens = (text: string) => Math.ceil(text.length / CHARS_PER_TOKEN);
const metricsPages: Record<string, {
  humanRawTokens: number;
  humanContentTokens: number;
  aiRawTokens: number;
  aiContentTokens: number;
  savedRawTokens: number;
  reductionPercent: number;
  humanBytes: number;
  aiBytes: number;
}> = {};

for (const spec of pages) {
  const humanFile = join(OUT, spec.humanPath, "index.html");
  if (!existsSync(humanFile)) continue;
  const humanHtml = readFileSync(humanFile, "utf8");
  const aiFile = join(OUT, spec.aiPath, "index.html");
  const aiHtml = readFileSync(aiFile, "utf8");
  const humanRawTokens = tokens(humanHtml);
  const aiRawTokens = tokens(aiHtml);
  const savedRawTokens = humanRawTokens - aiRawTokens;
  metricsPages[spec.humanPath] = {
    humanRawTokens,
    humanContentTokens: tokens(extractText(humanHtml)),
    aiRawTokens,
    aiContentTokens: tokens(extractText(aiHtml)),
    savedRawTokens,
    reductionPercent: humanRawTokens > 0 ? Math.round((savedRawTokens / humanRawTokens) * 1000) / 10 : 0,
    humanBytes: Buffer.byteLength(humanHtml),
    aiBytes: Buffer.byteLength(aiHtml),
  };
}

const values = Object.values(metricsPages);
const sum = (pick: (m: typeof values[number]) => number) => values.reduce((acc, m) => acc + pick(m), 0);
const summary = {
  humanRawTokens: sum((m) => m.humanRawTokens),
  humanContentTokens: sum((m) => m.humanContentTokens),
  aiRawTokens: sum((m) => m.aiRawTokens),
  aiContentTokens: sum((m) => m.aiContentTokens),
  savedRawTokens: sum((m) => m.savedRawTokens),
  reductionPercent: 0,
  humanBytes: sum((m) => m.humanBytes),
  aiBytes: sum((m) => m.aiBytes),
};
summary.reductionPercent = summary.humanRawTokens ? Math.round((summary.savedRawTokens / summary.humanRawTokens) * 1000) / 10 : 0;

const metricsFile = {
  generatedAt: GENERATED,
  tokenizer: `Estimate: ceil(characters / ${CHARS_PER_TOKEN}) for English (OpenAI rule of thumb). Not a provider tokenizer; real provider counts differ. raw = full HTML response; content = visible text with tags, scripts and styles stripped.`,
  pages: metricsPages,
  summary,
};
writeFileSync(join(AI, "metrics.json"), JSON.stringify(metricsFile, null, 2) + "\n", "utf8");

// ---- ai/index.json -------------------------------------------------------
const indexJson = {
  version: 1,
  generatedAt: GENERATED,
  site: BASE,
  brand: { name: BRAND.name, founder: BRAND.founder, domain: BRAND.domain, website: BRAND.website },
  representations: {
    human: `${BASE}/`,
    ai: `${BASE}/ai/`,
    llms: `${BASE}/llms.txt`,
    llmsFull: `${BASE}/llms-full.txt`,
    aiIndex: `${BASE}/ai/index.json`,
    markdownCards: `${BASE}/<path>.md`,
    contentNegotiation: "Send Accept: text/markdown to any public page URL.",
  },
  counts: { articles: posts.length, notes: notes.length, feedback: feedback.length, aiPages: pages.length },
  tokenMetrics: metricsFile.tokenizer,
  summary,
  pages: pages.map((p) => p.indexEntry).filter(Boolean),
};
writeFileSync(join(AI, "index.json"), JSON.stringify(indexJson, null, 2) + "\n", "utf8");

console.log(`ai-view: ${pages.length} AI pages, llms-full.txt (${(fullText.length / 1024).toFixed(1)} KB), index.json, metrics.json`);
console.log(`ai-view: aggregate raw HTML tokens ${summary.humanRawTokens} -> ${summary.aiRawTokens} (${summary.reductionPercent}% less), content tokens ${summary.humanContentTokens} -> ${summary.aiContentTokens}`);
