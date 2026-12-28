"use client";

import { useEffect, useRef } from "react";
import { dotColorCss } from "@/lib/generative-dots";

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function TopicDotArt({ label, size = 40 }: { label: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);
    const seed = hash(label);
    const cols = 6;
    const rows = 6;
    const cell = size / cols;
    // Square microdots with continuous Heaven Blue interpolation (Ice -> Deep).
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = (seed * (x + 1) * (y + 1) * 9301 + 49297) % 233280;
        const r = v / 233280;
        const light = 0.35 + 0.65 * (1 - (x + y) / (cols + rows - 2));
        if (r > 0.35 + light * 0.4) continue;
        const heat = Math.min(1, Math.max(0, 0.18 + (1 - light) * 0.55 + r * 0.25));
        const alpha = 0.35 + r * 0.55;
        const dotSize = Math.max(1, Math.round(cell * (0.22 + r * 0.5)));
        ctx.fillStyle = dotColorCss(heat, "light", alpha);
        const px = Math.round((x + 0.5) * cell - dotSize / 2);
        const py = Math.round((y + 0.5) * cell - dotSize / 2);
        ctx.fillRect(px, py, dotSize, dotSize);
      }
    }
  }, [label, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}
