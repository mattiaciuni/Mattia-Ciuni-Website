"use client";

import { useEffect, useRef } from "react";

/**
 * Living Mind brain renderer.
 *
 * A three dimensional anatomical brain built exclusively from square microdots.
 * Dots are sampled from a deterministic 3D lattice clipped to an implicit
 * brain volume modelled in anatomy space (anterior-posterior, superior-
 * inferior, medial-lateral) and then oriented into a lateral three-quarter
 * view: the two hemispheres are offset along depth instead of mirrored left /
 * right, the frontal lobe sits front-left, the parietal dome rises behind it,
 * the temporal lobe bulges below and a small cerebellum is tucked under the
 * occipital lobe with a short brainstem beneath.
 *
 * A fold field bumps the surface into gyri and dims dots inside sulci so the
 * silhouette stays irregular. Rendering reuses the site's shared canvas point
 * cloud approach (Canvas2D fillRect, depth buckets, no glow, transparent
 * background).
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

const GRID = 0.05;

// Lateral three-quarter view: yaw turns the anterior pole toward the left and
// slightly toward the viewer. The two hemispheres stay separated on depth.
const VIEW_YAW = 0.4;
const COS_YAW = Math.cos(VIEW_YAW);
const SIN_YAW = Math.sin(VIEW_YAW);

type Lobe = { cx: number; cy: number; cz: number; rx: number; ry: number; rz: number };

// Anatomy space: +x anterior (front), +y superior (top), +z lateral (right).
// Hemispheres are the same lobe set shifted on z, not mirrored left/right of
// the screen.
function hemisphereLobes(side: number): Lobe[] {
  const z = side * 0.17;
  return [
    // frontal lobe, large anterior bulge
    { cx: 0.42, cy: 0.16, cz: z, rx: 0.43, ry: 0.35, rz: 0.27 },
    // parietal dome
    { cx: 0.0, cy: 0.36, cz: z, rx: 0.38, ry: 0.32, rz: 0.27 },
    // occipital lobe, rear
    { cx: -0.4, cy: 0.12, cz: z * 0.88, rx: 0.31, ry: 0.27, rz: 0.24 },
    // temporal lobe, bulging below
    { cx: 0.15, cy: -0.23, cz: side * 0.2, rx: 0.36, ry: 0.24, rz: 0.25 },
  ];
}

const LOBES: Lobe[] = [...hemisphereLobes(1), ...hemisphereLobes(-1)];

const CEREBELLUM: Lobe[] = [
  { cx: -0.47, cy: -0.3, cz: 0.1, rx: 0.19, ry: 0.15, rz: 0.18 },
  { cx: -0.47, cy: -0.3, cz: -0.1, rx: 0.19, ry: 0.15, rz: 0.18 },
];

// Short brainstem below the cerebellum.
const BRAINSTEM: Lobe = { cx: -0.28, cy: -0.52, cz: 0, rx: 0.105, ry: 0.2, rz: 0.105 };

const ALL_LOBES: Lobe[] = [...LOBES, ...CEREBELLUM, BRAINSTEM];

function rho(l: Lobe, x: number, y: number, z: number) {
  const dx = (x - l.cx) / l.rx;
  const dy = (y - l.cy) / l.ry;
  const dz = (z - l.cz) / l.rz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Shell value: -1 outside the brain, otherwise the largest normalised radius
 * among the containing lobes (1 at the outer surface).
 */
function shellAt(x: number, y: number, z: number): { shell: number; lobe: Lobe | null } {
  // Longitudinal fissure splitting the two hemispheres along the top.
  if (Math.abs(z) < 0.045 && y > 0.06) return { shell: -1, lobe: null };
  // Transverse groove separating the occipital lobe from the cerebellum.
  if (x < -0.26 && Math.abs(y + 0.17) < 0.035) return { shell: -1, lobe: null };
  // Lateral (Sylvian) groove between temporal lobe and frontal/parietal.
  if (x > 0.0 && x < 0.66 && Math.abs(y - (-0.02 + 0.22 * (x - 0.15))) < 0.028) {
    return { shell: -1, lobe: null };
  }
  let shell = -1;
  let lobe: Lobe | null = null;
  for (let i = 0; i < ALL_LOBES.length; i++) {
    const l = ALL_LOBES[i];
    const r = rho(l, x, y, z);
    if (r <= 1 && r > shell) {
      shell = r;
      lobe = l;
    }
  }
  return { shell, lobe };
}

/** Folding field in anatomy space: ridges around zero, crests and troughs between. */
function foldField(x: number, y: number, z: number) {
  return (
    Math.sin(6.4 * x + 1.7 * z + 0.5 * y) * Math.sin(5.1 * y - 1.3 * x + 1.8 * z) +
    0.64 * Math.cos(4.9 * y + 2.5 * z - 1.5 * x + 0.6) +
    0.42 * Math.sin(9.4 * x - 2.7 * y + 1.4 * z)
  );
}

let cachedCloud: Cloud | null = null;

function hashKeep(i: number, j: number, k: number, mod: number) {
  const h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791);
  return ((h % mod) + mod) % mod;
}

function buildCloud(): Cloud {
  if (cachedCloud) return cachedCloud;
  const dots: Dot[] = [];
  const steps = Math.ceil(1.25 / GRID);
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      for (let k = -steps; k <= steps; k++) {
        const ax = i * GRID;
        const ay = j * GRID;
        const az = k * GRID;
        if (ay < -0.74 || ay > 0.7 || ax < -0.8 || ax > 0.92) continue;
        // Deterministic thinning keeps the silhouette while lowering the dot count,
        // except around the small cerebellum and brainstem where density matters.
        const hindbrain = ax < -0.18 && ay < -0.12;
        if (!hindbrain && hashKeep(i, j, k, 3) !== 0) continue;
        const { shell, lobe } = shellAt(ax, ay, az);
        if (shell < 0 || !lobe) continue;

        const f = foldField(ax, ay, az) / 2.05;
        const crease = Math.abs(f);
        // Cut a few surface dots in the deepest sulci so the outline notches.
        if (shell > 0.84 && crease < 0.09) continue;

        // Surface normal from the containing lobe's ellipsoid gradient.
        let nx = (ax - lobe.cx) / (lobe.rx * lobe.rx);
        let ny = (ay - lobe.cy) / (lobe.ry * lobe.ry);
        let nz = (az - lobe.cz) / (lobe.rz * lobe.rz);
        const nlen = Math.hypot(nx, ny, nz) || 1;
        nx /= nlen;
        ny /= nlen;
        nz /= nlen;

        // Gyri bumps displace surface dots along their normal.
        const bump = f * 0.075 * (0.25 + 0.75 * shell);
        const pxA = ax + nx * bump;
        const pyA = ay + ny * bump;
        const pzA = az + nz * bump;

        // Orient anatomy space into the lateral three-quarter view.
        const cx = -pxA * COS_YAW + pzA * SIN_YAW;
        const cy = pyA;
        const cz = pxA * SIN_YAW + pzA * COS_YAW;

        // Rotate the normal with the same view transform.
        const vnx = -nx * COS_YAW + nz * SIN_YAW;
        const vny = ny;
        const vnz = nx * SIN_YAW + nz * COS_YAW;

        // Sulci: dots close to the fold field's zero crossings are dimmed.
        const groove = 0.34 + 0.66 * Math.min(1, Math.max(0, (crease - 0.06) / 0.3));

        // Surface bias: outer shell dots carry the silhouette.
        const weight = 0.34 + shell * 0.66;

        dots.push({
          x: cx,
          y: cy,
          z: cz,
          nx: vnx,
          ny: vny,
          nz: vnz,
          weight,
          phase: (i * 12.9898 + j * 78.233 + k * 37.719) % (Math.PI * 2),
          groove,
        });
      }
    }
  }
  // Sort once back to front (default view), the per-frame order changes little.
  dots.sort((a, b) => a.z - b.z);
  cachedCloud = { dots, width: 1.5, height: 1.5 };
  return cachedCloud;
}

// Light from upper-left-front: gives the dots a directional gradient.
const LX = -0.42;
const LY = 0.74;
const LZ = 0.52;

// Module-level scroll nudge so a scroll listener can call it before mount.
// Values are clamped -1..1 and decay back to neutral inside the render loop.
let scrollTargetX = 0;
let scrollTargetY = 0;

export function setBrainScrollInput(vx: number, vy: number) {
  if (typeof window !== "undefined") {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  }
  scrollTargetX = Math.fround(Math.max(-1, Math.min(1, vx)));
  scrollTargetY = Math.fround(Math.max(-1, Math.min(1, vy)));
}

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
    let staticDrawn = false;
    const onReduce = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
      if (!reduceMotion) {
        staticDrawn = false;
        frameRef.current = requestAnimationFrame(render);
      }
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
    const scrollRef = { x: 0, y: 0 };

    const render = (now: number) => {
      if (!reduceMotion) frameRef.current = requestAnimationFrame(render);
      else if (staticDrawn) return;
      if (!visibleRef.current) return;
      if (reduceMotion) staticDrawn = true;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const s = stateRef.current;
      const targetAmp = Math.max(0, Math.min(1, ampRef.current));
      smoothed += (targetAmp - smoothed) * Math.min(1, dt * 12);

      // Idle runs at 30fps to keep the CPU quiet, activity runs at 60fps.
      const active = s !== "idle" || smoothed > 0.01;
      if (!reduceMotion && !active && now - clockRef.current < 25) return;
      if (!reduceMotion && !active) clockRef.current = now;

      if (!reduceMotion) clockRef.current += dt;
      const t = reduceMotion ? 0 : clockRef.current;

      const breathAmp = reduceMotion ? 0 : s === "idle" ? 0.014 : s === "hover" ? 0.02 : 0.016;
      const speed = reduceMotion ? 0 : s === "thinking" ? 2.1 : s === "listening" ? 1.1 : s === "speaking" ? 1.5 : s === "hover" ? 0.7 : 0.55;

      const breath = 1 + Math.sin(t * speed * 1.6) * breathAmp;
      const activity = reduceMotion
        ? 0
        : s === "thinking"
          ? 1
          : s === "listening"
            ? 0.55
            : s === "speaking"
              ? 0.5
              : s === "reading"
                ? 0.4
                : s === "navigating"
                  ? 0.6
                  : 0;
      const level = s === "listening" || s === "speaking" ? smoothed : 0;

      // Scroll nudge: follow the target briefly then damp back to neutral.
      if (reduceMotion) {
        scrollRef.x = 0;
        scrollRef.y = 0;
      } else {
        scrollRef.x += (scrollTargetX - scrollRef.x) * Math.min(1, dt * 6);
        scrollRef.y += (scrollTargetY - scrollRef.y) * Math.min(1, dt * 6);
        const decay = Math.exp(-dt * 2.6);
        scrollTargetX *= decay;
        scrollTargetY *= decay;
        if (Math.abs(scrollTargetX) < 0.001) scrollTargetX = 0;
        if (Math.abs(scrollTargetY) < 0.001) scrollTargetY = 0;
      }

      // Perspective: gentle ambient sway, pointer tilt and the scroll nudge.
      const tilt = tiltRef.current;
      const rotY = reduceMotion
        ? 0
        : (s === "hover" || s === "active" ? 0.16 : 0.05) * Math.sin(t * 0.55) +
          tilt.x * 0.5 +
          scrollRef.x * 0.06;
      const rotX = reduceMotion
        ? 0
        : (s === "hover" || s === "active" ? 0.06 : 0.02) * Math.cos(t * 0.4) +
          tilt.y * 0.34 +
          scrollRef.y * 0.055;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const dotScale = 1 + (s === "hover" ? 0.06 : s === "active" ? 0.04 : 0) + level * 0.1;
      const densityNow = Math.max(0.15, Math.min(1, densityRef.current));
      const dots = cloud.dots;
      const half = px / 2;
      const radius = px * 0.5;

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
          const sy = half - (yy + 0.06) * persp * radius;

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
            0.05,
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
