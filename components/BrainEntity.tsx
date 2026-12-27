"use client";

import { useEffect, useRef } from "react";

/**
 * Living Mind brain renderer.
 *
 * A three dimensional brain built exclusively from structured square microdots.
 * Points are sampled from a deterministic 3D lattice clipped to an implicit
 * brain volume (two hemispheres, cerebellum, brainstem) and carved with a
 * folding field so the silhouette reads as a brain, not a sphere.
 *
 * Rendering reuses the site's shared canvas point-cloud approach (canvas 2D,
 * no WebGL, no glow, transparent background).
 */

export const HEAVEN_BLUE = ["#E6F5FF", "#8FCDF4", "#69B8ED", "#398ED5", "#0877D8"] as const;

export type BrainState =
  | "idle"
  | "hover"
  | "active"
  | "listening"
  | "thinking"
  | "speaking"
  | "navigating"
  | "reading"
  | "offline";

type Dot = {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  weight: number;
  phase: number;
  /** 1 on a gyrus, lower inside a sulcus groove. */
  groove: number;
};

type Cloud = { dots: Dot[]; width: number; height: number };

const GRID = 0.075;

function ellipsoid(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dz = (z - cz) / rz;
  return dx * dx + dy * dy + dz * dz <= 1;
}

/** Implicit brain volume: cerebrum hemispheres, temporal lobes, cerebellum, brainstem. */
function insideBrain(x: number, y: number, z: number): boolean {
  // longitudinal fissure between the two hemispheres
  if (Math.abs(x) < 0.03 && y > -0.46) return false;
  if (ellipsoid(x, y, z, 0.33, 0.12, 0, 0.45, 0.48, 0.6)) return true;
  if (ellipsoid(x, y, z, -0.33, 0.12, 0, 0.45, 0.48, 0.6)) return true;
  if (ellipsoid(x, y, z, 0.38, -0.22, 0.05, 0.28, 0.26, 0.42)) return true;
  if (ellipsoid(x, y, z, -0.38, -0.22, 0.05, 0.28, 0.26, 0.42)) return true;
  if (ellipsoid(x, y, z, 0.21, -0.58, -0.26, 0.24, 0.2, 0.26)) return true;
  if (ellipsoid(x, y, z, -0.21, -0.58, -0.26, 0.24, 0.2, 0.26)) return true;
  return ellipsoid(x, y, z, 0, -0.56, -0.1, 0.09, 0.17, 0.1);
}

/** Folding field: displaces the dots into gyri and sulci. */
function foldField(x: number, y: number, z: number) {
  return (
    Math.sin(5.3 * x + 2.1 * z) * Math.sin(4.1 * y + 0.8 * z) +
    0.7 * Math.cos(3.7 * y - 2.4 * z + 1.1 * x) +
    0.45 * Math.sin(8.9 * x - 3.2 * y + 1.9 * z)
  );
}

let cachedCloud: Cloud | null = null;

function buildCloud(): Cloud {
  if (cachedCloud) return cachedCloud;
  const dots: Dot[] = [];
  const steps = Math.ceil(1.2 / GRID);
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      for (let k = -steps; k <= steps; k++) {
        // Deterministic thinning keeps the silhouette while lowering the dot count.
        if (((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) % 4 !== 0) continue;
        const x = i * GRID;
        const y = j * GRID;
        const z = k * GRID;
        if (!insideBrain(x, y, z)) continue;
        // Normalised fold value drives the gyri displacement and the sulci shade.
        const f = foldField(x, y, z) / 2.15;
        const jitter = 1 + 0.11 * f;
        const px = x * jitter;
        const py = y * jitter;
        const pz = z * jitter;
        // Surface bias: dots closer to the outer shell are denser and larger.
        const shell = Math.min(
          1,
          Math.sqrt((px / 0.86) ** 2 + ((py - 0.05) / 0.66) ** 2 + (pz / 0.7) ** 2),
        );
        const weight = 0.4 + shell * 0.6;
        // Cheap surface normal: direction from the nearest hemisphere centre.
        const side = x >= 0 ? 0.33 : -0.33;
        let nx = px - side;
        let ny = py - 0.12;
        let nz = pz;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;
        dots.push({
          x: px,
          y: py,
          z: pz,
          nx,
          ny,
          nz,
          weight,
          phase: (i * 12.9898 + j * 78.233 + k * 37.719) % (Math.PI * 2),
          groove: Math.abs(f) < 0.16 ? 0.55 : 1,
        });
      }
    }
  }
  // Sort once back to front (default view), the per-frame order changes little.
  dots.sort((a, b) => a.z - b.z);
  cachedCloud = { dots, width: 1.5, height: 1.6 };
  return cachedCloud;
}

// Light from upper-left-front: gives the dots a directional gradient.
const LX = -0.42;
const LY = 0.74;
const LZ = 0.52;

interface BrainEntityProps {
  state: BrainState;
  /** 0..1 real audio amplitude (microphone or playback). */
  amplitude?: number;
  /** 0..1 rendered density multiplier (used for attachment reading progress). */
  density?: number;
  /** Hover perspective offset, -1..1 on both axes. */
  tiltX?: number;
  tiltY?: number;
  size?: number;
  className?: string;
}

export default function BrainEntity({
  state,
  amplitude = 0,
  density = 1,
  tiltX = 0,
  tiltY = 0,
  size = 56,
  className = "",
}: BrainEntityProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const clockRef = useRef(0);
  const ampRef = useRef(0);
  const stateRef = useRef<BrainState>(state);
  const tiltRef = useRef({ x: 0, y: 0 });
  const densityRef = useRef(density);
  const visibleRef = useRef(true);

  // Keep the animated inputs in refs so the render loop never restarts.
  useEffect(() => {
    stateRef.current = state;
    densityRef.current = density;
  }, [state, density]);

  useEffect(() => {
    ampRef.current = amplitude;
  }, [amplitude]);

  useEffect(() => {
    tiltRef.current = { x: tiltX, y: tiltY };
  }, [tiltX, tiltY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const cloud = buildCloud();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = reduced.matches;
    const onReduce = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
    };
    reduced.addEventListener("change", onReduce);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    canvas.width = px;
    canvas.height = px;

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          visibleRef.current = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.01 },
      );
      io.observe(canvas);
    }
    const onVisibility = () => {
      visibleRef.current = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);

    let last = 0;
    let smoothed = 0;

    const render = (now: number) => {
      frameRef.current = requestAnimationFrame(render);
      if (!visibleRef.current) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const s = stateRef.current;
      const targetAmp = Math.max(0, Math.min(1, ampRef.current));
      smoothed += (targetAmp - smoothed) * Math.min(1, dt * 12);

      // Idle runs at 30fps to keep the GPU/CPU quiet, activity runs at 60fps.
      const active = s !== "idle" || smoothed > 0.01;
      if (!active && now - clockRef.current < 25) return;
      if (!active) clockRef.current = now;

      clockRef.current += dt;
      const t = clockRef.current;

      const breathAmp = reduceMotion ? 0 : s === "idle" ? 0.014 : s === "hover" ? 0.02 : 0.016;
      const speed = reduceMotion ? 0.12 : s === "thinking" ? 2.1 : s === "listening" ? 1.1 : s === "speaking" ? 1.5 : s === "hover" ? 0.7 : 0.55;

      const breath = 1 + Math.sin(t * speed * 1.6) * breathAmp;
      const activity =
        s === "thinking" ? 1 : s === "listening" ? 0.55 : s === "speaking" ? 0.5 : s === "reading" ? 0.4 : s === "navigating" ? 0.6 : 0;
      const level = s === "listening" || s === "speaking" ? smoothed : 0;

      // Perspective: gentle ambient sway, plus pointer-driven tilt while hovered.
      const tilt = tiltRef.current;
      const rotY = reduceMotion ? 0 : (s === "hover" || s === "active" ? 0.16 : 0.05) * Math.sin(t * 0.55) + tilt.x * 0.5;
      const rotX = reduceMotion ? 0 : (s === "hover" || s === "active" ? 0.06 : 0.02) * Math.cos(t * 0.4) + tilt.y * 0.34;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const dotScale = 1 + (s === "hover" ? 0.06 : s === "active" ? 0.04 : 0) + level * 0.1;
      const densityNow = Math.max(0.15, Math.min(1, densityRef.current));
      const dots = cloud.dots;
      const half = px / 2;
      const radius = px * 0.56;

      ctx.clearRect(0, 0, px, px);

      // Bucket by depth so the painter's order costs nothing per frame.
      const buckets: number[][] = [[], [], [], [], []];
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        // Density gate: lower density shows fewer dots (attachment reading state).
        if (d.weight * densityNow < 0.18 + (1 - densityNow) * 0.4) continue;
        const b = Math.min(4, Math.max(0, Math.floor((d.z + 0.8) * 3)));
        buckets[b].push(i);
      }

      for (let b = 0; b < buckets.length; b++) {
        const bucket = buckets[b];
        for (let n = 0; n < bucket.length; n++) {
          const d = dots[bucket[n]];
          // Coordinated density wave: a travelling ripple through the cloud.
          const wave = activity
            ? Math.sin(t * (speed * 2.4) - (d.x * 3.1 + d.y * 1.7 + d.z * 1.2)) * activity
            : 0;
          const pulse = level * Math.sin(t * 8 - (d.x + d.y) * 3.4);

          const scale = breath * (1 + wave * 0.028 + pulse * 0.02) * dotScale;
          const x = d.x * scale;
          const y = d.y * scale;
          const z = d.z * scale;

          const xz = x * cosY + z * sinY;
          const zz = -x * sinY + z * cosY;
          const yy = y * cosX - zz * sinX;
          const zz2 = y * sinX + zz * cosX;

          const persp = 1 / (1 - zz2 * 0.42);
          const sx = half + xz * persp * radius;
          const sy = half - (yy + 0.07) * persp * radius;

          // Directional lighting from the rotated normal.
          const nxy = d.nx * cosY + d.nz * sinY;
          const nzz = -d.nx * sinY + d.nz * cosY;
          const nyy = d.ny * cosX - nzz * sinX;
          const nz2 = d.ny * sinX + nzz * cosX;
          const light = 0.34 + 0.66 * Math.max(0, nxy * LX + nyy * LY + nz2 * LZ);
          const depth = Math.max(0, Math.min(1, (zz2 + 0.9) / 1.8));

          const brightness = light * 0.7 + depth * 0.24 + wave * 0.16 + level * 0.2;
          const colorIdx = Math.min(4, Math.max(0, Math.floor(brightness * 5)));
          const alpha = Math.max(
            0.06,
            Math.min(0.95, (0.18 + light * 0.52 + depth * 0.22 + level * 0.15 + wave * 0.1) * d.groove),
          );

          const dotSize = Math.max(1, Math.round(px * (0.011 + light * 0.017 + depth * 0.008 + level * 0.01)));

          ctx.globalAlpha = alpha;
          ctx.fillStyle = HEAVEN_BLUE[colorIdx];
          ctx.fillRect(Math.round(sx - dotSize / 2), Math.round(sy - dotSize / 2), dotSize, dotSize);
        }
      }
      ctx.globalAlpha = 1;
    };

    frameRef.current = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameRef.current);
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onReduce);
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size, display: "block" }}
      aria-hidden="true"
    />
  );
}
