import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { isPublished } from "../lib/publication";
import { hashString, conceptFromText } from "../lib/generative-dots";

const ROOT = process.cwd();

function textOf(blocks: any[]): string {
  return blocks
    .map((b) => (b.type === "list" ? b.items.join(" ") : b.type === "code" ? b.code : b.type === "audio" ? b.title : b.text || ""))
    .join(" ");
}

function headings(blocks: any[]): string[] {
  return blocks.filter((b) => b.type === "h2").map((b) => b.text);
}

function firstParagraph(blocks: any[]): string {
  const p = blocks.find((b) => b.type === "p");
  return p ? p.text : "";
}

function entities(title: string, tags: string[], keywords: string[], body: string): string[] {
  const set = new Set<string>();
  for (const t of tags) set.add(t);
  for (const k of keywords) set.add(k);
  // Capitalized multi-word phrases from the title.
  for (const m of title.match(/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*/g) || []) set.add(m);
  return [...set].slice(0, 8);
}

const geometryFor: Record<string, string> = {
  exchange: "intersecting value flows and converging transaction nodes",
  fragmentation: "shattered planes resolving into a single boundary",
  cooperation: "overlapping human forms merging into a collective",
  convergence: "layered strata converging toward a central axis",
  emergence: "rising bands emerging from a dense base",
  collective: "distributed nodes forming a shared intelligence field",
  distribution: "scattered seeds spreading across the canvas",
  wave: "layered temporal bands moving across space",
  network: "interconnected nodes and relational edges",
  flow: "directional streams crossing the composition",
  hierarchy: "tiered bands from dense base to sparse apex",
  fracture: "sharp shards breaking across the field",
};

const compositionFor = (blocks: any[], seed: number): string => {
  const n = blocks.filter((b) => b.type === "h2").length;
  if (n >= 4) return "wide editorial, subject left, argumentative sections right, generous negative space";
  if (n >= 2) return "centered subject with supporting structure below, balanced negative space";
  return seed % 2 === 0 ? "asymmetric subject with open right margin" : "centered subject, minimal surrounding field";
};

const specs: any[] = [];

function add(kind: string, item: any) {
  const blocks = item.content || [];
  const body = textOf(blocks);
  const thesis = item.description || firstParagraph(blocks) || item.title;
  const args = headings(blocks);
  const ents = entities(item.title, item.tags || [], item.keywords || [], body);
  const concept = conceptFromText(`${item.title} ${thesis} ${args.join(" ")} ${ents.join(" ")}`);
  const seed = hashString(`${kind}/${item.slug}`);
  const primary = item.title.split(":")[0].trim();
  const metaphor = `${primary} rendered as a ${concept.replace(/-/g, " ")} of ${ents.slice(0, 3).join(", ").toLowerCase() || "ideas"}, expressing ${thesis.slice(0, 70).toLowerCase()}`;
  const secondary = args.length ? args[0] : kind === "thoughts" ? "editorial argument" : "technical note";
  const geometry = geometryFor[concept] || "parametric field";
  const composition = compositionFor(blocks, seed);
  const density = args.length >= 4 ? "concentrated center, fading edges" : "distributed across canvas";
  specs.push({
    article_id: `${kind}/${item.slug}`,
    content_hash: seed.toString(16),
    central_thesis: thesis,
    visual_metaphor: metaphor,
    primary_subject: primary,
    secondary_subject: secondary,
    composition,
    geometry,
    density_field: density,
    color_distribution: "Heaven Blue gradient, Ice to Deep",
    negative_space: "controlled, breathing room around subject",
    visual_seed: seed,
    alt_text: `Generative square-dot illustration inspired by ${item.title}`,
    editorial_rationale: `Derived from the article's thesis ("${thesis.slice(0, 80)}") and its ${args.length} key arguments; concept "${concept}" chosen from the article's own words, not its category.`,
    key_arguments: args,
    entities: ents,
  });
}

for (const p of posts) {
  if (!isPublished(p.date)) continue;
  add("thoughts", p);
}
for (const n of notes) {
  if (!isPublished(n.date)) continue;
  add("notes", n);
}

mkdirSync(join(ROOT, "content", "visual-specs"), { recursive: true });
writeFileSync(join(ROOT, "content", "visual-specs", "index.json"), JSON.stringify(specs, null, 2));
console.log(`Generated ${specs.length} visual specs.`);
