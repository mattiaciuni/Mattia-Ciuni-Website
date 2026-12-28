"use client";

import { useEffect, useState } from "react";

export default function GlobalTooltip() {
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hideTimer: number | null = null;

    const show = (value: string) => {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      setText(value);
      setVisible(true);
    };

    const hide = () => {
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setVisible(false), 120);
    };

    const handleOver = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest<HTMLElement>("[title],[data-tooltip]");
      if (!el) return;
      const value = el.getAttribute("data-tooltip") || el.getAttribute("title") || "";
      if (!value.trim()) return;
      // Prevent the native tooltip from ever showing.
      if (el.hasAttribute("title")) {
        el.setAttribute("data-tooltip", value);
        el.removeAttribute("title");
      }
      show(value);
    };

    const handleOut = (event: MouseEvent) => {
      const related = event.relatedTarget as Node | null;
      if (related && (related as HTMLElement).closest?.("[title],[data-tooltip]")) return;
      hide();
    };

    const handleFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest<HTMLElement>("[title],[data-tooltip]");
      if (!el) return;
      const value = el.getAttribute("data-tooltip") || el.getAttribute("title") || "";
      if (!value.trim()) return;
      if (el.hasAttribute("title")) {
        el.setAttribute("data-tooltip", value);
        el.removeAttribute("title");
      }
      show(value);
    };

    const handleBlur = () => hide();

    document.addEventListener("mouseover", handleOver, true);
    document.addEventListener("mouseout", handleOut, true);
    document.addEventListener("focusin", handleFocus, true);
    document.addEventListener("focusout", handleBlur, true);
    return () => {
      document.removeEventListener("mouseover", handleOver, true);
      document.removeEventListener("mouseout", handleOut, true);
      document.removeEventListener("focusin", handleFocus, true);
      document.removeEventListener("focusout", handleBlur, true);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible || !text) return null;

  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[70] top-[max(60px,env(safe-area-inset-top))] right-[max(12px,env(safe-area-inset-right))] md:right-[max(24px,env(safe-area-inset-right))] rounded-md border border-[#69B8ED]/30 bg-white/75 px-2.5 py-1 text-[11px] leading-none text-[#0877D8] shadow-sm backdrop-blur-md dark:bg-black/50 dark:text-[#69B8ED] font-pixel"
    >
      {text}
    </div>
  );
}