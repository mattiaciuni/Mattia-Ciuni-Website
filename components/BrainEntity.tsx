"use client";
import { useEffect, useRef, useCallback } from "react";

const HEAVEN_BLUE = ["#E6F5FF", "#8FCDF4", "#69B8ED", "#398ED5", "#0877D8"];

export type BrainState =
  | "idle" | "hover" | "focused" | "listening" | "recording"
  | "transcribing" | "reading" | "searching" | "thinking" | "generating"
  | "speaking" | "navigating" | "highlighting" | "interrupted"
  | "offline" | "preparing";

interface BrainEntityProps {
  state: BrainState;
  amplitude?: number; // 0-1 for mic/speech amplitude
  size?: number;
  className?: string;
}

// Brain silhouette point cloud (normalized 0-1 coordinates)
// Two hemispheres with sculptural depth
function generateBrainPoints(count: number): { x: number; y: number; z: number; size: number }[] {
  const points: { x: number; y: number; z: number; size: number }[] = [];
  for (let i = 0; i < count; i++) {
    // Parametric brain shape: two hemispheres
    const t = Math.random() * Math.PI * 2;
    const u = Math.random() * Math.PI;
    // Left hemisphere
    const side = Math.random() > 0.5 ? 1 : -1;
    const r = 0.35 + Math.random() * 0.1;
    const x = side * (0.15 + r * 0.5 * Math.sin(u) * Math.cos(t));
    const y = -0.1 + r * 0.6 * Math.cos(u) + (Math.random() - 0.5) * 0.1;
    const z = r * 0.4 * Math.sin(u) * Math.sin(t);
    const size = 1 + Math.random() * 2;
    // Only keep points that form brain silhouette
    const dist = Math.sqrt(x * x + (y + 0.1) * (y + 0.1) * 0.5 + z * z * 0.5);
    if (dist < 0.45 && Math.abs(x) < 0.4) {
      points.push({ x, y, z, size });
    }
  }
  return points;
}

const BRAIN_POINTS = generateBrainPoints(280);

export default function BrainEntity({ state, amplitude = 0, size = 48, className = "" }: BrainEntityProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const timeRef = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = size * dpr;
    const h = size * dpr;
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    timeRef.current += 0.016;
    const t = timeRef.current;

    // State parameters
    let density = 1;
    let speed = 1;
    let breathAmp = 0.02;
    let perspective = 0;
    let dotScale = 1;
    let activity = 0;

    switch (state) {
      case "idle":
        breathAmp = 0.015;
        speed = 0.5;
        break;
      case "hover":
        breathAmp = 0.025;
        perspective = 0.1;
        speed = 0.8;
        break;
      case "focused":
        breathAmp = 0.02;
        perspective = 0.05;
        dotScale = 1.1;
        break;
      case "listening":
        breathAmp = 0.02 + amplitude * 0.1;
        activity = amplitude;
        speed = 1 + amplitude;
        break;
      case "recording":
        breathAmp = 0.03;
        activity = 0.6;
        speed = 1.2;
        dotScale = 1.05;
        break;
      case "transcribing":
        activity = 0.4;
        speed = 1.5;
        break;
      case "reading":
        activity = 0.3;
        speed = 0.8;
        break;
      case "searching":
        activity = 0.5;
        speed = 1.3;
        break;
      case "thinking":
        activity = 0.7;
        speed = 1.8;
        breathAmp = 0.03;
        break;
      case "generating":
        activity = 0.8;
        speed = 2;
        breathAmp = 0.04;
        break;
      case "speaking":
        breathAmp = 0.02 + amplitude * 0.15;
        activity = amplitude * 0.8;
        speed = 1 + amplitude * 0.5;
        break;
      case "navigating":
        activity = 0.5;
        speed = 1.2;
        perspective = 0.15;
        break;
      case "highlighting":
        activity = 0.6;
        speed = 1;
        dotScale = 1.15;
        break;
      case "interrupted":
        breathAmp = 0.01;
        activity = 0.2;
        speed = 0.6;
        break;
      case "offline":
        density = 0.6;
        breathAmp = 0.01;
        speed = 0.3;
        dotScale = 0.9;
        break;
      case "preparing":
        activity = 0.4;
        speed = 1.2;
        breathAmp = 0.025;
        break;
    }

    // Reduced motion check
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      speed = 0.3;
      breathAmp = 0.005;
    }

    const cx = w / 2;
    const cy = h / 2;

    // Draw points
    for (let i = 0; i < BRAIN_POINTS.length; i++) {
      const pt = BRAIN_POINTS[i];
      // Breathing
      const breath = 1 + Math.sin(t * speed + i * 0.1) * breathAmp;
      // Activity ripple
      const ripple = activity > 0 ? Math.sin(t * speed * 2 + i * 0.3) * activity * 0.3 : 0;
      // Perspective rotation
      const rotY = perspective * Math.sin(t * 0.5);
      const rotX = perspective * 0.3 * Math.cos(t * 0.3);

      let x = pt.x * breath + ripple * 0.05;
      let y = pt.y * breath + ripple * 0.03;
      let z = pt.z * breath;

      // Apply rotation
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const xz = x * cosY + z * sinY;
      const zz = -x * sinY + z * cosY;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const yy = y * cosX - zz * sinX;
      const zz2 = y * sinX + zz * cosX;

      // Project to 2D
      const scale = (1 + zz2 * 0.5) * dotScale;
      const px = cx + xz * size * 0.8 * scale;
      const py = cy + yy * size * 0.8 * scale;

      // Depth-based opacity and size
      const depth = (zz2 + 0.5) / 1;
      const opacity = 0.3 + depth * 0.6;
      const dotSize = pt.size * scale * (0.8 + depth * 0.4) * dpr;

      // Color based on depth and state
      const colorIdx = Math.min(4, Math.floor(depth * 4 + (state === "speaking" ? amplitude : 0) * 2));
      const color = HEAVEN_BLUE[colorIdx];

      ctx.globalAlpha = opacity * (density);
      ctx.fillStyle = color;
      ctx.fillRect(px - dotSize / 2, py - dotSize / 2, dotSize, dotSize);
    }

    ctx.globalAlpha = 1;
    animRef.current = requestAnimationFrame(draw);
  }, [state, amplitude, size]);

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}