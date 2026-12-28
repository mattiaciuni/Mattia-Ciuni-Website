"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type Announcement = { text: string; href: string };

const ANNOUNCEMENTS: Announcement[] = [
  { text: "The internet connected people. We're connecting minds.", href: "/" },
  { text: "Mattia Ciuni — Founder of ToMinds.", href: "/about" },
  { text: "Building the next era of human intelligence.", href: "/work/tominds" },
  { text: "Human intelligence deserves a new economy.", href: "/thoughts" },
  { text: "Become a Minder. Build what comes next.", href: "/careers" },
  { text: "We're building something generational.", href: "/careers" },
];

export default function AnnouncementPill() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Rotation
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % ANNOUNCEMENTS.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [paused]);

  // Particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    type Particle = { x: number; y: number; vx: number; vy: number; r: number; a: number; phase: number };
    const particles: Particle[] = [];
    const count = 40;
    const w = () => canvas.width / dpr;
    const h = () => canvas.height / dpr;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w(),
        y: Math.random() * h(),
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        r: 0.6 + Math.random() * 1.4,
        a: 0.2 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      });
    }

    let t = 0;
    const draw = () => {
      const width = w();
      const height = h();
      ctx.clearRect(0, 0, width, height);
      t += 0.016;
      for (const p of particles) {
        if (!reducedMotion.current && !paused) {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += 0.02;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
        }
        const alpha = p.a * (0.6 + 0.4 * Math.sin(p.phase));
        // blue to white fade based on x
        const ratio = p.x / width;
        const blue = Math.round(8 + (255 - 8) * ratio);
        const green = Math.round(119 + (255 - 119) * ratio);
        const red = Math.round(8 + (255 - 8) * ratio);
        ctx.fillStyle = `rgba(${red},${green},${blue},${alpha})`;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.r * 2), Math.round(p.r * 2));
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [paused]);

  const current = ANNOUNCEMENTS[index];

  const handlePause = useCallback(() => setPaused(true), []);
  const handleResume = useCallback(() => setPaused(false), []);

  return (
    <div className="flex justify-center px-4 py-3">
      <Link
        href={current.href}
        onMouseEnter={handlePause}
        onMouseLeave={handleResume}
        onFocus={handlePause}
        onBlur={handleResume}
        className="group relative inline-flex h-9 items-center gap-2 overflow-hidden rounded-full border border-[#69B8ED]/30 bg-white/80 px-4 text-[12px] font-pixel text-[#0877D8] shadow-sm backdrop-blur-sm transition-colors hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
        style={{ width: "fit-content", maxWidth: "calc(100vw - 2rem)" }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <span className="relative z-10 whitespace-nowrap">{current.text}</span>
        <span
          aria-hidden="true"
          className="relative z-10 inline-block transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </Link>
    </div>
  );
}
