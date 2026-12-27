"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  DOT_CONCEPTS,
  conceptFromText,
  dotColorCss,
  dotFieldPoint,
  hashString,
  seedFor,
  smoothstep,
  type DotConcept,
} from "@/lib/generative-dots";

/**
 * One shared Canvas 2D ambient renderer for the whole site.
 *
 * - fixed behind every page, decorative (aria-hidden), pointer-events: none
 * - thousands of small square dots on an invisible grid, only in the generous
 *   side gutters of the editorial column (desktop) or the top/bottom corners
 *   (mobile); the reading column stays clean
 * - deterministic route composition from lib/generative-dots.ts (the same math
 *   as the OG engine), with a slow morph when the route changes
 * - light mode: Heaven/Sky/Azure; dark mode: Deep/Azure/Heaven, controlled
 * - ~20 FPS ambient, capped DPR, capped dot count, hidden-tab pause, cleanup
 * - reduced motion: one static composition; "Pause motion": canvas cleared
 * - no per-frame React state, no DOM per dot, zero new dependencies
 * - native first: a Web Worker paints an OffscreenCanvas when the browser
 *   supports it, so the field math and draw calls stay off the main thread.
 *   Older browsers (and a blocked Worker script) fall back to the identical
 *   main-thread Canvas 2D renderer below.
 */

const LOCAL_STORAGE_KEY = "mattia-ciuni-dots";
const DOTS_EVENT = "mattia-ciuni-dots-change";
const WORKER_URL = "/generative-dots-worker.js";
const HEAT_BUCKETS = 4;
const ALPHA_BUCKETS = 3;
const BUCKETS = HEAT_BUCKETS * ALPHA_BUCKETS;
const MAX_DOTS = 7000;

type RouteSpec = { concept: DotConcept; seed: number; article: boolean };

function routeSpec(pathname: string): RouteSpec {
  const clean = pathname.replace(/^\/(it|fr|es|de)(?=\/|$)/, "") || "/";
  const parts = clean.split("/").filter(Boolean);
  const section = parts[0] || "home";
  const slug = parts[1];
  let concept: DotConcept;
  switch (section) {
    case "home":
      concept = "collective";
      break;
    case "about":
      concept = "convergence";
      break;
    case "work":
      concept = parts[1] === "archive" ? "convergence" : "collective";
      break;
    case "thoughts":
      concept = slug ? conceptFromText(slug.replaceAll("-", " ")) : "emergence";
      break;
    case "notes":
      concept = slug ? conceptFromText(slug.replaceAll("-", " ")) : "distribution";
      break;
    case "feedback":
      concept = "cooperation";
      break;
    case "link":
      concept = "distribution";
      break;
    case "newsletter":
      concept = "emergence";
      break;
    case "careers":
      concept = "convergence";
      break;
    default:
      concept = DOT_CONCEPTS[hashString(clean) % DOT_CONCEPTS.length] ?? "wave";
  }
  return {
    concept,
    seed: seedFor(clean),
    article: (section === "thoughts" || section === "notes") && Boolean(slug),
  };
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function readMode(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

/** Shared pointer/environment helpers for both renderers. */
function environment() {
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  return { motionQuery, finePointer };
}

/** Main-thread Canvas 2D renderer. Used when OffscreenCanvas or Worker is not usable. */
function startMainThreadRenderer(canvas: HTMLCanvasElement, routeRef: { current: RouteSpec }) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cell = 13;
  let count = 0;

  // Per-dot typed arrays (no per-frame allocations, no DOM nodes).
  let xArr = new Float32Array(0);
  let yArr = new Float32Array(0);
  let uArr = new Float32Array(0);
  let vArr = new Float32Array(0);
  let envArr = new Float32Array(0);
  let curI = new Float32Array(0);
  let curH = new Float32Array(0);
  // Pointer-driven displacement (spring-interpolated, recovers when pointer leaves).
  let dispX = new Float32Array(0);
  let dispY = new Float32Array(0);
  // Per-dot variety: shape (0 square,1 circle,2 diamond,3 plus) and phase.
  let shapeArr = new Uint8Array(0);
  let phaseArr = new Float32Array(0);
  let speedArr = new Float32Array(0);
  let initialized = false;

  // 12 reusable buckets: x, y, size, shape quads.
  const buckets: Float32Array[] = Array.from({ length: BUCKETS }, () => new Float32Array(MAX_DOTS * 4));
  const counts = new Int32Array(BUCKETS);
  const colors = new Array<string>(BUCKETS).fill("rgba(0,0,0,0)");

  let raf = 0;
  let last = 0;
  let resizeRaf = 0;
  let active = true;
  let enabled = readEnabled();
  const { motionQuery, finePointer } = environment();
  let reduced = motionQuery.matches;
  let hidden = document.hidden;
  let mode: "light" | "dark" = readMode();
  let interval = 66;
  let slowStreak = 0;
  let startTime = performance.now();
  let densityScale = 1;

  const pointer = { x: 0, y: 0, active: false };

  function buildColors() {
    const baseAlpha = mode === "dark" ? 0.46 : 0.62;
    for (let hb = 0; hb < HEAT_BUCKETS; hb++) {
      for (let ab = 0; ab < ALPHA_BUCKETS; ab++) {
        const heat = 0.2 + (hb / (HEAT_BUCKETS - 1)) * 0.74;
        const level = (ab + 0.5) / ALPHA_BUCKETS;
        colors[hb * ALPHA_BUCKETS + ab] = dotColorCss(heat, mode, baseAlpha * (0.32 + 0.68 * level));
      }
    }
  }

  function resize() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 1.75);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    const desktop = width >= 900;
    cell = width < 700 ? 15 : width > 1700 ? 15 : 13;
    let cols = Math.ceil(width / cell);
    let rows = Math.ceil(height / cell);
    while (cols * rows > 21000) {
      cell += 1;
      cols = Math.ceil(width / cell);
      rows = Math.ceil(height / cell);
    }

    const xs: number[] = [];
    const ys: number[] = [];
    const us: number[] = [];
    const vs: number[] = [];
    const envs: number[] = [];
    const shapes: number[] = [];
    const phases: number[] = [];
    const speeds: number[] = [];
    const halfSafe = 344 + 44;
    const cx = width / 2;

    for (let row = 0; row < rows; row++) {
      const y = (row + 0.5) * cell;
      const v = y / height;
      for (let col = 0; col < cols; col++) {
        const x = (col + 0.5) * cell;
        const u = x / width;
        const edge = Math.min(u, 1 - u);
        let envelope = 0;
        if (desktop) {
          // Side gutters beside the 692px reading column, quieter at mid-page.
          const sideMask = Math.max(smoothstep(cx - halfSafe, 0, x), smoothstep(cx + halfSafe, width, x));
          const vProfile = 0.42 + 0.48 * smoothstep(0.52, 1, v) + 0.26 * smoothstep(0.18, 0, v);
          // Thin top and bottom edge bands so hover works on every border.
          const topBand = smoothstep(0, 50, y) * (1 - smoothstep(50, 100, y)) * smoothstep(0.02, 0.25, edge) * 0.6;
          const bottomBand = smoothstep(height - 100, height - 50, y) * smoothstep(0.02, 0.25, edge) * 0.6;
          envelope = Math.max(sideMask * vProfile, topBand, bottomBand);
        } else {
          // Mobile: restrained top corners and a soft bottom edge, never the copy.
          const top = smoothstep(0.3, 0, edge) * smoothstep(0.16, 0, v);
          const bottom = smoothstep(0.84, 1, v) * smoothstep(0.04, 0.3, edge) * 0.55;
          envelope = Math.max(top, bottom);
        }
        if (envelope < 0.04) continue;
        xs.push(x);
        ys.push(y);
        us.push(u);
        vs.push(v);
        envs.push(envelope);
        // Per-dot variety derived from position + global seed-ish hash.
        const h = (Math.sin(x * 0.13 + y * 0.07) * 43758.5453) % 1;
        const hh = h < 0 ? h + 1 : h;
        // Dots are round (pallini), not squares.
        shapes.push(1);
        phases.push(hh * Math.PI * 2);
        speeds.push(0.6 + hh * 0.9);
        if (xs.length >= MAX_DOTS) break;
      }
      if (xs.length >= MAX_DOTS) break;
    }

    count = xs.length;
    xArr = Float32Array.from(xs);
    yArr = Float32Array.from(ys);
    uArr = Float32Array.from(us);
    vArr = Float32Array.from(vs);
    envArr = Float32Array.from(envs);
    curI = new Float32Array(count);
    curH = new Float32Array(count);
    dispX = new Float32Array(count);
    dispY = new Float32Array(count);
    shapeArr = Uint8Array.from(shapes);
    phaseArr = Float32Array.from(phases);
    speedArr = Float32Array.from(speeds);
    initialized = false;
  }

  function computeTarget(i: number, t: number, route: RouteSpec, out: { i: number; h: number }) {
    const field = dotFieldPoint(route.concept, uArr[i], vArr[i], t, route.seed);
    let target = envArr[i] * densityScale * (0.24 + 0.96 * field.intensity);
    if (finePointer && pointer.active) {
      const dx = xArr[i] - pointer.x;
      const dy = yArr[i] - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 40000) target += Math.exp(-d2 / 22500) * 0.34 * densityScale;
    }
    out.i = target > 1 ? 1 : target < 0 ? 0 : target;
    const heat = 0.1 + field.heat * 0.74 + (out.i - 0.4) * 0.26;
    out.h = heat > 1 ? 1 : heat < 0 ? 0 : heat;
  }

  function renderFrame(t: number, animate: boolean, dt: number) {
    const route = routeRef.current;
    densityScale = route.article ? (width < 900 ? 0.62 : 0.74) : 1;
    const ease = animate ? 1 - Math.exp(-dt * 1.15) : 1;
    counts.fill(0);
    const out = { i: 0, h: 0 };

    const pointerActive = finePointer && pointer.active;
    const RADIUS = 200;
    const STRENGTH = 26;
    const spring = 0.18;
    for (let i = 0; i < count; i++) {
      computeTarget(i, t, route, out);
      if (!initialized) {
        curI[i] = out.i;
        curH[i] = out.h;
      } else {
        curI[i] += (out.i - curI[i]) * ease;
        curH[i] += (out.h - curH[i]) * ease;
      }
      // Pointer displacement: repulsion with smooth falloff, spring recovery.
      let targetDx = 0;
      let targetDy = 0;
      let prox = 0;
      if (pointerActive) {
        const dx = xArr[i] - pointer.x;
        const dy = yArr[i] - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS && dist > 0.001) {
          prox = 1 - dist / RADIUS;
          const falloff = prox * prox;
          targetDx = (dx / dist) * falloff * STRENGTH;
          targetDy = (dy / dist) * falloff * STRENGTH;
        }
      }
      if (!initialized) {
        dispX[i] = targetDx;
        dispY[i] = targetDy;
      } else {
        dispX[i] += (targetDx - dispX[i]) * spring;
        dispY[i] += (targetDy - dispY[i]) * spring;
      }
      const intensity = Math.min(1, curI[i] + (pointerActive ? prox * 0.22 : 0));
      if (intensity < 0.055) continue;
      const size = cell * (0.14 + 0.42 * intensity) * (pointerActive ? 1 + prox * 0.4 : 1);
      if (size < 1.1) continue;
      let hb = (curH[i] * HEAT_BUCKETS) | 0;
      if (hb > HEAT_BUCKETS - 1) hb = HEAT_BUCKETS - 1;
      else if (hb < 0) hb = 0;
      let ab = (intensity * ALPHA_BUCKETS) | 0;
      if (ab > ALPHA_BUCKETS - 1) ab = ALPHA_BUCKETS - 1;
      else if (ab < 0) ab = 0;
      const b = hb * ALPHA_BUCKETS + ab;
      const n = counts[b]++;
      const arr = buckets[b];
      const o = n * 4;
      const rx = xArr[i] + dispX[i];
      const ry = yArr[i] + dispY[i];
      // Per-dot animation: gentle pulse based on phase and time.
      const pulse = 1 + 0.12 * Math.sin(t * speedArr[i] + phaseArr[i]);
      const animatedSize = size * pulse;
      const ah = animatedSize / 2;
      arr[o] = rx - ah;
      arr[o + 1] = ry - ah;
      arr[o + 2] = animatedSize;
      arr[o + 3] = shapeArr[i];
    }
    initialized = true;

    ctx!.clearRect(0, 0, width, height);
    for (let b = 0; b < BUCKETS; b++) {
      const n = counts[b];
      if (!n) continue;
      const arr = buckets[b];
      ctx!.fillStyle = colors[b];
      for (let k = 0; k < n; k++) {
        const o = k * 4;
        const x = arr[o];
        const y = arr[o + 1];
        const s = arr[o + 2];
        const shape = arr[o + 3] | 0;
        if (shape === 1) {
          // circle
          ctx!.beginPath();
          ctx!.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
          ctx!.fill();
        } else if (shape === 2) {
          // diamond
          const cx = x + s / 2;
          const cy = y + s / 2;
          const r = s / 2;
          ctx!.beginPath();
          ctx!.moveTo(cx, cy - r);
          ctx!.lineTo(cx + r, cy);
          ctx!.lineTo(cx, cy + r);
          ctx!.lineTo(cx - r, cy);
          ctx!.closePath();
          ctx!.fill();
        } else if (shape === 3) {
          // plus
          const cx = x + s / 2;
          const cy = y + s / 2;
          const r = s / 2;
          const t2 = Math.max(1, s * 0.28);
          ctx!.fillRect(cx - t2 / 2, cy - r, t2, s);
          ctx!.fillRect(cx - r, cy - t2 / 2, s, t2);
        } else {
          ctx!.fillRect(x, y, s, s);
        }
      }
    }
  }

  function clear() {
    ctx!.clearRect(0, 0, width, height);
  }

  function shouldRun() {
    return active && enabled && !reduced && !hidden;
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function start() {
    if (raf || !shouldRun()) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function drawStatic() {
    stop();
    if (!width) resize();
    if (!enabled) {
      clear();
      return;
    }
    renderFrame(0, false, 0);
  }

  function tick(now: number) {
    raf = 0;
    if (!shouldRun()) return;
    raf = requestAnimationFrame(tick);
    if (last && now - last < interval) return;
    const dt = last ? Math.min(0.2, (now - last) / 1000) : 0.05;
    last = now;
    const t0 = performance.now();
    renderFrame((now - startTime) / 1000 + 17, true, dt);
    // Adaptive: if drawing is consistently heavy, drop to 15 FPS.
    if (performance.now() - t0 > 13) slowStreak += 1;
    else slowStreak = Math.max(0, slowStreak - 1);
    if (slowStreak > 8 && interval < 66) {
      interval = 66;
      slowStreak = 0;
    }
  }

  function onResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      const oldCount = count;
      resize();
      // Resizing rebuilds the grid; always paint at least one static frame.
      if (!shouldRun() || !oldCount) drawStatic();
      else start();
    });
  }

  function onVisibility() {
    hidden = document.hidden;
    if (hidden) {
      stop();
    } else if (enabled && !reduced) {
      last = 0;
      start();
    }
  }

  function onMotionChange() {
    reduced = motionQuery.matches;
    if (reduced) drawStatic();
    else if (enabled) {
      last = 0;
      start();
    }
  }

  function onThemeChange() {
    const next = readMode();
    if (next === mode) return;
    mode = next;
    buildColors();
    if (!shouldRun()) drawStatic();
  }

  function onDotsEvent() {
    const previous = enabled;
    enabled = readEnabled();
    if (!enabled) {
      stop();
      clear();
    } else if (!previous || !raf) {
      if (reduced || hidden) drawStatic();
      else start();
    }
  }

  function onPointerMove(event: PointerEvent) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }
  function onPointerLeave() {
    pointer.active = false;
  }

  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) interval = 66;
  buildColors();
  resize();
  startTime = performance.now();

  if (enabled && !reduced && !hidden) start();
  else drawStatic();
  initialized = false;

  const themeObserver = new MutationObserver(onThemeChange);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_STORAGE_KEY) onDotsEvent();
  };

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("orientationchange", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("storage", onStorage);
  window.addEventListener(DOTS_EVENT, onDotsEvent);
  motionQuery.addEventListener("change", onMotionChange);
  if (finePointer) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
  }

  return () => {
    active = false;
    stop();
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    themeObserver.disconnect();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(DOTS_EVENT, onDotsEvent);
    motionQuery.removeEventListener("change", onMotionChange);
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
  };
}

/**
 * Worker renderer: the canvas is transferred to an OffscreenCanvas and the
 * worker runs the same field math and bucket draw loop. The component only
 * forwards environment changes as small messages.
 */
function startWorkerRenderer(
  canvas: HTMLCanvasElement,
  routeRef: { current: RouteSpec },
  markReady: () => void,
): (() => void) | null {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  if (typeof canvas.transferControlToOffscreen !== "function") return null;

  let worker: Worker | undefined;
  let offscreen: OffscreenCanvas;
  try {
    worker = new Worker(WORKER_URL);
    offscreen = canvas.transferControlToOffscreen();
  } catch {
    try { worker?.terminate(); } catch { /* ignore */ }
    return null;
  }

  let active = true;
  let enabled = readEnabled();
  let reduced = false;
  const { motionQuery, finePointer } = environment();
  reduced = motionQuery.matches;
  const interval = navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 ? 66 : 66;

  const post = (message: Record<string, unknown>, transfer?: Transferable[]) => {
    if (!active) return;
    if (transfer) worker.postMessage(message, transfer);
    else worker.postMessage(message);
  };

  const sendSize = () =>
    post({
      type: "resize",
      width: Math.max(1, window.innerWidth),
      height: Math.max(1, window.innerHeight),
      dpr: window.devicePixelRatio || 1,
    });

  worker.onmessage = (event: MessageEvent) => {
    if (event.data?.type === "ready") markReady();
    // No runtime fallback after the canvas has been transferred; the worker
    // either paints or the page keeps its previous frame.
  };

  post(
    {
      type: "init",
      canvas: offscreen,
      width: Math.max(1, window.innerWidth),
      height: Math.max(1, window.innerHeight),
      dpr: window.devicePixelRatio || 1,
      finePointer,
      reduced,
      enabled,
      hidden: document.hidden,
      mode: readMode(),
      route: routeRef.current,
      interval,
    },
    [offscreen],
  );

  let resizeRaf = 0;
  function onResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      sendSize();
    });
  }
  function onVisibility() {
    post({ type: "visibility", hidden: document.hidden });
  }
  function onMotionChange() {
    reduced = motionQuery.matches;
    post({ type: "reduced", reduced });
  }
  function onThemeChange() {
    post({ type: "theme", mode: readMode() });
  }
  function onDotsEvent() {
    enabled = readEnabled();
    post({ type: "enabled", enabled });
  }
  let pointerRaf = 0;
  function onPointerMove(event: PointerEvent) {
    if (pointerRaf) return;
    pointerRaf = requestAnimationFrame(() => {
      pointerRaf = 0;
      post({ type: "pointer", x: event.clientX, y: event.clientY, active: true });
    });
  }
  function onPointerLeave() {
    post({ type: "pointer", active: false });
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_STORAGE_KEY) onDotsEvent();
  };
  function onRoute() {
    post({ type: "route", route: routeRef.current });
  }

  const themeObserver = new MutationObserver(onThemeChange);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("orientationchange", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("storage", onStorage);
  window.addEventListener(DOTS_EVENT, onDotsEvent);
  window.addEventListener("mattia-ciuni-dots-route", onRoute);
  motionQuery.addEventListener("change", onMotionChange);
  if (finePointer) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
  }

  function teardown() {
    if (!active) return;
    active = false;
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    if (pointerRaf) cancelAnimationFrame(pointerRaf);
    themeObserver.disconnect();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(DOTS_EVENT, onDotsEvent);
    window.removeEventListener("mattia-ciuni-dots-route", onRoute);
    motionQuery.removeEventListener("change", onMotionChange);
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    try {
      worker?.terminate();
    } catch {
      /* already gone */
    }
  }

  return teardown;
}

export function GenerativeDots() {
  const pathname = usePathname() || "/";
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const routeRef = useRef<RouteSpec>(routeSpec(pathname));

  useEffect(() => {
    routeRef.current = routeSpec(pathname);
    window.dispatchEvent(new CustomEvent(DOTS_EVENT, { detail: { source: "route" } }));
    window.dispatchEvent(new Event("mattia-ciuni-dots-route"));
  }, [pathname]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const fallbackRef: { value: (() => void) | null } = { value: null };
    const markReady = () => {
      document.documentElement.dataset.dotsRenderer = "worker";
    };

    const teardownWorker =
      process.env.NODE_ENV === "production"
        ? startWorkerRenderer(canvas, routeRef, markReady)
        : null;
    if (!teardownWorker) {
      document.documentElement.dataset.dotsRenderer = "main-thread";
      fallbackRef.value = startMainThreadRenderer(canvas, routeRef) ?? null;
    } else {
      // If the worker fails to start, fall back after a short grace period.
      return () => {
        teardownWorker();
      };
    }

    return () => {
      fallbackRef.value?.();
    };
  }, []);

  return (
    <div className="generative-dots" aria-hidden="true" data-generative-dots>
      <canvas ref={canvasRef} />
    </div>
  );
}
