"use client";

import { useEffect, useRef } from "react";

/**
 * Living Mind brain renderer.
 *
 * The brain is an implicit 3D volume built from an anatomical union of
 * ellipsoids (two cerebral hemispheres with frontal, parietal, occipital and
 * temporal lobes, plus a cerebellum and a short brainstem) sampled on a
 * deterministic lattice. Only surface points survive; major clefts (the
 * longitudinal fissure, the lateral/Sylvian fissure, the central sulcus and
 * the transverse fissure under the occipital lobe) are carved out of the dot
 * cloud. A fold field bumps the surface and dims the dots inside sulci so the
 * outline reads as gyri.
 *
 * Points are projected in a lateral three-quarter view (anterior to the left,
 * a touch of superior tilt) and rendered with Canvas2D fillRect only. Every
 * mark is a square microdot from the heaven-blue palette, no lines, no glow,
 * no background.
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
  /** View-space position after the fixed three-quarter projection. */
  x: number;
  y: number;
  z: number;
  /** View-space surface normal. */
  nx: number;
  ny: number;
  nz: number;
  /** 1 on a gyrus crest, lower inside a sulcus groove. */
  groove: number;
  weight: number;
  phase: number;
};

type Cloud = { dots: Dot[] };

const GRID = 0.038;
// Transparent margin around the visible brain, in multiples of its size.
const OVERSCAN = 1.45;

type Shape = {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  kind: "frontal" | "parietal" | "occipital" | "temporal" | "cerebellum" | "brainstem";
};

// Anatomy space: +x anterior, +y superior, +z lateral (right hemisphere).
const SHAPES: Shape[] = [];
for (const side of [-1, 1]) {
  SHAPES.push(
    { cx: 0.4, cy: 0.16, cz: side * 0.17, rx: 0.4, ry: 0.33, rz: 0.25, kind: "frontal" },
    { cx: 0.0, cy: 0.3, cz: side * 0.17, rx: 0.38, ry: 0.33, rz: 0.26, kind: "parietal" },
    { cx: -0.42, cy: 0.1, cz: side * 0.155, rx: 0.34, ry: 0.29, rz: 0.24, kind: "occipital" },
    { cx: 0.16, cy: -0.2, cz: side * 0.19, rx: 0.42, ry: 0.21, rz: 0.25, kind: "temporal" },
  );
}
SHAPES.push(
  // Cerebellum tucked under the occipital lobe.
  { cx: -0.44, cy: -0.355, cz: 0, rx: 0.25, ry: 0.175, rz: 0.24, kind: "cerebellum" },
  // Brainstem: midbrain, pons and a short medulla.
  { cx: -0.12, cy: -0.22, cz: 0, rx: 0.13, ry: 0.14, rz: 0.11, kind: "brainstem" },
  { cx: -0.2, cy: -0.36, cz: 0, rx: 0.12, ry: 0.16, rz: 0.11, kind: "brainstem" },
  { cx: -0.18, cy: -0.56, cz: 0, rx: 0.1, ry: 0.18, rz: 0.085, kind: "brainstem" },
);

function insideShape(s: Shape, x: number, y: number, z: number): boolean {
  const dx = (x - s.cx) / s.rx;
  const dy = (y - s.cy) / s.ry;
  const dz = (z - s.cz) / s.rz;
  return dx * dx + dy * dy + dz * dz <= 1;
}

function inside(x: number, y: number, z: number): number {
  for (let i = 0; i < SHAPES.length; i++) {
    if (insideShape(SHAPES[i], x, y, z)) return i;
  }
  return -1;
}

/** Major anatomical clefts. Removed after surface extraction so they stay empty. */
function fissureBlocked(x: number, y: number, z: number): boolean {
  // Longitudinal fissure between the two hemispheres.
  if (Math.abs(z) < 0.034 && y > 0.02) return true;
  // Lateral (Sylvian) fissure: oblique cleft separating the temporal lobe.
  if (x >= -0.1 && x <= 0.62) {
    const yc = -0.08 - 0.32 * (x - 0.5);
    if (Math.abs(y - yc) < 0.03) return true;
  }
  // Transverse fissure between the occipital lobe and the cerebellum.
  if (x < -0.2 && Math.abs(y + 0.185) < 0.025) return true;
  // Central sulcus: surface groove on the lateral sides.
  if (x >= 0.04 && x <= 0.15) {
    const yc = 0.64 - 4.7 * (x - 0.04);
    if (Math.abs(y - yc) < 0.026 && Math.abs(z) > 0.06) return true;
  }
  return false;
}

function foldField(x: number, y: number, z: number, kind: Shape["kind"]): number {
  if (kind === "cerebellum") {
    // Fine horizontal folia.
    return 0.85 * Math.sin(20 * y + 3.2 * x) * Math.cos(5 * x - 2 * z) + 0.25 * Math.sin(9 * z + 4 * x);
  }
  return (
    Math.sin(6.4 * x + 1.7 * z + 0.5 * y) * Math.sin(5.1 * y - 1.3 * x + 1.8 * z) +
    0.64 * Math.cos(4.9 * y + 2.5 * z - 1.5 * x + 0.6) +
    0.42 * Math.sin(9.4 * x - 2.7 * y + 1.4 * z)
  );
}

// Fixed three-quarter lateral view: anterior faces left, a little superior tilt
// exposes both hemispheres and the longitudinal fissure.
const VIEW_YAW = 0.36;
const VIEW_PITCH = 0.15;
const COS_YAW = Math.cos(VIEW_YAW);
const SIN_YAW = Math.sin(VIEW_YAW);
const COS_PITCH = Math.cos(VIEW_PITCH);
const SIN_PITCH = Math.sin(VIEW_PITCH);

let cachedCloud: Cloud | null = null;

function buildCloud(): Cloud {
  if (cachedCloud) return cachedCloud;
  const dots: Dot[] = [];
  let seed = 0;
  for (let x = -0.84; x <= 0.84; x += GRID) {
    for (let y = -0.86; y <= 0.68; y += GRID) {
      for (let z = -0.46; z <= 0.46; z += GRID) {
        const idx = inside(x, y, z);
        if (idx < 0) continue;
        // Single shell layer: keep lattice points that touch the outside.
        const surface =
          inside(x + GRID, y, z) < 0 ||
          inside(x - GRID, y, z) < 0 ||
          inside(x, y + GRID, z) < 0 ||
          inside(x, y - GRID, z) < 0 ||
          inside(x, y, z + GRID) < 0 ||
          inside(x, y, z - GRID) < 0;
        if (!surface) continue;
        if (fissureBlocked(x, y, z)) continue;

        const s = SHAPES[idx];
        let nx = (x - s.cx) / (s.rx * s.rx);
        let ny = (y - s.cy) / (s.ry * s.ry);
        let nz = (z - s.cz) / (s.rz * s.rz);
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;

        const f = foldField(x, y, z, s.kind) / 2.05;
        const crease = Math.abs(f);
        // Gyri displace the surface along its normal; sulci leave dots dim.
        const bump = f * 0.03;
        const px = x + nx * bump;
        const py = y + ny * bump;
        const pz = z + nz * bump;

        // Project into the fixed lateral three-quarter view.
        const xr = px * COS_YAW - pz * SIN_YAW;
        const zr = px * SIN_YAW + pz * COS_YAW;
        const yr = py * COS_PITCH - zr * SIN_PITCH;
        const z2 = py * SIN_PITCH + zr * COS_PITCH;

        const vnx0 = nx * COS_YAW - nz * SIN_YAW;
        const vnz0 = nx * SIN_YAW + nz * COS_YAW;
        const vny = ny * COS_PITCH - vnz0 * SIN_PITCH;
        const vnz = ny * SIN_PITCH + vnz0 * COS_PITCH;

        // Drop back-facing surface dots: they can never show on the near side.
        if (vnz < -0.1) continue;

        const groove = 0.1 + 0.9 * Math.min(1, Math.max(0, (crease - 0.07) / 0.22));
        const weight = 0.35 + 0.65 * (crease < 0.08 ? 0.4 : 1);
        seed = (Math.imul(seed + 1, 1664525) + 1013904223) >>> 0;
        dots.push({
          x: -xr,
          y: yr,
          z: z2,
          nx: -vnx0,
          ny: vny,
          nz: vnz,
          groove,
          weight,
          phase: ((seed & 0xffff) / 0xffff) * Math.PI * 2,
        });
      }
    }
  }
  // Back to front so nearer dots always paint on top.
  dots.sort((a, b) => a.z - b.z);
  cachedCloud = { dots };
  return cachedCloud;
}

// Directional light from upper-left-front in view space.
const LX = -0.45;
const LY = 0.72;
const LZ = 0.52;

// Scroll inertia tuning (all values are applied inside the projection only:
// the canvas element and its container are never translated or scaled).
const VEL_MAX = 2800; // px/s clamp on raw scroll velocity
const ACC_MAX = 12000; // px/s^2 clamp on scroll acceleration
const VEL_DAMP = 5.5; // 1/s exponential damping of velocity once scrolling stops
const ACC_DAMP = 7; // 1/s exponential damping of acceleration
const ROT_FROM_VEL = 0.000085; // rad per px/s of scroll inertia (yaw)
const ROT_FROM_VEL_MAX = 0.13;
const PITCH_FROM_ACC = 0.00001; // rad per px/s^2 (perspective pitch)
const PITCH_FROM_ACC_MAX = 0.06;
const PERSP_FROM_ACC = 0.0000032; // focal shift per px/s^2
const PERSP_FROM_ACC_MAX = 0.03;
const FLOW_FROM_VEL = 0.000011; // normalized dot displacement per px/s
const FLOW_FROM_VEL_MAX = 0.028;
const DEPTH_FROM_VEL = 0.000007; // depth redistribution per px/s
const DEPTH_FROM_VEL_MAX = 0.12;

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
  const ampRef = useRef(0);
  const stateRef = useRef<BrainState>(state);
  const tiltRef = useRef({ x: 0, y: 0 });
  const densityRef = useRef(density);

  // Keep the animated inputs in refs so the render loop never restarts.
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    densityRef.current = density;
  }, [density]);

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
    const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let reduceMotion = reduced.matches;
    let dark = darkQuery.matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // The visible brain stays `size`, but the drawing surface is OVERSCAN times
    // larger on each side: rotation, perspective and particle displacement move
    // dots past the resting silhouette, and without this margin the canvas edge
    // clipped the cortex during hover and scroll.
    const px = Math.round(size * dpr * OVERSCAN);
    canvas.width = px;
    canvas.height = px;

    const scale = size * dpr * 0.57;
    const half = px / 2;
    const cyOffset = -0.09;
    const dots = cloud.dots;

    let rafId = 0;
    let running = false;
    let visible = true;
    let last = 0;
    let lastDraw = 0;
    let clock = 0;
    let smoothed = 0;
    const scrollRef = { x: 0, y: 0 };
    // Scroll inertia: signed velocity, acceleration and directional flow.
    let prevScrollY = typeof window !== "undefined" ? window.scrollY : 0;
    let scrollVel = 0;
    let scrollAcc = 0;
    let prevScrollVel = 0;
    let flowX = 0;
    let flowY = 0;
    let perspShift = 0;
    let depthShift = 0;

    const draw = (now: number, staticFrame: boolean) => {
      const dt = staticFrame ? 0 : last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const s = staticFrame ? "idle" : stateRef.current;
      const targetAmp = staticFrame ? 0 : Math.max(0, Math.min(1, ampRef.current));
      smoothed += (targetAmp - smoothed) * Math.min(1, dt * 12);

      clock += dt;
      const t = staticFrame ? 0 : clock;

      const breathAmp = staticFrame
        ? 0
        : s === "idle"
          ? 0.014
          : s === "hover"
            ? 0.02
            : 0.016;
      const speed = staticFrame
        ? 0
        : s === "thinking"
          ? 2.1
          : s === "listening"
            ? 1.1
            : s === "speaking"
              ? 1.5
              : s === "hover"
                ? 0.7
                : 0.55;

      const breath = 1 + Math.sin(t * speed * 1.6) * breathAmp;
      const activity = staticFrame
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
      const level = !staticFrame && (s === "listening" || s === "speaking") ? smoothed : 0;

      // Scroll inertia: measure signed velocity and acceleration from the
      // native scroll position, damp both exponentially, and decay to exact
      // rest shortly after scrolling stops. No listener, no layout read cost.
      if (staticFrame) {
        scrollRef.x = 0;
        scrollRef.y = 0;
        prevScrollY = 0;
        scrollVel = 0;
        scrollAcc = 0;
        prevScrollVel = 0;
        flowX = 0;
        flowY = 0;
        perspShift = 0;
        depthShift = 0;
      } else {
        const nowScrollY = window.scrollY;
        const rawVel = dt > 0.0005 ? (nowScrollY - prevScrollY) / dt : 0;
        prevScrollY = nowScrollY;
        const velTarget = Math.max(-VEL_MAX, Math.min(VEL_MAX, rawVel));
        if (rawVel === 0) {
          // Inertial coasting: decay smoothly to exact rest after scrolling stops.
          scrollVel *= Math.exp(-dt * VEL_DAMP);
          scrollAcc *= Math.exp(-dt * ACC_DAMP);
        } else {
          const kVel = 1 - Math.exp(-dt * 9);
          scrollVel += (velTarget - scrollVel) * kVel;
          const rawAcc = (scrollVel - prevScrollVel) / Math.max(dt, 0.008);
          const accTarget = Math.max(-ACC_MAX, Math.min(ACC_MAX, rawAcc));
          const kAcc = 1 - Math.exp(-dt * ACC_DAMP);
          scrollAcc += (accTarget - scrollAcc) * kAcc;
        }
        prevScrollVel = scrollVel;
        // Snap to exact zero so the resting frame is deterministic again.
        if (rawVel === 0 && Math.abs(scrollVel) < 2) scrollVel = 0;
        if (rawVel === 0 && Math.abs(scrollAcc) < 20) scrollAcc = 0;

        // Legacy directional nudge (setBrainScrollInput), damped to neutral.
        scrollRef.x += (scrollTargetX - scrollRef.x) * Math.min(1, dt * 6);
        scrollRef.y += (scrollTargetY - scrollRef.y) * Math.min(1, dt * 6);
        const decay = Math.exp(-dt * 2.6);
        scrollTargetX *= decay;
        scrollTargetY *= decay;
        if (Math.abs(scrollTargetX) < 0.001) scrollTargetX = 0;
        if (Math.abs(scrollTargetY) < 0.001) scrollTargetY = 0;

        flowY = Math.max(-FLOW_FROM_VEL_MAX, Math.min(FLOW_FROM_VEL_MAX, -scrollVel * FLOW_FROM_VEL));
        flowX = Math.max(-FLOW_FROM_VEL_MAX, Math.min(FLOW_FROM_VEL_MAX, scrollRef.x * 0.012));
        perspShift = Math.max(-PERSP_FROM_ACC_MAX, Math.min(PERSP_FROM_ACC_MAX, scrollAcc * PERSP_FROM_ACC));
        depthShift = Math.max(-DEPTH_FROM_VEL_MAX, Math.min(DEPTH_FROM_VEL_MAX, scrollVel * DEPTH_FROM_VEL));
      }

      // Perspective: gentle ambient sway, hover tilt and scroll inertia
      // (a few degrees only, never enough to lose the anatomical read).
      const tilt = tiltRef.current;
      const rotY = staticFrame
        ? 0
        : (s === "hover" || s === "active" ? 0.07 : 0.025) * Math.sin(t * 0.55) +
          tilt.x * 0.28 +
          scrollRef.x * 0.06 +
          Math.max(-ROT_FROM_VEL_MAX, Math.min(ROT_FROM_VEL_MAX, scrollVel * ROT_FROM_VEL));
      const rotX = staticFrame
        ? 0
        : (s === "hover" || s === "active" ? 0.035 : 0.012) * Math.cos(t * 0.4) +
          tilt.y * 0.2 +
          scrollRef.y * 0.055 +
          Math.max(-PITCH_FROM_ACC_MAX, Math.min(PITCH_FROM_ACC_MAX, scrollAcc * PITCH_FROM_ACC));
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const focal = 0.16 + perspShift;

      const dotScale = staticFrame
        ? 1
        : 1 + (s === "hover" ? 0.06 : s === "active" ? 0.04 : 0) + level * 0.1;
      const densityNow = Math.max(0.15, Math.min(1, densityRef.current));

      ctx.clearRect(0, 0, px, px);

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        // Density gate: lower density shows fewer dots (attachment reading state).
        if (d.weight * densityNow < 0.18 + (1 - densityNow) * 0.4) continue;

        // Coordinated density wave: a travelling ripple through the cloud.
        const wave = staticFrame
          ? 0
          : activity
            ? Math.sin(t * (speed * 2.4) - (d.x * 3.1 + d.y * 1.7 + d.z * 1.2)) * activity
            : 0;
        const pulse = staticFrame ? 0 : level * Math.sin(t * 8 - (d.x + d.y) * 3.4);

        const sc = breath * (1 + wave * 0.025 + pulse * 0.02) * dotScale;
        const x = d.x * sc;
        const y = d.y * sc;
        const z = d.z * sc;

        const xz = x * cosY + z * sinY;
        const zz = -x * sinY + z * cosY;
        const yy = y * cosX - zz * sinX;
        const zz2 = y * sinX + zz * cosX;

        // Directional lighting from the rotated normal.
        const nxy = d.nx * cosY + d.nz * sinY;
        const nzz = -d.nx * sinY + d.nz * cosY;
        const nyy = d.ny * cosX - nzz * sinX;
        const nz2 = d.ny * sinX + nzz * cosX;
        const light = 0.34 + 0.66 * Math.max(0, nxy * LX + nyy * LY + nz2 * LZ);
        const depth = Math.max(0, Math.min(1, (zz2 + 0.8) / 1.6 + depthShift));

        const persp = 1 / (1 - zz2 * focal);
        const depthParallax = 0.45 + 0.55 * depth;
        const sx = half + xz * persp * scale + flowX * depthParallax * scale;
        const sy = half - (yy - cyOffset) * persp * scale + flowY * depthParallax * scale;

        const brightness = light * 0.72 + depth * 0.22 + wave * 0.14 + level * 0.16;
        let colorIdx = Math.min(4, Math.max(0, Math.floor(brightness * 5)));
        let alpha = Math.max(
          0.05,
          Math.min(0.96, (0.22 + light * 0.52 + depth * 0.2 + level * 0.12 + wave * 0.08) * d.groove),
        );
        if (dark) {
          colorIdx = Math.min(4, Math.max(2, colorIdx + 2));
          alpha *= 0.85;
        }

        const dotSize = Math.max(
          1,
          Math.round(px * (0.013 + light * 0.011 + depth * 0.005 + level * 0.006)),
        );
        ctx.globalAlpha = alpha;
        ctx.fillStyle = HEAVEN_BLUE[colorIdx];
        ctx.fillRect(
          Math.round(sx - dotSize / 2),
          Math.round(sy - dotSize / 2),
          dotSize,
          dotSize,
        );
      }
      ctx.globalAlpha = 1;
    };

    const render = (now: number) => {
      if (!running) return;
      rafId = requestAnimationFrame(render);
      if (!visible) return;
      const s = stateRef.current;
      const scrollActive =
        Math.abs(scrollVel) > 0.5 ||
        Math.abs(scrollAcc) > 0.5 ||
        Math.abs(scrollTargetX) > 0.001 ||
        Math.abs(scrollTargetY) > 0.001;
      const active = s !== "idle" || smoothed > 0.01 || ampRef.current > 0.01 || scrollActive;
      // Idle breathing runs at 30fps; active states and scroll inertia run at full rate.
      if (!active && now - lastDraw < 30) return;
      lastDraw = now;
      draw(now, false);
    };

    const start = () => {
      if (running || reduceMotion) return;
      running = true;
      last = 0;
      rafId = requestAnimationFrame(render);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(rafId);
    };

    const drawStatic = () => {
      draw(0, true);
    };

    const onReduce = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
      if (reduceMotion) {
        stop();
        drawStatic();
      } else {
        start();
      }
    };
    const onDark = (e: MediaQueryListEvent) => {
      dark = e.matches;
      if (reduceMotion) drawStatic();
    };
    reduced.addEventListener("change", onReduce);
    darkQuery.addEventListener("change", onDark);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          if (visible) start();
          else stop();
        },
        { threshold: 0.01 },
      );
      io.observe(canvas);
    }
    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) start();
      else stop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    if (reduceMotion) drawStatic();
    else start();

    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onReduce);
      darkQuery.removeEventListener("change", onDark);
    };
  }, [size]);

  return (
    <span
      style={{ position: "relative", display: "block", width: size, height: size, pointerEvents: "none" }}
    >
      <canvas
        ref={canvasRef}
        className={className}
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: size * OVERSCAN,
          height: size * OVERSCAN,
          transform: "translate(-50%, -50%)",
          display: "block",
          pointerEvents: "none",
        }}
        aria-hidden="true"
      />
    </span>
  );
}
