/**
 * Retrieval for the Living Mind.
 *
 * Pure, portable and deterministic: no DOM, no network. It is used by the browser
 * runtime and by the offline benchmark harness, so a score measured in Node is the
 * score the visitor gets.
 *
 * Ranking: BM25 (proper idf + length normalisation) fused with multilingual
 * embeddings through Reciprocal Rank Fusion, then metadata boosts (current page,
 * title match, source authority) and passage diversity.
 */

export type MindEntry = {
  title: string;
  description: string;
  content: string;
  url: string;
  type: string;
  /** Stable identifier of the document, derived from the URL when absent. */
  id?: string;
  /** BCP-47 language of the indexed document, when known. */
  language?: string;
  /** Publication or update date (ISO) when known. */
  date?: string;
  /** Heading path of the document, when known. */
  headings?: string[];
};

export type ScoredEntry = MindEntry & {
  score: number;
  bm25?: number;
  semantic?: number;
  /** Share of query terms that actually appear in the document. */
  coverage?: number;
  reason?: string;
};

export type EmbeddingsData = {
  model: string;
  dim: number;
  embeddings: number[][];
};

const ENTITY_TOKENS = new Set(["mattia", "ciuni", "tominds"]);

const STOP_WORDS = new Set([
  // English
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "her", "was", "one", "our", "out",
  "has", "have", "had", "his", "how", "its", "may", "who", "did", "does", "with", "this", "that",
  "what", "when", "where", "which", "from", "about", "there", "their", "would", "could", "should",
  "will", "been", "being", "into", "than", "then", "them", "they", "some", "more", "most", "very",
  "just", "also", "tell", "give", "make", "made", "know", "want", "need", "please", "explain",
  // Italian
  "che", "chi", "cosa", "come", "perché", "perche", "dove", "quando", "quale", "quali", "sono",
  "essere", "avere", "hanno", "della", "delle", "dello", "degli", "degli", "sul", "sulla", "nel",
  "nella", "nelle", "con", "per", "tra", "fra", "dei", "del", "dal", "dalla", "anche", "più", "piu",
  "molto", "poco", "questo", "questa", "questi", "queste", "quello", "quella", "mi", "ti", "si",
  "ci", "vi", "lo", "la", "li", "le", "un", "una", "uno", "gli", "il", "di", "da", "in", "su",
  "al", "allo", "alla", "ai", "agli", "alle", "è", "e", "ed", "o", "ma", "se", "non", "gli",
  "spiega", "spiegami", "dimmi", "parlami", "racconta", "vorrei", "sapere", "saperne",
  // Spanish / French / German basics
  "que", "qué", "como", "cómo", "por", "para", "con", "los", "las", "una", "uno", "es", "son",
  "les", "des", "une", "dans", "pour", "avec", "est", "sur", "pas", "qui", "quoi", "comment",
  "der", "die", "das", "und", "ist", "mit", "für", "auf", "ein", "eine", "wie", "wer", "was",
]);

/** Bilingual query expansion for the vocabulary this site actually uses. */
const EXPANSIONS: Record<string, string[]> = {
  lavoro: ["work", "projects", "career"],
  lavora: ["work", "projects"],
  progetti: ["projects", "work"],
  progetto: ["project", "work"],
  azienda: ["company", "tominds"],
  aziende: ["companies", "tominds"],
  intelligenza: ["intelligence", "ai"],
  rete: ["network"],
  denaro: ["money", "payments"],
  pagamenti: ["payments", "money"],
  agente: ["agent", "agents"],
  agenti: ["agents"],
  articoli: ["articles", "thoughts", "notes"],
  articolo: ["article", "thought", "note"],
  pensieri: ["thoughts", "essays"],
  note: ["notes"],
  storia: ["history", "archive"],
  biografia: ["about", "biography"],
  studi: ["education", "about"],
  esperienza: ["experience", "about"],
  contatti: ["contact", "email"],
  lavoro_svolto: ["work", "archive"],
  work: ["projects", "work"],
  projects: ["work", "projects"],
  articles: ["thoughts", "notes"],
  essays: ["thoughts"],
  writings: ["thoughts", "notes"],
  background: ["about", "biography"],
  contact: ["email", "contact"],
  money: ["payments", "tominds"],
  payments: ["money", "payle"],
  agents: ["agent", "tominds"],
  career: ["work", "archive"],
  ai: ["intelligence", "tominds"],
  voice: ["voice-notes", "podcast"],
  podcast: ["voice-notes", "spotify"],
  video: ["videos", "youtube"],
  feedback: ["feedback"],
};

export function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function tokenize(value: string): string[] {
  return stripDiacritics(value.toLowerCase())
    .replace(/[^a-z0-9\s'-]+/g, " ")
    .split(/[\s'-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token) && !/^\d+$/.test(token))
    .map(lightStem);
}

/** Very light, language-agnostic stemming: enough to match plural/inflection. */
export function lightStem(token: string): string {
  if (token.length <= 4) return token;
  if (token.endsWith("zioni") || token.endsWith("tions")) return token.slice(0, -5);
  if (token.endsWith("zione") || token.endsWith("tion")) return token.slice(0, -4);
  if (token.endsWith("ing") && token.length > 6) return token.slice(0, -3);
  if (token.endsWith("ies") && token.length > 5) return token.slice(0, -3) + "y";
  if (token.endsWith("es") && token.length > 5) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 4) return token.slice(0, -1);
  if (token.endsWith("i") && token.length > 4) return token.slice(0, -1);
  if (token.endsWith("e") && token.length > 4) return token.slice(0, -1);
  return token;
}

export function expandQuery(tokens: string[]): string[] {
  const out = new Set(tokens);
  for (const token of tokens) {
    const extra = EXPANSIONS[token];
    if (extra) for (const value of extra) out.add(lightStem(stripDiacritics(value.toLowerCase())));
  }
  return [...out];
}

export type FieldedDoc = {
  title: string[];
  description: string[];
  body: string[];
  length: number;
};

export type SearchIndex = {
  docs: FieldedDoc[];
  df: Map<string, number>;
  avgLength: number;
  total: number;
};

function fieldTokens(value: string): string[] {
  return tokenize(value ?? "");
}

export function buildIndex(entries: MindEntry[]): SearchIndex {
  const docs: FieldedDoc[] = [];
  const df = new Map<string, number>();
  let totalLength = 0;
  for (const entry of entries) {
    const title = fieldTokens(entry.title);
    const description = fieldTokens(entry.description ?? "");
    const body = fieldTokens(entry.content ?? "");
    const length = title.length * 2 + description.length + body.length;
    const seen = new Set<string>([...title, ...description, ...body]);
    for (const token of seen) df.set(token, (df.get(token) ?? 0) + 1);
    docs.push({ title, description, body, length });
    totalLength += length;
  }
  return { docs, df, avgLength: entries.length ? totalLength / entries.length : 1, total: entries.length };
}

const K1 = 1.5;
const B = 0.75;

function termFrequency(doc: FieldedDoc, term: string): number {
  let count = 0;
  for (const token of doc.title) if (token === term) count += 3;
  for (const token of doc.description) if (token === term) count += 2;
  for (const token of doc.body) if (token === term) count += 1;
  return count;
}

/** BM25 over a fielded document (title/description/body weights). */
export function bm25Scores(index: SearchIndex, queryTokens: string[]): number[] {
  const scores = new Array<number>(index.total).fill(0);
  if (!queryTokens.length) return scores;
  for (let d = 0; d < index.total; d++) {
    const doc = index.docs[d];
    let score = 0;
    for (const term of queryTokens) {
      const tf = termFrequency(doc, term);
      if (!tf) continue;
      const df = index.df.get(term) ?? 0;
      const idf = Math.log(1 + (index.total - df + 0.5) / (df + 0.5));
      const denom = tf + K1 * (1 - B + (B * doc.length) / index.avgLength);
      score += idf * ((tf * (K1 + 1)) / denom);
    }
    scores[d] = score;
  }
  return scores;
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

export type RetrievalOptions = {
  query: string;
  entries: MindEntry[];
  index: SearchIndex;
  embeddings?: EmbeddingsData | null;
  queryVector?: number[] | null;
  currentPath?: string;
  /** Selected text on the page: a strong relevance signal. */
  selection?: string;
  /** Language of the visitor: same-language documents win, English is the fallback. */
  language?: string;
  /** Canonical page for the entity the question is about. */
  preferPath?: string | null;
  k?: number;
  /** Minimum normalised score to keep a candidate. */
  floor?: number;
};

export type RetrievalResult = {
  entries: ScoredEntry[];
  /** Diagnostics, never shown to visitors. */
  diagnostics: {
    queryTokens: string[];
    expanded: string[];
    considered: number;
    kept: number;
    semantic: boolean;
    sections: { term: string; weight: number }[];
  };
};

type SectionWeight = { term: string; weight: number };

function metadataBoost(entry: MindEntry, options: RetrievalOptions, query: string, tokens: string[]): { boost: number; reasons: SectionWeight[] } {
  let boost = 0;
  const reasons: SectionWeight[] = [];
  const path = options.currentPath?.replace(/\/$/, "") || "";
  const url = entry.url.replace(/\/$/, "") || "/";
  if (path && url === path) {
    boost += 0.22;
    reasons.push({ term: "current-page", weight: 0.22 });
  }
  if (options.preferPath) {
    const preferred = options.preferPath.replace(/\/$/, "") || "/";
    if (url === preferred) {
      boost += 2.2;
      reasons.push({ term: "canonical-entity", weight: 2.2 });
    }
  }
  // Language: an Italian question deserves the Italian page, not the German one.
  const entryLanguage = entry.language ?? "en";
  if (options.language) {
    if (entryLanguage === options.language) {
      boost += 0.5;
      reasons.push({ term: "language-match", weight: 0.5 });
    } else if (entryLanguage !== "en") {
      boost -= 0.7;
      reasons.push({ term: "language-mismatch", weight: -0.7 });
    }
  }
  if (options.selection) {
    const needle = options.selection.toLowerCase().slice(0, 60);
    if (needle.length > 12 && entry.content.toLowerCase().includes(needle)) {
      boost += 0.3;
      reasons.push({ term: "selection", weight: 0.3 });
    }
  }
  const lowerTitle = entry.title.toLowerCase();
  const lowerQuery = query.toLowerCase();
  if (lowerQuery.length > 4 && lowerTitle.includes(lowerQuery.slice(0, Math.min(28, lowerQuery.length)))) {
    boost += 0.25;
    reasons.push({ term: "title-phrase", weight: 0.25 });
  }
  for (const token of tokens) {
    if (lowerTitle.includes(token)) {
      boost += 0.08;
      reasons.push({ term: `title:${token}`, weight: 0.08 });
      break;
    }
  }
  // Entity questions ("who is Mattia Ciuni", "what is ToMinds") belong to the
  // pages about that entity, not to whichever essay mentions the word most.
  const entityTokens = tokens.filter((token) => ENTITY_TOKENS.has(token));
  if (entityTokens.length) {
    const docText = `${lowerTitle} ${entry.description.toLowerCase()}`;
    const hits = entityTokens.filter((token) => docText.includes(token)).length;
    if (hits) {
      boost += 0.45 * hits;
      reasons.push({ term: "entity", weight: 0.45 * hits });
    }
    // The canonical pages carry the biography and the product definition.
    const canonical = (entry.id ?? entry.url).replace(/^(de|fr|es|it|en)\//, "").replace(/\/$/, "");
    if (["about", "work", "work/tominds", "", "index", "home"].includes(canonical)) {
      boost += 0.3;
      reasons.push({ term: "canonical", weight: 0.3 });
    }
  }
  // Source authority: essays and dated notes outrank generic pages on equal footing.
  if (entry.type === "Thought") boost += 0.05;
  else if (entry.type === "Note") boost += 0.03;
  return { boost, reasons };
}

function rrf(rank: number): number {
  return 1 / (60 + rank);
}

export function retrieve(options: RetrievalOptions): RetrievalResult {
  const { entries, index, query, k = 4 } = options;
  const queryTokens = tokenize(query);
  const expanded = expandQuery(queryTokens);
  if (!expanded.length || !entries.length) {
    return {
      entries: [],
      diagnostics: { queryTokens, expanded, considered: 0, kept: 0, semantic: false, sections: [] },
    };
  }

  const lexical = bm25Scores(index, expanded);
  const maxLexical = Math.max(...lexical, 1e-9);

  let semantic: number[] | null = null;
  if (options.embeddings && options.queryVector && options.embeddings.embeddings.length === entries.length) {
    semantic = options.embeddings.embeddings.map((vector) => cosine(options.queryVector as number[], vector));
  }

  // Ranks for the fusion.
  const lexicalOrder = lexical
    .map((score, i) => ({ score, i }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  const semanticOrder = semantic
    ? semantic
        .map((score, i) => ({ score, i }))
        .filter((item) => item.score > 0.18)
        .sort((a, b) => b.score - a.score)
    : [];

  const fused = new Float64Array(entries.length);
  lexicalOrder.forEach((item, rank) => {
    fused[item.i] += rrf(rank + 1);
  });
  semanticOrder.forEach((item, rank) => {
    fused[item.i] += rrf(rank + 1);
  });

  // A quoted title is an explicit pointer: the document it names wins.
  const quoted = query.match(/["“”«»]([^"“”«»]{6,})["“”«»]/);
  const quotedTokens = quoted ? tokenize(quoted[1]).filter((token) => token.length > 2) : [];
  const titleMatches = (entry: MindEntry) => {
    if (!quotedTokens.length) return 0;
    const titleTokens = new Set(tokenize(entry.title));
    const hits = quotedTokens.filter((token) => titleTokens.has(token)).length;
    return hits / quotedTokens.length;
  };

  const results: ScoredEntry[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (fused[i] <= 0) continue;
    const entry = entries[i];
    const meta = metadataBoost(entry, options, query, expanded);
    const lexicalNorm = lexical[i] / maxLexical;
    const semanticScore = semantic ? semantic[i] : 0;
    // Coverage: how much of the question this document actually talks about.
    const docTokens = new Set([...index.docs[i].title, ...index.docs[i].description, ...index.docs[i].body]);
    const matched = queryTokens.filter((token) => docTokens.has(token)).length;
    const coverage = queryTokens.length ? matched / queryTokens.length : 0;
    const quotedBoost = titleMatches(entry) >= 0.7 ? 3 : 0;
    const score = fused[i] * 60 + meta.boost + lexicalNorm * 0.6 + semanticScore * 0.8 + coverage * 0.9 + quotedBoost;
    // Relevance gate: a document that shares almost nothing with the question
    // must not be presented as the answer.
    // Idf-weighted coverage: matching a rare word counts, matching "mattia" alone does not.
    let totalWeight = 0;
    let matchedWeight = 0;
    for (const token of queryTokens) {
      const df = index.df.get(token) ?? 0;
      const weight = Math.log(1 + (index.total - df + 0.5) / (df + 0.5));
      totalWeight += weight;
      if (docTokens.has(token)) matchedWeight += weight;
    }
    const weightedCoverage = totalWeight ? matchedWeight / totalWeight : 0;
    const semanticRelevant = semantic ? semanticScore >= 0.55 : false;
    const isPreferred = !!options.preferPath && (options.preferPath.replace(/\/$/, "") || "/") === (entry.url.replace(/\/$/, "") || "/");
    const informative =
      isPreferred ||
      (coverage >= 0.5 && weightedCoverage >= 0.45) ||
      (matched >= 2 && weightedCoverage >= 0.42) ||
      (semanticRelevant && weightedCoverage >= 0.3) ||
      (semanticRelevant && coverage >= 0.5);
    if (!informative && !(options.selection && score > 1)) continue;
    results.push({
      ...entry,
      score,
      bm25: lexicalNorm,
      semantic: semanticScore,
      coverage,
      reason: meta.reasons.map((r) => r.term).join(","),
    });
  }

  results.sort((a, b) => b.score - a.score);

  // Passage diversity: do not return three documents from the same URL family.
  const kept: ScoredEntry[] = [];
  const seenUrls = new Set<string>();
  for (const item of results) {
    const url = item.url.replace(/\/$/, "") || "/";
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    kept.push(item);
    if (kept.length >= k) break;
  }

  const floor = options.floor ?? 0.05;
  const filtered = kept.filter((item) => item.score >= floor);

  return {
    entries: filtered,
    diagnostics: {
      queryTokens,
      expanded,
      considered: entries.length,
      kept: filtered.length,
      semantic: !!semantic,
      sections: [],
    },
  };
}

/** Split a document into clean sentences for evidence selection. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"'«])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 24 && sentence.length < 400);
}

export type Evidence = {
  entry: MindEntry;
  sentence: string;
  score: number;
  /** Stable passage id: url#pN */
  passageId: string;
};

/**
 * Pick the sentences inside the retrieved documents that actually answer the
 * question, so the generator sees evidence instead of whole pages.
 */
export function selectEvidence(results: ScoredEntry[], query: string, maxSentences = 5): Evidence[] {
  const tokens = expandQuery(tokenize(query));
  const tokenSet = new Set(tokens);
  const evidence: Evidence[] = [];
  // Only documents close to the best one may contribute evidence: a weak fifth
  // document must never outrank the passage that actually answers.
  const ceiling = results.length ? results[0].score : 0;
  const pool = results.filter((entry) => entry.score >= ceiling * 0.8);
  for (const entry of pool) {
    const titleKey = stripDiacritics((entry.title ?? "").toLowerCase()).replace(/\s+/g, " ").trim();
    const sentences = splitSentences(entry.content).filter((sentence) => {
      // A document often opens with its own title: that is not an answer.
      const key = stripDiacritics(sentence.toLowerCase()).replace(/\s+/g, " ").trim();
      if (!key) return false;
      if (key === titleKey) return false;
      if (titleKey.length > 12 && key.startsWith(titleKey)) return false;
      // Index metadata is not prose: it cannot be part of an answer.
      if (/^\s*(url|type|published|date)\s*:/i.test(sentence)) return false;
      if (/https?:\/\//.test(sentence) && sentence.length < 180) return false;
      if (/^(uRL|URL)\b/.test(sentence)) return false;
      return true;
    });
    if (!sentences.length && entry.description) sentences.push(entry.description);
    // The canonical page for an entity carries the answer in its own summary.
    if (entry.reason?.includes("canonical-entity") && entry.description && entry.description.length > 30) {
      sentences.unshift(entry.description);
    }
    // A question that quotes a title ("what is the main point of the piece X")
    // is asking for the document's own summary: start from its description.
    const titleTokens = tokenize(entry.title).filter((token) => token.length > 3);
    const titleMatch = titleTokens.length > 0 ? titleTokens.filter((token) => tokenSet.has(token)).length / titleTokens.length : 0;
    if (titleMatch >= 0.5 && entry.description && entry.description.length > 30) {
      sentences.unshift(entry.description);
    }
    const scored = sentences.map((sentence, position) => {
      const sentenceTokens = tokenize(sentence);
      let hits = 0;
      for (const token of sentenceTokens) if (tokenSet.has(token)) hits += 1;
      const coverage = hits / Math.max(1, tokenSet.size);
      const positionBoost = position === 0 ? 0.16 : position === 1 ? 0.08 : 0;
      const titleHit = tokenize(entry.title).some((token) => tokenSet.has(token)) ? 0.08 : 0;
      const noise = /^(read more|share|subscribe|sign up|cookie|privacy policy)/i.test(sentence) ? -0.4 : 0;
      // A sentence from a weaker document must never outrank the passage that
      // actually matched: weight the sentence score by the document score.
      const documentWeight = ceiling > 0 ? Math.max(0.4, entry.score / ceiling) : 1;
      return { sentence, score: (coverage * 1.2 + positionBoost + titleHit + noise) * documentWeight, position };
    });
    scored.sort((a, b) => b.score - a.score || a.position - b.position);
    const picked = scored.slice(0, 2).filter((item) => item.score > 0.12);
    picked.forEach((item, index) => {
      evidence.push({
        entry,
        sentence: item.sentence,
        score: item.score + entry.score * 0.35,
        passageId: `${entry.url.replace(/\/$/, "") || "/"}#p${index + 1}`,
      });
    });
  }
  evidence.sort((a, b) => b.score - a.score);
  // De-duplicate near-identical sentences across documents.
  const unique: Evidence[] = [];
  for (const item of evidence) {
    const fingerprint = stripDiacritics(item.sentence.toLowerCase()).slice(0, 80);
    if (unique.some((other) => stripDiacritics(other.sentence.toLowerCase()).slice(0, 80) === fingerprint)) continue;
    unique.push(item);
    if (unique.length >= maxSentences) break;
  }
  return unique;
}
