import { posts } from "../lib/posts";
import { notes } from "../lib/notes";
import { isPublished } from "../lib/publication";
import { conceptFromText } from "../lib/generative-dots";

const counts: Record<string, number> = {};
for (const p of posts) {
  if (!isPublished(p.date)) continue;
  const h = p.content.filter((b: any) => b.type === "h2").map((b: any) => b.text).join(" ");
  const fp = p.content.find((b: any) => b.type === "p")?.text ?? "";
  const c = conceptFromText(`${p.title} ${p.description} ${fp} ${h} ${p.tags.join(" ")}`);
  counts[c] = (counts[c] || 0) + 1;
}
for (const n of notes) {
  if (!isPublished(n.date)) continue;
  const h = n.content.filter((b: any) => b.type === "h2").map((b: any) => b.text).join(" ");
  const fp = n.content.find((b: any) => b.type === "p")?.text ?? "";
  const c = conceptFromText(`${n.title} ${n.description} ${fp} ${h} ${n.keywords.join(" ")}`);
  counts[c] = (counts[c] || 0) + 1;
}
console.log(JSON.stringify(counts, null, 2));
