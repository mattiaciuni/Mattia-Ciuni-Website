/**
 * Machine-representation benchmark (postbuild).
 *
 * Measures six representations of representative public pages:
 *   rawHtml, extractedMainHtml, minimalAiHtml, markdown, plainText, structuredJson
 *
 * All token figures are deterministic estimates with documented formulas. They
 * are not provider tokenizer counts. Latency is measured on a local loopback
 * HTTP server and is labeled as such; it is not a production TTFB claim.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, get as httpGet } from "node:http";
import { performance } from "node:perf_hooks";
import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { feedback } from "../lib/feedback";
import { identity } from "../lib/identity";
import { site } from "../lib/site";
import { BRAND } from "../lib/brand";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const BASE = site.url.replace(/\/$/, "");

if (!existsSync(OUT)) {
  console.log("bench-machine: out/ missing - skipped");
  process.exit(0);
}

type FormKey = "rawHtml" | "extractedMainHtml" | "minimalAiHtml" | "markdown" | "plainText" | "structuredJson";
const FORM_KEYS: FormKey[] = ["rawHtml", "extractedMainHtml", "minimalAiHtml", "markdown", "plainText", "structuredJson"];

function readText(path: string): string {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}
function normalizeText(value: string): string {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
function blockText(block: { type: string; text?: string; items?: string[]; code?: string; title?: string }): string {
  if (block.type === "list") return (block.items ?? []).join(" ");
  if (block.type === "code") return block.code ?? "";
  if (block.type === "audio") return block.title ?? "";
  return block.text ?? "";
}
function gzipBytes(text: string): number {
  return gzipSync(Buffer.from(text, "utf8"), { level: 9 }).length;
}
function tokenEstimates(text: string): { charPer4: number; wordPer1p33: number; subwordHeuristic: number } {
  const chars = text.length;
  const words = text.split(/\s+/).filter(Boolean).length;
  const pieces = text.match(/[A-Za-z0-9]+|[^\sA-Za-z0-9]/g) ?? [];
  let subword = 0;
  for (const piece of pieces) {
    subword += piece.length <= 6 ? 1 : Math.ceil(piece.length / 4);
  }
  return {
    charPer4: Math.ceil(chars / 4),
    wordPer1p33: Math.ceil(words * 1.33),
    subwordHeuristic: subword,
  };
}

type ExpectedPage = {
  id: string;
  path: string;
  title: string;
  description: string;
  author: string;
  canonical: string;
  published?: string;
  entities: string[];
  anchors: string[];
  contentBlocks: string[];
  sources: string[];
  related: string[];
  internalLinks: string[];
};

const articleSlug = posts.some((p) => p.slug === "money-layer-for-ai-agents") ? "money-layer-for-ai-agents" : posts[0].slug;
const articlePost = posts.find((p) => p.slug === articleSlug)!;
const noteSlug = notes.some((n) => n.slug === "about-the-name") ? "about-the-name" : notes[0].slug;
const note = notes.find((n) => n.slug === noteSlug)!;
const feedbackPost = feedback[0];

const pages: ExpectedPage[] = [
  {
    id: "home",
    path: "/",
    title: BRAND.founder,
    description: identity.descriptor,
    author: BRAND.founder,
    canonical: `${BASE}/`,
    entities: [BRAND.founder, BRAND.name, "Human Intelligence Economy"],
    anchors: [BRAND.founder, BRAND.name, "Human Intelligence Economy", identity.tagline, BRAND.website, "anyone@mattiaciuni.com"],
    contentBlocks: [],
    sources: [],
    related: [],
    internalLinks: ["/about/", "/thoughts/", "/work/"],
  },
  {
    id: "about",
    path: "/about/",
    title: `About ${BRAND.founder}`,
    description: identity.profileDescriptor,
    author: BRAND.founder,
    canonical: `${BASE}/about/`,
    entities: [BRAND.founder, BRAND.name, "Human Intelligence Economy"],
    anchors: [BRAND.founder, BRAND.name, "Human Intelligence Economy", identity.profileDescriptor, BRAND.website, "anyone@mattiaciuni.com"],
    contentBlocks: [],
    sources: [],
    related: [],
    internalLinks: ["/work/archive/"],
  },
  {
    id: "thoughts-index",
    path: "/thoughts/",
    title: "Thoughts",
    description: "All published articles by Mattia Ciuni.",
    author: BRAND.founder,
    canonical: `${BASE}/thoughts/`,
    entities: [BRAND.founder, BRAND.name],
    anchors: [BRAND.founder, posts[0].title, posts[1]?.title ?? "", posts[2]?.title ?? "", "AI View"],
    contentBlocks: [],
    sources: [],
    related: [],
    internalLinks: ["/thoughts/money-layer-for-ai-agents/"],
  },
  {
    id: "article",
    path: `/thoughts/${articlePost.slug}/`,
    title: articlePost.title,
    description: articlePost.description,
    author: BRAND.founder,
    canonical: `${BASE}/thoughts/${articlePost.slug}/`,
    published: articlePost.date,
    entities: [...new Set([BRAND.founder, BRAND.name, ...articlePost.tags, ...articlePost.keywords])],
    anchors: [articlePost.title, articlePost.description, articlePost.date, ...articlePost.tags.slice(0, 4)],
    contentBlocks: articlePost.content.filter((b) => b.type !== "audio").map(blockText).filter((t) => t.trim().length > 0),
    sources: [],
    related: [],
    internalLinks: [],
  },
  {
    id: "note",
    path: `/notes/${note.slug}/`,
    title: note.title,
    description: note.description,
    author: BRAND.founder,
    canonical: `${BASE}/notes/${note.slug}/`,
    published: note.date,
    entities: [...new Set([BRAND.founder, BRAND.name, ...note.keywords])],
    anchors: [note.title, note.description, note.date, ...note.keywords.slice(0, 4)],
    contentBlocks: note.content.map(blockText).filter((t) => t.trim().length > 0),
    sources: [],
    related: [],
    internalLinks: [],
  },
  {
    id: "feedback",
    path: `/feedback/${feedbackPost.slug}/`,
    title: feedbackPost.title,
    description: feedbackPost.description,
    author: feedbackPost.author,
    canonical: `${BASE}/feedback/${feedbackPost.slug}/`,
    published: feedbackPost.date,
    entities: [...new Set([BRAND.founder, BRAND.name, ...feedbackPost.keywords])],
    anchors: [feedbackPost.title, feedbackPost.description, feedbackPost.date, ...feedbackPost.keywords.slice(0, 4)],
    contentBlocks: feedbackPost.content.map(blockText).filter((t) => t.trim().length > 0),
    sources: [],
    related: [],
    internalLinks: [],
  },
  {
    id: "work",
    path: "/work/",
    title: "Work",
    description: `Current work of ${BRAND.founder}: ${BRAND.name}.`,
    author: BRAND.founder,
    canonical: `${BASE}/work/`,
    entities: [BRAND.founder, BRAND.name, "Human Intelligence Economy"],
    anchors: [BRAND.name, BRAND.website, "Human Intelligence Economy", BRAND.archivePath, BRAND.workPath],
    contentBlocks: [],
    sources: [],
    related: [],
    internalLinks: [BRAND.workPath, BRAND.archivePath],
  },
];

// Fill sources/internal links/related from generated JSON where possible.
for (const page of pages) {
  const key = page.path === "/" ? "index" : page.path.replace(/^\/|\/$/g, "");
  const jsonFile = join(OUT, "ai", "data", `${key}.json`);
  if (!existsSync(jsonFile)) continue;
  const data = JSON.parse(readFileSync(jsonFile, "utf8"));
  page.sources = (data.sources ?? []).map((s: { url: string }) => s.url);
  page.related = (data.related ?? []).map((r: { title?: string; url?: string }) => r.title || r.url || "");
  page.internalLinks = (data.internalLinks ?? []).map((l: { url: string }) => l.url);
  if (data.entities?.length) page.entities = data.entities;
  if (data.publicationDate) page.published = data.publicationDate;
  if (data.description) page.description = data.description;
  if (data.title) page.title = data.title;
}

function keyOfPath(path: string): string {
  return path === "/" ? "index" : path.replace(/^\/|\/$/g, "");
}
function aiPathFor(path: string): string {
  if (path === "/") return "/ai/";
  if (path === "/about/") return "/ai/about/";
  if (path === "/thoughts/") return "/ai/articles/";
  if (path.startsWith("/thoughts/")) return `/ai/articles/${path.slice("/thoughts/".length)}`;
  if (path === "/notes/") return "/ai/notes/";
  if (path.startsWith("/notes/")) return `/ai/notes/${path.slice("/notes/".length)}`;
  if (path === "/feedback/") return "/ai/feedback/";
  if (path.startsWith("/feedback/")) return "/ai/feedback/";
  if (path === "/work/" || path.startsWith("/work/")) return "/ai/work/";
  return "/ai/";
}
function markdownPathFor(path: string): string {
  return path === "/" ? "/index.md" : `${path.replace(/\/$/, "")}.md`;
}
function plainPathFor(path: string): string {
  return `/ai/plain/${keyOfPath(path)}.txt`;
}
function jsonPathFor(path: string): string {
  return `/ai/data/${keyOfPath(path)}.json`;
}
function jsonLdPathFor(path: string): string {
  return `/ai/data/${keyOfPath(path)}.jsonld`;
}

function formsFor(page: ExpectedPage): Record<FormKey, string> {
  const humanFile = join(OUT, page.path === "/" ? "index.html" : `${page.path.replace(/^\/|\/$/g, "")}/index.html`);
  const humanHtml = readText(humanFile);
  const mainMatch = humanHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const extractedMainHtml = mainMatch ? mainMatch[1].trim() : humanHtml;
  const aiHtml = readText(join(OUT, aiPathFor(page.path).replace(/^\/|\/$/g, ""), "index.html"));
  const markdown = readText(join(OUT, markdownPathFor(page.path).replace(/^\/+/, "")));
  const plain = readText(join(OUT, plainPathFor(page.path).replace(/^\/+/, "")));
  const json = readText(join(OUT, jsonPathFor(page.path).replace(/^\/+/, "")));
  return {
    rawHtml: humanHtml,
    extractedMainHtml,
    minimalAiHtml: aiHtml,
    markdown,
    plainText: plain,
    structuredJson: json,
  };
}

function containsAll(normalizedHaystack: string, needles: string[]): number {
  if (!needles.length) return 1;
  let found = 0;
  for (const needle of needles) {
    const n = normalizeText(needle);
    if (n && normalizedHaystack.includes(n)) found += 1;
  }
  return found / needles.length;
}

function fieldRecall(formKey: FormKey, page: ExpectedPage, text: string): { applicable: number; found: number; total: number; recall: number | null } {
  const t = normalizeText(text);
  const checks: Array<{ name: string; ok: boolean; applicable: boolean }> = [];
  const add = (name: string, ok: boolean, applicable: boolean) => checks.push({ name, ok, applicable });
  const machine = formKey === "markdown" || formKey === "plainText" || formKey === "structuredJson";
  const htmlLike = formKey === "rawHtml" || formKey === "extractedMainHtml" || formKey === "minimalAiHtml";

  add("title", t.includes(normalizeText(page.title)), true);
  add("description", t.includes(normalizeText(page.description)), true);
  add("author", t.includes(normalizeText(page.author)), true);
  add("canonicalUrl", t.includes(normalizeText(page.canonical)), true);
  if (page.published) add("publicationDate", t.includes(normalizeText(page.published)), true);
  if (page.entities.length) add("entities", page.entities.some((e) => t.includes(normalizeText(e))), machine || formKey === "minimalAiHtml");
  if (page.sources.length) add("sources", page.sources.some((s) => t.includes(normalizeText(s))), machine || formKey === "minimalAiHtml" || formKey === "rawHtml" || formKey === "extractedMainHtml");
  if (page.related.length) add("related", page.related.some((r) => r && t.includes(normalizeText(r))), machine);
  if (page.internalLinks.length) add("internalLinks", page.internalLinks.some((l) => t.includes(normalizeText(l))), machine);
  if (page.contentBlocks.length) add("content", page.contentBlocks.some((b) => t.includes(normalizeText(b))), true);
  if (machine) add("provenance", /provenance/i.test(text), true);

  const applicableChecks = checks.filter((c) => c.applicable);
  const found = applicableChecks.filter((c) => c.ok).length;
  const total = applicableChecks.length;
  return { applicable: total, found, total, recall: total ? found / total : null };
}

function citationAccuracy(formKey: FormKey, page: ExpectedPage, text: string): number | null {
  if (!page.sources.length) return null;
  const t = normalizeText(text);
  const found = page.sources.filter((source) => t.includes(normalizeText(source))).length;
  return found / page.sources.length;
}

// Local loopback latency measurement. This is a delivery baseline for the static
// bytes, not a claim about production Cloudflare TTFB.
async function measureLatency(forms: Record<FormKey, string>): Promise<Record<FormKey, { ttfbMs: number; latencyMs: number }>> {
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const match = url.pathname.match(/^\/form\/([a-zA-Z0-9]+)$/);
    const key = match?.[1] as FormKey | undefined;
    if (!key || !(key in forms)) {
      res.statusCode = 404;
      res.end("not found");
      return;
    }
    const body = forms[key];
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Length", String(Buffer.byteLength(body)));
    res.end(body);
  });
  const port = await new Promise<number>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (typeof address === "object" && address) resolve(address.port);
      else reject(new Error("no address"));
    });
    server.on("error", reject);
  });
  const result = {} as Record<FormKey, { ttfbMs: number; latencyMs: number }>;
  for (const key of FORM_KEYS) {
    const path = `/form/${key}`;
    const samples: Array<{ ttfb: number; total: number }> = [];
    for (let i = 0; i < 25; i++) {
      const sample = await new Promise<{ ttfb: number; total: number }>((resolve, reject) => {
        const start = performance.now();
        const req = httpGet(`http://127.0.0.1:${port}${path}`, (res) => {
          const ttfb = performance.now() - start;
          res.on("data", () => {});
          res.on("end", () => resolve({ ttfb, total: performance.now() - start }));
        });
        req.on("error", reject);
        req.end();
      });
      if (i >= 5) samples.push(sample);
    }
    const mean = (pick: (s: { ttfb: number; total: number }) => number) =>
      samples.reduce((sum, s) => sum + pick(s), 0) / Math.max(1, samples.length);
    result[key] = { ttfbMs: Number(mean((s) => s.ttfb).toFixed(3)), latencyMs: Number(mean((s) => s.total).toFixed(3)) };
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return result;
}

const pageResults: Array<Record<string, unknown>> = [];
for (const page of pages) {
  const forms = formsFor(page);
  let latency: Record<FormKey, { ttfbMs: number; latencyMs: number }>;
  try {
    latency = await measureLatency(forms);
  } catch (error) {
    console.error("bench-machine: latency failed", error);
    latency = Object.fromEntries(FORM_KEYS.map((k) => [k, { ttfbMs: 0, latencyMs: 0 }])) as Record<FormKey, { ttfbMs: number; latencyMs: number }>;
  }
  const formMetrics: Record<string, unknown> = {};
  const normalizedForms: Record<FormKey, string> = {} as Record<FormKey, string>;
  for (const key of FORM_KEYS) normalizedForms[key] = normalizeText(forms[key]);
  const allAnchors = [...page.anchors, ...page.contentBlocks];
  for (const key of FORM_KEYS) {
    const text = forms[key];
    const normalized = normalizeText(text);
    const field = fieldRecall(key, page, text);
    formMetrics[key] = {
      rawBytes: Buffer.byteLength(text, "utf8"),
      compressedBytes: gzipBytes(text),
      tokenEstimates: tokenEstimates(text),
      contentCompleteness: containsAll(normalized, allAnchors),
      informationExtractionAccuracy: field.recall,
      fieldRecall: field,
      citationAccuracy: citationAccuracy(key, page, text),
      ttfbMs: latency[key].ttfbMs,
      latencyMs: latency[key].latencyMs,
    };
  }
  const rawBytes = (formMetrics.rawHtml as { rawBytes: number }).rawBytes;
  const reductions: Record<string, number> = {};
  for (const key of FORM_KEYS) {
    if (key === "rawHtml") continue;
    const bytes = (formMetrics[key] as { rawBytes: number }).rawBytes;
    reductions[`${key}VsRawHtml`] = rawBytes ? Number(((1 - bytes / rawBytes) * 100).toFixed(1)) : 0;
  }
  pageResults.push({
    id: page.id,
    path: page.path,
    title: page.title,
    canonicalUrl: page.canonical,
    expected: {
      author: page.author,
      publicationDate: page.published ?? null,
      entities: page.entities,
      anchors: allAnchors.length,
      sources: page.sources,
      related: page.related,
      internalLinks: page.internalLinks,
    },
    forms: formMetrics,
    reductions,
  });
}

const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
const summaryForms: Record<string, unknown> = {};
for (const key of FORM_KEYS) {
  const rawBytes = pageResults.map((p) => ((p.forms as Record<string, { rawBytes: number }>)[key]).rawBytes);
  const gzip = pageResults.map((p) => ((p.forms as Record<string, { compressedBytes: number }>)[key]).compressedBytes);
  const ttfb = pageResults.map((p) => ((p.forms as Record<string, { ttfbMs: number }>)[key]).ttfbMs);
  const latency = pageResults.map((p) => ((p.forms as Record<string, { latencyMs: number }>)[key]).latencyMs);
  const completeness = pageResults.map((p) => ((p.forms as Record<string, { contentCompleteness: number }>)[key]).contentCompleteness);
  const extraction = pageResults.map((p) => ((p.forms as Record<string, { informationExtractionAccuracy: number | null }>)[key]).informationExtractionAccuracy).filter((v): v is number => v !== null);
  const citation = pageResults.map((p) => ((p.forms as Record<string, { citationAccuracy: number | null }>)[key]).citationAccuracy).filter((v): v is number => v !== null);
  summaryForms[key] = {
    pages: pageResults.length,
    rawBytesMean: Math.round(mean(rawBytes)),
    rawBytesMin: Math.min(...rawBytes),
    rawBytesMax: Math.max(...rawBytes),
    compressedBytesMean: Math.round(mean(gzip)),
    tokenEstimatesMean: {
      charPer4: Math.round(mean(pageResults.map((p) => ((p.forms as Record<string, { tokenEstimates: { charPer4: number } }>)[key]).tokenEstimates.charPer4))),
      wordPer1p33: Math.round(mean(pageResults.map((p) => ((p.forms as Record<string, { tokenEstimates: { wordPer1p33: number } }>)[key]).tokenEstimates.wordPer1p33))),
      subwordHeuristic: Math.round(mean(pageResults.map((p) => ((p.forms as Record<string, { tokenEstimates: { subwordHeuristic: number } }>)[key]).tokenEstimates.subwordHeuristic))),
    },
    contentCompletenessMean: Number(mean(completeness).toFixed(4)),
    informationExtractionAccuracyMean: extraction.length ? Number(mean(extraction).toFixed(4)) : null,
    citationAccuracyMean: citation.length ? Number(mean(citation).toFixed(4)) : null,
    ttfbMsMean: Number(mean(ttfb).toFixed(3)),
    latencyMsMean: Number(mean(latency).toFixed(3)),
  };
}

const summary = {
  generatedAt: new Date().toISOString(),
  pages: pageResults.map((p) => p.id),
  targetOverheadReductionPercent: 90,
  forms: summaryForms,
  reductions: {
    markdownVsRawHtmlMean: Number(mean(pageResults.map((p) => (p.reductions as Record<string, number>).markdownVsRawHtml)).toFixed(1)),
    plainTextVsRawHtmlMean: Number(mean(pageResults.map((p) => (p.reductions as Record<string, number>).plainTextVsRawHtml)).toFixed(1)),
    structuredJsonVsRawHtmlMean: Number(mean(pageResults.map((p) => (p.reductions as Record<string, number>).structuredJsonVsRawHtml)).toFixed(1)),
    minimalAiHtmlVsRawHtmlMean: Number(mean(pageResults.map((p) => (p.reductions as Record<string, number>).minimalAiHtmlVsRawHtml)).toFixed(1)),
    extractedMainHtmlVsRawHtmlMean: Number(mean(pageResults.map((p) => (p.reductions as Record<string, number>).extractedMainHtmlVsRawHtml)).toFixed(1)),
  },
  contentParity: {
    minimumCompletenessAcrossMachineForms: Number(Math.min(...pageResults.flatMap((p) => (["markdown", "plainText", "structuredJson"] as FormKey[]).map((k) => ((p.forms as Record<string, { contentCompleteness: number }>)[k]).contentCompleteness))).toFixed(4)),
    machineFormsWithCompleteAnchors: pageResults.flatMap((p) => (["markdown", "plainText", "structuredJson"] as FormKey[]).map((k) => ((p.forms as Record<string, { contentCompleteness: number }>)[k]).contentCompleteness === 1)).filter(Boolean).length,
  },
  citationAccuracy: {
    pagesWithSources: pageResults.filter((p) => (p.expected as { sources: string[] }).sources.length > 0).map((p) => p.id),
    markdownMean: Number(mean(pageResults.map((p) => ((p.forms as Record<string, { citationAccuracy: number | null }>)).markdown.citationAccuracy).filter((v): v is number => v !== null)).toFixed(4)) || 0,
    plainTextMean: Number(mean(pageResults.map((p) => ((p.forms as Record<string, { citationAccuracy: number | null }>)).plainText.citationAccuracy).filter((v): v is number => v !== null)).toFixed(4)) || 0,
    structuredJsonMean: Number(mean(pageResults.map((p) => ((p.forms as Record<string, { citationAccuracy: number | null }>)).structuredJson.citationAccuracy).filter((v): v is number => v !== null)).toFixed(4)) || 0,
  },
  method: {
    tokenEstimators: {
      charPer4: "ceil(UTF-8 characters / 4), the OpenAI rule of thumb for English.",
      wordPer1p33: "ceil(whitespace-separated words * 1.33), a whitespace-tokenizer-family estimate.",
      subwordHeuristic: "Regex pretokenization into words/punctuation, with long words split into 4-character chunks; a BPE-family approximation, not a provider tokenizer.",
    },
    compression: "gzip level 9 byte length of the UTF-8 response body.",
    latency: "Mean of 20 loopback HTTP requests after 5 warm-up requests on a local Node server; not a production TTFB claim.",
    completeness: "Fraction of canonical anchor strings and content blocks found in the normalized representation text.",
    fieldRecall: "Fraction of applicable metadata fields found in the normalized representation text.",
    citationAccuracy: "Fraction of canonical source URLs found in the normalized representation text.",
    limitations: [
      "Token counts are deterministic estimates, not provider tokenizer counts.",
      "Latency is measured locally and is not a production Cloudflare TTFB measurement.",
      "Completeness checks anchor strings and blocks; it does not score prose quality.",
    ],
  },
};

const output = { version: 1, generatedAt: summary.generatedAt, site: BASE, representativePages: pageResults, summary };
writeFileSync(join(OUT, "ai", "benchmarks.json"), JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`bench-machine: ${pageResults.length} representative pages, ${FORM_KEYS.length} forms each; wrote out/ai/benchmarks.json`);
console.log(`bench-machine: mean markdown reduction ${summary.reductions.markdownVsRawHtmlMean}%, plain ${summary.reductions.plainTextVsRawHtmlMean}%, JSON ${summary.reductions.structuredJsonVsRawHtmlMean}%, AI HTML ${summary.reductions.minimalAiHtmlVsRawHtmlMean}%`);
