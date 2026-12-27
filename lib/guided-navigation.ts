import type { UnderlineRect } from "@/components/MindCursor";

/**
 * Guided navigation helpers for the Living Mind.
 *
 * Everything here is local and validated: the Mind may only move to paths on
 * this origin that exist in the local knowledge index, and it may only
 * highlight text that is actually present in the current document.
 */

const BLOCKED_PREFIXES = ["/admin", "/api", "/nda", "/link"];
const ALLOWED_SCHEME = /^(https?:)?\/\//i;

export type MindAction =
  | { kind: "navigate"; url: string }
  | { kind: "highlight"; passage: string }
  | { kind: "none" };

/** Normalise and validate a navigation target against the local index. */
export function validateTarget(raw: string, known: string[]): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (/^javascript:|^data:|^vbscript:/i.test(value)) return null;
  let path = value;
  if (ALLOWED_SCHEME.test(value)) {
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin) return null;
      path = url.pathname + url.search + url.hash;
    } catch {
      return null;
    }
  }
  if (!path.startsWith("/")) return null;
  if (BLOCKED_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;
  const normalised = path.replace(/\/+$/, "") || "/";
  if (known.length) {
    const hit = known.some((entry) => {
      const clean = entry.replace(/\/+$/, "") || "/";
      return clean === normalised || clean.startsWith(normalised + "/");
    });
    if (!hit) return null;
  }
  return path;
}

/**
 * Candidate needles, from the full passage down to a short phrase, so a
 * passage copied out of the knowledge index can still be found on the page.
 */
function passageCandidates(passage: string): string[] {
  const clean = passage.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Knowledge entries carry a "Title | body" shape, so each segment is tried too.
  const segments = [clean, ...clean.split(/\s*[|·]\s*/)];
  const out: string[] = [];
  for (const segment of segments) {
    const text = segment.trim();
    if (!text) continue;
    const words = text.split(" ");
    out.push(text);
    const sentence = text.split(/(?<=[.!?])\s/)[0];
    if (sentence && sentence !== text) out.push(sentence);
    for (const count of [14, 10, 7, 5]) {
      if (words.length > count) out.push(words.slice(0, count).join(" "));
    }
  }
  const seen = new Set<string>();
  return out
    .map((value) => value.toLowerCase())
    .filter((value) => value.length >= 16 && !seen.has(value) && seen.add(value));
}

const LEAF_BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, blockquote, figcaption, dd, td, em, strong";

/** Text nodes inside an element, in document order. */
function textNodesOf(element: Element): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest("[data-mind-root], [data-mind-bubbles]")) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

/** Build a range for the needle inside one element, even across nested spans. */
function rangeInElement(element: Element, needle: string): Range | null {
  const nodes = textNodesOf(element);
  if (!nodes.length) return null;
  const combined = nodes.map((node) => node.textContent ?? "").join("");
  const start = combined.toLowerCase().indexOf(needle);
  if (start < 0) return null;
  const end = start + needle.length;
  let offset = 0;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;
  for (const node of nodes) {
    const length = node.textContent?.length ?? 0;
    if (!startNode && start < offset + length) {
      startNode = node;
      startOffset = start - offset;
    }
    if (!endNode && end <= offset + length) {
      endNode = node;
      endOffset = end - offset;
    }
    offset += length;
  }
  if (!startNode || !endNode) return null;
  const range = document.createRange();
  range.setStart(startNode, Math.max(0, startOffset));
  range.setEnd(endNode, Math.max(0, endOffset));
  return range;
}

/** Find the first block containing the passage and build its range. */
function findRange(needle: string): Range | null {
  const blocks = Array.from(document.querySelectorAll(LEAF_BLOCKS)).filter((block) => {
    // Never point at navigation furniture: the passage must live in the content.
    return !block.closest("header, nav, footer, aside, [data-mind-root], [data-mind-bubbles]");
  });
  // Body copy first, then everything else (headings, captions, table cells).
  const body = blocks.filter((block) => /^(P|LI|BLOCKQUOTE|DD|FIGCAPTION)$/.test(block.tagName));
  const rest = blocks.filter((block) => !body.includes(block));
  for (const block of [...body, ...rest]) {
    const range = rangeInElement(block, needle);
    if (range) return range;
  }
  return null;
}

/** Find the first block containing the passage and its client rects. */
export function locatePassage(passage: string): { rects: UnderlineRect[]; anchor: UnderlineRect } | null {
  if (!passage || typeof document === "undefined") return null;
  let range: Range | null = null;
  for (const candidate of passageCandidates(passage)) {
    range = findRange(candidate);
    if (range) break;
  }
  if (!range) return null;

  const rects = Array.from(range.getClientRects())
    .filter((r) => r.width > 2 && r.height > 2)
    .map((r) => ({ x: r.left, y: r.top, width: r.width, height: r.height }));
  if (!rects.length) return null;

  // Also register a native CSS highlight when the browser supports it.
  try {
    const win = window as unknown as { Highlight?: new (r: Range) => unknown };
    const highlights = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    if (win.Highlight && highlights) {
      highlights.set("mind-highlight", new win.Highlight(range));
    }
  } catch {
    // Non fatal: the underline overlay already marks the passage.
  }

  const anchor = rects[rects.length - 1];
  return { rects, anchor: { x: anchor.x + anchor.width, y: anchor.y + anchor.height, width: 0, height: 0 } };
}

export function clearPassageHighlight() {
  try {
    const highlights = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    highlights?.delete("mind-highlight");
  } catch {
    // ignore
  }
}

/** Recompute the underline rects of an already located passage on scroll. */
export function rectsForPassage(passage: string): UnderlineRect[] {
  const found = locatePassage(passage);
  return found?.rects ?? [];
}
