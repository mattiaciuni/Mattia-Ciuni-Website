/**
 * Shared generative-dots language for the Open Graph engine, article covers,
 * editorial illustrations and the live website background.
 *
 * Pure math only: no DOM, no React, no dependencies. Node (image generation)
 * and the browser (Canvas 2D) import the exact same field functions, palette
 * and concept selection, so the whole identity speaks one visual language.
 *
 * Visual rules (founder-approved, 27 December 2026):
 * - thousands of small separate square microdots on an invisible grid
 * - no lines, no grids drawn, no trails, no glow, no solid gradients
 * - optical gradients come from dot size, density, opacity and palette mixing
 * - artwork palette: Ice #E6F5FF, Heaven #8FCDF4, Sky #69B8ED,
 *   Azure #398ED5, Deep #0877D8 only. No pure white or black particles.
 */

export const DOT_PALETTE = {
  ice: "#E6F5FF",
  heaven: "#8FCDF4",
  sky: "#69B8ED",
  azure: "#398ED5",
  deep: "#0877D8",
} as const;

export type DotConcept =
  | "convergence"
  | "fragmentation"
  | "emergence"
  | "distribution"
  | "exchange"
  | "cooperation"
  | "collective"
  | "wave"
  | "network"
  | "flow"
  | "hierarchy"
  | "fracture";

export const DOT_CONCEPTS: DotConcept[] = [
  "convergence",
  "fragmentation",
  "emergence",
  "distribution",
  "exchange",
  "cooperation",
  "collective",
  "wave",
  "network",
  "flow",
  "hierarchy",
  "fracture",
];

export type DotMode = "light" | "dark";
export type DotVariant = "og" | "cover" | "illustration";

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Smooth 0..1 ramp between edges. */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** FNV-1a string hash -> unsigned 32-bit integer. */
export function hashString(text: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

/** Deterministic PRNG for jitter, blobs and composition parameters. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ridge(distance: number, width: number): number {
  const q = distance / width;
  return Math.exp(-q * q);
}

type ConceptParams = {
  ph: number;
  p2: number;
  blobs: { cx: number; cy: number; r: number }[];
};

function conceptParams(seed: number): ConceptParams {
  const rnd = mulberry32(seed);
  const blobs = Array.from({ length: 7 }, (_, i) => ({
    cx: (i + 0.5) / 7 + (rnd() - 0.5) * 0.1,
    cy: 0.58 + rnd() * 0.34,
    r: rnd(),
  }));
  return {
    ph: (seed % 997) * 0.0137,
    p2: (seed % 991) * 0.0173,
    blobs,
  };
}

export type FieldPoint = {
  /** 0..1 density / presence. */
  intensity: number;
  /** 0..1 palette position: 0 light Heaven, 1 Deep Blue. */
  heat: number;
};

const FALLBACK_CONCEPT: DotConcept = "collective";

/**
 * The single field evaluator. u and v are normalised canvas coordinates
 * (0..1, y down); t is slow time in seconds; seed fixes the composition.
 */
export function dotFieldPoint(
  concept: DotConcept,
  u: number,
  v: number,
  t: number,
  seed: number,
): FieldPoint {
  const { ph, p2, blobs } = conceptParams(seed);

  switch (concept) {
    case "convergence": {
      const d = Math.hypot((u - 0.5) * 1.35, v - 1.0);
      const main = ridge(d, 0.52);
      const angle = Math.atan2(v - 0.92, u - 0.5);
      const streams = 0.5 + 0.5 * Math.sin(angle * 7 + d * 14 + ph + t * 0.4);
      return {
        intensity: clamp01(main * (0.3 + 0.8 * streams)),
        heat: clamp01(0.85 - d * 0.7 + 0.15 * streams),
      };
    }
    case "fragmentation": {
      const q =
        Math.sin(u * 13 + ph + t * 0.3) * Math.sin(v * 16 + ph * 1.3 - t * 0.25) +
        0.5 * Math.sin(u * 29 - ph + v * 3);
      const shard = smoothstep(-0.15, 0.35, q);
      const base = 0.55 + 0.45 * Math.sin(u * 7 + v * 5 + ph * 2);
      return {
        intensity: clamp01(shard * base * 1.15),
        heat: clamp01(u * 0.75 + shard * 0.3),
      };
    }
    case "emergence": {
      const col = 0.5 + 0.5 * Math.sin(u * 23 + ph + 1.4 * Math.sin(u * 5 - p2));
      const top = 0.28 + 0.36 * col + 0.05 * Math.sin(u * 8 + ph + t * 0.3);
      const d = v - (1 - top);
      const band = ridge(d, 0.14) + 0.45 * ridge(d - 0.2, 0.2);
      return {
        intensity: clamp01(band * (0.5 + 0.5 * col)),
        heat: clamp01(0.22 + col * 0.62 + v * 0.22),
      };
    }
    case "distribution": {
      let sum = 0;
      let heat = 0;
      for (let i = 0; i < blobs.length; i++) {
        const blob = blobs[i];
        const dy = v - (blob.cy + 0.05 * Math.sin(u * 9 + blob.r * 6 + ph + t * 0.25));
        const d = Math.hypot((u - blob.cx) * 1.9, dy);
        const w = ridge(d, 0.16);
        sum += w;
        heat += w * (0.2 + blob.r * 0.7);
      }
      return {
        intensity: clamp01(sum * 0.85),
        heat: clamp01(sum > 0 ? 0.15 + (heat / sum) * 0.75 : 0.4),
      };
    }
    case "exchange": {
      const dL = Math.hypot((u - 0.16) * 1.5, v - 0.86);
      const dR = Math.hypot((u - 0.84) * 1.5, v - 0.82);
      const d = Math.min(dL, dR);
      const ring = ridge(Math.sin(d * 19 - t * 0.55 + ph), 0.55);
      const ripple = 0.5 + 0.5 * Math.sin(d * 30 + ph - t * 0.8);
      const bridge = ridge(v - (0.87 + 0.06 * Math.sin(u * 8 + ph)), 0.09) * ridge(u - 0.5, 0.34);
      return {
        intensity: clamp01(0.55 * ring * (0.55 + 0.45 * ripple) + 0.55 * bridge),
        heat: clamp01(0.15 + 0.7 * (0.5 + 0.5 * Math.sin(u * 6 + ph + t * 0.2))),
      };
    }
    case "cooperation": {
      const centers = [
        [0.2, 0.84],
        [0.5, 0.74],
        [0.8, 0.86],
      ] as const;
      let overlap = 0;
      let waveSum = 0;
      for (let i = 0; i < centers.length; i++) {
        const d = Math.hypot((u - centers[i][0]) * 1.2, v - centers[i][1]);
        overlap += ridge(d, 0.3);
        waveSum += 0.5 + 0.5 * Math.sin(d * 24 + ph + i * 1.3 - t * 0.45);
      }
      const avgWave = waveSum / centers.length;
      return {
        intensity: clamp01((0.3 + 0.7 * avgWave) * Math.min(1.25, overlap * 1.35)),
        heat: clamp01(0.28 + 0.45 * avgWave + 0.25 * v),
      };
    }
    case "wave": {
      const center =
        0.68 +
        0.14 * Math.sin(u * Math.PI * 2 + ph + t * 0.2) +
        0.06 * Math.sin(u * Math.PI * 5 - ph * 1.4);
      const band = ridge(v - center, 0.18) + 0.45 * ridge(v - center + 0.22, 0.24);
      const grain = 0.5 + 0.5 * Math.sin(u * 17 + ph) * Math.sin(v * 21 - p2);
      return {
        intensity: clamp01(band * (0.6 + 0.4 * grain)),
        heat: clamp01(0.3 + 0.4 * (1 - v) + 0.3 * grain),
      };
    }
    case "network": {
      // Nodes clustered at intersections, density concentrated at junctions.
      const gx = Math.sin(u * 11 + ph) * Math.sin(v * 13 - p2);
      const gy = Math.sin(u * 7 - ph * 1.3) * Math.sin(v * 9 + p2);
      const node = smoothstep(0.35, 0.85, Math.abs(gx * gy));
      const spine = ridge(Math.abs(Math.sin(u * 3 + v * 4 + ph)), 0.35);
      const intensity = clamp01(node * 0.7 + spine * 0.35);
      return { intensity, heat: clamp01(0.4 + node * 0.5) };
    }
    case "flow": {
      // Directional streams moving across the canvas, like economic flow.
      const stream = 0.5 + 0.5 * Math.sin(u * 6 - v * 4 + ph + t * 0.35);
      const band = ridge(stream - 0.5, 0.18);
      const ripple = 0.6 + 0.4 * Math.sin(u * 14 + v * 3 - ph * 2 + t * 0.2);
      return {
        intensity: clamp01(band * ripple),
        heat: clamp01(0.25 + stream * 0.6),
      };
    }
    case "hierarchy": {
      // Tiered bands: dense base, sparse apex.
      const tier = Math.floor(v * 4);
      const base = 0.3 + 0.25 * (4 - tier);
      const col = 0.5 + 0.5 * Math.sin(u * (8 + tier * 3) + ph + tier * 1.1);
      const band = ridge(v - (0.25 * tier + 0.1), 0.12);
      return {
        intensity: clamp01(base * col * (0.5 + 0.5 * band)),
        heat: clamp01(0.2 + tier * 0.15 + col * 0.4),
      };
    }
    case "fracture": {
      // Broken shards: high contrast, sharp edges.
      const q = Math.sin(u * 19 + ph) * Math.cos(v * 23 - p2) + 0.5 * Math.sin(u * 5 - v * 7 + ph * 2);
      const shard = smoothstep(0.1, 0.45, Math.abs(q));
      const base = 0.45 + 0.55 * Math.sin(u * 9 + v * 6 + ph);
      return {
        intensity: clamp01(shard * base),
        heat: clamp01(0.35 + shard * 0.55),
      };
    }
    case "collective":
    default: {
      const center =
        0.72 +
        0.12 * Math.sin(u * 6.5 + ph + t * 0.3) +
        0.06 * Math.sin(u * 13 - ph);
      const base = ridge(v - center, 0.2);
      const clusters =
        0.5 + 0.5 * Math.sin(u * 17 + ph + t * 0.2) * Math.sin(v * 21 - p2 - t * 0.2);
      return {
        intensity: clamp01(base * (0.5 + 0.5 * clusters)),
        heat: clamp01(0.28 + 0.55 * clusters + 0.2 * (1 - v)),
      };
    }
  }
}

/** Deterministic concept chosen from the article's own words. */
type ConceptScore = { concept: DotConcept; score: number };

/**
 * Derive a concept from the article's actual words. Scores every concept by
 * weighted keyword matches. Title and headings carry more weight than body so
 * the concept reflects the article's specific focus, not its broad theme.
 */
export function conceptFromText(text: string): DotConcept {
  // Split into title / headings / body by convention: callers pass a single
  // string; we weight the whole text but boost distinctive leading words.
  const lower = text.toLowerCase();
  const scores: ConceptScore[] = DOT_CONCEPTS.map((concept) => ({ concept, score: 0 }));
  const add = (concept: DotConcept, weight: number, re: RegExp, source = lower) => {
    const m = source.match(re);
    if (m) {
      const entry = scores.find((s) => s.concept === concept);
      if (entry) entry.score += weight * (m.length || 1);
    }
  };

  // Economic / transactional themes (strong signals only).
  add("exchange", 4, /payment|wallet|checkout|credit card|budget|merchant|transaction|refund|idempotent|price\b/g);
  // Permission / control / security themes.
  add("fragmentation", 4, /security|audit|revocation|permission|policy|authoriz|mandate|guardrail|least privilege/g);
  // People / teams / hiring themes.
  add("cooperation", 4, /co-founder|hiring|interview|welcome .* team|founding engineer|partner/g);
  // Infrastructure / deterministic systems.
  add("convergence", 4, /infrastructure|protocol|ledger|deterministic|architecture|platform/g);
  // Future / building / emergence.
  add("emergence", 4, /why i'?m building|future of|becoming|emerge|rise of/g);
  // Mind / context / memory (specific to ToMinds/Know).
  add("collective", 4, /know computer|personal context|memory layer|intelligences? converg|collective/g);
  // Distribution / reach / scale.
  add("distribution", 4, /everywhere|supply|edge computing|at scale/g);
  // Networked relationships / connections.
  add("network", 4, /network|intelligences? connect|interview series|founding team/g);
  // Directional flow / processes / pipelines.
  add("flow", 3, /pipeline|sequence|journey|checkout flow|money flow/g);
  // Layered / tiered structure.
  add("hierarchy", 3, /layer|tier|stack|levels? of/g);
  // Breakage / failure / disruption.
  add("fracture", 3, /breaks?|fails?|wrong|disrupt|problem with/g);
  // Temporal / wave.
  add("wave", 2, /wave|signal|pulse|time/g);

  // Title boost: first 12 words carry 2× weight to differentiate articles
  // that share broad themes (e.g. several payment articles).
  const titleFirst = lower.split(/\s+/).slice(0, 12).join(" ");
  const boost = 2;
  const addBoost = (concept: DotConcept, weight: number, re: RegExp) => {
    const m = titleFirst.match(re);
    if (m) {
      const entry = scores.find((s) => s.concept === concept);
      if (entry) entry.score += weight * boost * (m.length || 1);
    }
  };
  addBoost("exchange", 4, /payment|wallet|checkout|credit card|budget|merchant|transaction|refund|idempotent|price\b/g);
  addBoost("fragmentation", 4, /security|audit|revocation|permission|policy|authoriz|mandate|guardrail|least privilege/g);
  addBoost("cooperation", 4, /co-founder|hiring|interview|welcome .* team|founding engineer|partner/g);
  addBoost("convergence", 4, /infrastructure|protocol|ledger|deterministic|architecture|platform/g);
  addBoost("emergence", 4, /why i'?m building|future of|becoming|emerge|rise of/g);
  addBoost("collective", 4, /know computer|personal context|memory layer|intelligences? converg|collective/g);
  addBoost("distribution", 4, /everywhere|supply|edge computing|at scale/g);
  addBoost("network", 4, /network|intelligences? connect|interview series|founding team/g);
  addBoost("flow", 3, /pipeline|sequence|journey|checkout flow|money flow/g);
  addBoost("hierarchy", 3, /layer|tier|stack|levels? of/g);
  addBoost("fracture", 3, /breaks?|fails?|wrong|disrupt|problem with/g);
  addBoost("wave", 2, /wave|signal|pulse|time/g);

  // Sort by score desc, then by hash of text+concept for deterministic tie-break.
  scores.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return hashString(text + a.concept) - hashString(text + b.concept);
  });

  const top = scores[0];
  if (!top || top.score === 0) {
    return DOT_CONCEPTS[hashString(text) % DOT_CONCEPTS.length] ?? FALLBACK_CONCEPT;
  }
  // If the top score is shared by several concepts, pick among them by hash so
  // unrelated articles diverge even when they share a theme.
  const maxScore = top.score;
  // For weak signals, blend the top 3 concepts by hash to keep variety.
  if (maxScore < 6) {
    const top3 = scores.slice(0, 3).map((s) => s.concept);
    return top3[hashString(text) % top3.length] ?? FALLBACK_CONCEPT;
  }
  const candidates = scores.filter((s) => s.score === maxScore).map((s) => s.concept);
  if (candidates.length > 1) {
    return candidates[hashString(text) % candidates.length] ?? FALLBACK_CONCEPT;
  }
  return top.concept;
}

export const OG_CTAS = [
  "Read the manifesto ↗",
  "Explore the idea ↗",
  "Read the essay ↗",
  "See what's changing ↗",
  "Read the full analysis ↗",
  "Discover the thesis ↗",
  "Rethink the future ↗",
] as const;

export type OgCta = (typeof OG_CTAS)[number];

/**
 * Context-specific CTA. Different article families get different verbs, and
 * within a family the slug hash picks among the fitting options so the whole
 * library never repeats one line everywhere.
 */
export function pickCta(text: string): OgCta {
  const lower = text.toLowerCase();
  const h = hashString(text);
  if (/manifesto|tominds/.test(lower)) {
    return h % 2 === 0 ? "Read the manifesto ↗" : "Discover the thesis ↗";
  }
  if (/future of work|amplif|replace|human|work\b|minds/.test(lower)) {
    return h % 2 === 0 ? "Rethink the future ↗" : "Discover the thesis ↗";
  }
  if (/invest|capital|market|trillion|econom|paid|value|who gets/.test(lower)) {
    return h % 2 === 0 ? "See what's changing ↗" : "Read the full analysis ↗";
  }
  if (/founder|pitch|startup|feature|company|co-founder/.test(lower)) {
    return h % 2 === 0 ? "Read the full analysis ↗" : "Explore the idea ↗";
  }
  if (/money|payment|wallet|checkout|agent|authoriz|policy|security|audit|mandate|budget|revocation/.test(lower)) {
    return h % 3 === 0 ? "Read the full analysis ↗" : h % 3 === 1 ? "Explore the idea ↗" : "Read the essay ↗";
  }
  const rest = ["Explore the idea ↗", "Read the essay ↗", "Discover the thesis ↗", "See what's changing ↗", "Read the full analysis ↗"] as const;
  return rest[h % rest.length];
}

const RGB_STOPS: Record<DotMode, [number, number, number][]> = {
  // Continuous interpolation across all five approved Heaven Blue colours:
  // Ice #E6F5FF -> Heaven #8FCDF4 -> Sky #69B8ED -> Azure #398ED5 -> Deep #0877D8.
  light: [
    [230, 245, 255],
    [143, 205, 244],
    [105, 184, 237],
    [57, 142, 213],
    [8, 119, 216],
  ],
  // Dark mode repeats the same five stops reversed so Deep anchors the shadows
  // and Ice gives the brightest highlights on the near-black background.
  dark: [
    [8, 119, 216],
    [57, 142, 213],
    [105, 184, 237],
    [143, 205, 244],
    [230, 245, 255],
  ],
};

/** Palette colour for a heat value (0..1). */
export function dotColorRgb(heat: number, mode: DotMode = "light"): [number, number, number] {
  const stops = RGB_STOPS[mode];
  const h = clamp01(heat) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(h));
  const f = h - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

export function dotColorCss(heat: number, mode: DotMode = "light", alpha = 1): string {
  const [r, g, b] = dotColorRgb(heat, mode);
  return `rgba(${r},${g},${b},${alpha})`;
}

export type OgDot = {
  x: number;
  y: number;
  size: number;
  alpha: number;
  heat: number;
};

export type DotLayout = "identity" | "mirror-x" | "mirror-y" | "swap" | "rotate-180";

export type BuildDotsOptions = {
  width: number;
  height: number;
  seed: number;
  concept: DotConcept;
  variant?: DotVariant;
  cell?: number;
  time?: number;
  layout?: DotLayout;
  densityScale?: number;
};

/**
 * Shared envelope composer. Keeps the centre readable for OG cards, and lets
 * covers / illustrations breathe a little further into the canvas.
 */
export function buildDots({
  width,
  height,
  seed,
  concept,
  variant = "og",
  cell,
  time = 0,
  layout = "identity",
  densityScale = 1,
}: BuildDotsOptions): OgDot[] {
  const grid = cell ?? (variant === "illustration" ? 12 : variant === "cover" ? 11 : 11);
  const cols = Math.ceil(width / grid);
  const rows = Math.ceil(height / grid);
  const dots: OgDot[] = [];
  const rich = variant !== "og";

  for (let row = 0; row < rows; row++) {
    const v = (row + 0.5) / rows;
    for (let col = 0; col < cols; col++) {
      const u = (col + 0.5) / cols;
      const edge = Math.min(u, 1 - u);

      // Layout transform applied to the field input coordinates only, so the
      // spatial envelope (where dots may appear) stays stable while the pattern
      // inside varies per article.
      let fu = u;
      let fv = v;
      switch (layout) {
        case "mirror-x": fu = 1 - u; break;
        case "mirror-y": fv = 1 - v; break;
        case "swap": { const tmp = fu; fu = fv; fv = tmp; break; }
        case "rotate-180": { fu = 1 - u; fv = 1 - v; break; }
        default: break;
      }

      let envelope: number;
      if (rich) {
        const bottom = smoothstep(0.3, 0.96, v) * 1.05;
        const sides = smoothstep(0.34, 0, edge) * smoothstep(0.02, 0.42, v);
        const top = smoothstep(0.2, 0, edge) * smoothstep(0.24, 0, v) * 0.45;
        // Gentle central breathing room for the illustration's focal area.
        const fade = 0.55 + 0.45 * smoothstep(0.02, 0.3, edge || (v > 0.78 ? 0.3 : 0));
        envelope = Math.max(bottom, sides, top) * fade;
      } else {
        const bottom = smoothstep(0.52, 0.99, v);
        const sides = smoothstep(0.25, 0, edge) * smoothstep(0.1, 0.5, v);
        const top = smoothstep(0.16, 0, edge) * smoothstep(0.24, 0, v) * 0.4;
        // Keep the text column clear above the footer wave.
        const columnFade = 0.08 + 0.92 * smoothstep(0.07, 0.2, edge);
        const bottomUnlock = smoothstep(0.82, 0.96, v);
        const fade = columnFade + (1 - columnFade) * bottomUnlock;
        envelope = Math.max(bottom, sides, top) * fade;
      }

      if (envelope < 0.035) continue;
      const field = dotFieldPoint(concept, fu, fv, time, seed);
      const raw = envelope * densityScale * (0.3 + 0.95 * field.intensity);
      if (raw < 0.055) continue;
      const intensity = clamp01(raw);
      const size = grid * (0.13 + 0.44 * intensity);
      if (size < 1.1) continue;
      const alpha = clamp01(0.28 + 0.62 * intensity);
      const heat = clamp01(0.12 + field.heat * 0.72 + (intensity - 0.45) * 0.3);
      dots.push({
        x: Math.round((col + 0.5) * grid * 10) / 10,
        y: Math.round((row + 0.5) * grid * 10) / 10,
        size: Math.round(size * 10) / 10,
        alpha: Math.round(alpha * 100) / 100,
        heat: Math.round(heat * 100) / 100,
      });
    }
  }
  return dots;
}

/** Deterministic seed for a route or article. */
export function seedFor(key: string): number {
  return hashString(key) % 100000;
}
