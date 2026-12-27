export type RagEntry = {
  title: string;
  description: string;
  content: string;
  url: string;
  type: string;
};

export type ScoredEntry = RagEntry & { score: number };

const STOP_WORDS = new Set([
  "what", "where", "when", "who", "does", "is", "the", "and", "for",
  "about", "tell", "me", "can", "you", "how", "this", "that", "with",
  "from", "are", "was", "has", "have", "will", "been", "being",
]);

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9àèéìòù]+/gi, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

export function bm25Retrieve(entries: RagEntry[], question: string, k = 4): ScoredEntry[] {
  const wanted = tokens(question);
  if (!wanted.length) return [];
  const scored = entries.map((entry) => {
    const titleTokens = new Set(tokens(entry.title));
    const bodyTokens = tokens(`${entry.description} ${entry.content}`);
    const bodySet = new Set(bodyTokens);
    let score = 0;
    for (const t of wanted) {
      if (titleTokens.has(t)) score += 5;
      else if (bodySet.has(t)) score += 1;
    }
    // small boost for exact phrase in title
    if (entry.title.toLowerCase().includes(question.toLowerCase().slice(0, 20))) score += 3;
    return { ...entry, score };
  });
  return scored
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export async function loadKnowledgeIndex(): Promise<RagEntry[]> {
  const res = await fetch("/rag/index.json");
  if (!res.ok) throw new Error("knowledge_unavailable");
  const data = (await res.json()) as { entries: RagEntry[] };
  return data.entries || [];
}

export function extractiveAnswer(question: string, sources: ScoredEntry[]): string {
  if (!sources.length) {
    return "I could not find that in the site's published content. Try rephrasing or ask about Mattia, ToMinds, the Thoughts, or the Notes.";
  }
  const best = sources[0];
  const excerpt = (best.description || best.content || "").slice(0, 420).trim();
  const suffix = best.url && best.url !== "/" ? ` Read more: ${best.url}` : "";
  return `From "${best.title}": ${excerpt}${suffix}`;
}
