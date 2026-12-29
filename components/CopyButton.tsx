"use client";

import { useState } from "react";

export function CopyButton({ value, label = "Copy", className = "" }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "true");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch {
        /* clipboard unavailable */
      }
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#69B8ED]/30 bg-[#E6F5FF] px-2.5 py-1 font-pixel text-[10px] leading-none text-[#0877D8] transition-colors hover:bg-[#D7ECFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:bg-[#69B8ED]/15 dark:text-[#69B8ED] ${className}`}
      aria-live="polite"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
