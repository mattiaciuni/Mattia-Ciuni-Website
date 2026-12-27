"use client";

import { useEffect, useRef } from "react";

export type UnderlineRect = { x: number; y: number; width: number; height: number };

interface MindCursorProps {
  /** Viewport coordinates of the point the Mind is drawing attention to. */
  x: number;
  y: number;
  visible: boolean;
  /** Rects of the supporting passage, underlined in Heaven Blue. */
  underline?: UnderlineRect[];
}

/**
 * The independent Heaven Blue Mind cursor.
 *
 * It never replaces the visitor's real cursor: it is a second, pointer-events
 * free marker that points at the passage it is citing.
 */
export default function MindCursor({ x, y, visible, underline = [] }: MindCursorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const firstRun = useRef(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible) {
      // Jump to the first position, then glide on later moves.
      el.style.transition = firstRun.current ? "opacity 200ms linear" : "transform 280ms cubic-bezier(0.22, 0.61, 0.36, 1), opacity 200ms linear";
      firstRun.current = false;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.style.opacity = "1";
    } else {
      firstRun.current = true;
      el.style.transition = "opacity 220ms linear";
      el.style.opacity = "0";
    }
  }, [x, y, visible]);

  return (
    <>
      {underline.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[9990]" aria-hidden="true">
          {underline.map((rect, index) => (
            <span
              key={`${rect.x}-${rect.y}-${index}`}
              className="absolute rounded-full motion-safe:animate-[mind-underline_320ms_ease-out_1]"
              style={{
                left: rect.x,
                top: rect.y + rect.height - 1,
                width: rect.width,
                height: 2,
                background: "linear-gradient(90deg,#0877D8,#69B8ED)",
                transformOrigin: "left center",
              }}
            />
          ))}
        </div>
      )}
      <div
        ref={ref}
        className="pointer-events-none fixed left-0 top-0 z-[9999] opacity-0"
        data-mind-cursor=""
        style={{ willChange: "transform, opacity" }}
        aria-hidden="true"
      >
        <div className="flex items-start gap-1">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="-translate-x-[2px] -translate-y-[1px]">
            <path d="M2.5 1.5 L2.5 13.2 L6.1 9.9 L8.3 14.6 L10.4 13.7 L8.2 9.1 L13 9.1 Z" fill="#69B8ED" stroke="#0877D8" strokeWidth="1" strokeLinejoin="round" />
          </svg>
          <span className="mt-[10px] rounded-full bg-[#398ED5] px-1.5 py-[1px] text-[9px] font-medium leading-[13px] tracking-wide text-white">
            Mind
          </span>
        </div>
      </div>
    </>
  );
}
