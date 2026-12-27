export type RagEntry = {
  title: string;
  description: string;
  content: string;
  url: string;
  type: string;
};

export type ScoredEntry = RagEntry & { score: number };

export type EmbeddingsData = {
  model: string;
  dim: number;
  embeddings: number[][];
};

let cachedEmbeddings: EmbeddingsData | null = null;

export async function loadEmbeddings(): Promise<EmbeddingsData | null> {
  if (cachedEmbeddings) return cachedEmbeddings;
  try {
    const res = await fetch("/rag/embeddings.json");
    if (!res.ok) return null;
    cachedEmbeddings = await res.json();
    return cachedEmbeddings;
  } catch {
    return null;
  }
}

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

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

export async function hybridRetrieve(entries: RagEntry[], question: string, embeddings: EmbeddingsData | null, k = 4, currentPath?: string): Promise<ScoredEntry[]> {
  const bm25Results = bm25Retrieve(entries, question, entries.length);
  const bm25Map = new Map(bm25Results.map((r) => [r.url, r.score]));
  const maxBm25 = Math.max(...bm25Results.map((r) => r.score), 1);

  let semanticScores: number[] = [];
  if (embeddings) {
    try {
      const { pipeline } = await import("@xenova/transformers");
      const extractor = await pipeline("feature-extraction", embeddings.model);
      const output = await extractor(question, { pooling: "mean", normalize: true });
      const qEmb = Array.from(output.data) as number[];
      semanticScores = embeddings.embeddings.map((e) => cosine(qEmb, e));
    } catch {
      semanticScores = [];
    }
  }

  const scored = entries.map((entry, idx) => {
    const bm25Norm = (bm25Map.get(entry.url) || 0) / maxBm25;
    const semScore = semanticScores.length ? semanticScores[idx] : 0;
    // Hybrid: 0.4 BM25 + 0.6 semantic
    let score = semanticScores.length ? bm25Norm * 0.4 + semScore * 0.6 : bm25Norm;
    // Boost current page context
    if (currentPath && entry.url.replace(/\/$/, "") === currentPath.replace(/\/$/, "")) {
      score += 0.3;
    }
    return { ...entry, score };
  });
  return scored
    .filter((e) => e.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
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