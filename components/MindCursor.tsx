"use client";
import { useEffect, useRef } from "react";

export default function MindCursor({ x, y, visible }: { x: number; y: number; visible: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible) {
      el.style.transition = "transform 0.6s cubic-bezier(0.25, 0.1, 0.25, 1), opacity 0.3s";
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.opacity = "1";
    } else {
      el.style.opacity = "0";
    }
  }, [x, y, visible]);

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed z-[9999] opacity-0"
      style={{ left: 0, top: 0, willChange: "transform, opacity" }}
      aria-hidden="true"
    >
      <div className="flex items-center gap-1">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M2 2 L2 12 L5 9 L7 13 L9 12 L7 8 L11 8 Z" fill="#398ED5" stroke="#0877D8" strokeWidth="0.5" />
        </svg>
        <span className="rounded bg-[#398ED5]/90 px-1.5 py-0.5 text-[9px] font-medium text-white">Mind</span>
      </div>
    </div>
  );
}