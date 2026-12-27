import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { isPublished } from "../lib/publication";
import { hashString } from "../lib/generative-dots";

const ROOT = process.cwd();
const metaphors = [
  "converging human intelligences into a collective economic system",
  "two overlapping identities merging at their boundary",
  "a human silhouette expanding into fields of capability",
  "distinct mind structures forming a connected network",
  "a dense computational structure becoming progressively efficient",
  "fragmented permissions resolving into a single deterministic decision",
  "an agent pausing at the boundary between research and action",
  "a handoff point where automation meets human authority",
];

function specFor(kind: string, slug: string, title: string, description: string) {
  const seed = hashString(`${kind}/${slug}`);
  const thesis = description || title;
  const metaphor = metaphors[seed % metaphors.length];
  const composition = seed % 2 === 0 ? "wide editorial, subject left, negative space right" : "centered subject, balanced negative space";
  return {
    article_id: `${kind}/${slug}`,
    content_hash: seed.toString(16),
    central_thesis: thesis,
    visual_metaphor: metaphor,
    primary_subject: title.split(":")[0].trim(),
    secondary_subject: kind === "thoughts" ? "editorial argument" : "technical note",
    composition,
    geometry: seed % 3 === 0 ? "spheres and intersecting fields" : seed % 3 === 1 ? "hierarchical network" : "organic silhouette",
    density_field: seed % 2 === 0 ? "concentrated center, fading edges" : "distributed across canvas",
    color_distribution: "Heaven Blue gradient, Ice to Deep",
    negative_space: "controlled, breathing room around subject",
    visual_seed: seed,
    alt_text: `Generative square-dot illustration inspired by ${title}`,
    editorial_rationale: `The composition derives from the article's central thesis: ${thesis.slice(0, 120)}`,
  };
}

const specs: ReturnType<typeof specFor>[] = [];
for (const p of posts) {
  if (!isPublished(p.date)) continue;
  specs.push(specFor("thoughts", p.slug, p.title, p.description));
}
for (const n of notes) {
  if (!isPublished(n.date)) continue;
  specs.push(specFor("notes", n.slug, n.title, n.description));
}

mkdirSync(join(ROOT, "content", "visual-specs"), { recursive: true });
writeFileSync(join(ROOT, "content", "visual-specs", "index.json"), JSON.stringify(specs, null, 2));
console.log(`Generated ${specs.length} visual specs.`);
