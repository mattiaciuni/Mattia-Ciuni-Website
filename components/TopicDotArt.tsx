"use client";

import { useEffect, useRef } from "react";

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
    const colors = ["#E6F5FF", "#8FCDF4", "#69B8ED", "#398ED5", "#0877D8"];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = (seed * (x + 1) * (y + 1) * 9301 + 49297) % 233280;
        const r = v / 233280;
        if (r > 0.55) continue;
        const colorIdx = Math.floor(((seed >> (x + y)) & 0xff) % colors.length);
        const dotSize = cell * (0.2 + r * 0.5);
        ctx.fillStyle = colors[colorIdx];
        ctx.fillRect(x * cell + (cell - dotSize) / 2, y * cell + (cell - dotSize) / 2, dotSize, dotSize);
      }
    }
  }, [label, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}
