"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { aiPathFor, basePath } from "@/lib/ai-view";

type PageMetrics = {
  humanRawTokens: number;
  humanContentTokens: number;
  aiRawTokens: number;
  aiContentTokens: number;
  savedRawTokens: number;
  reductionPercent: number;
  humanBytes: number;
  aiBytes: number;
};

type MetricsFile = {
  tokenizer: string;
  pages: Record<string, PageMetrics>;
  summary?: PageMetrics;
};

export default function ViewSwitch() {
  const pathname = usePathname() ?? "/";
  const [metrics, setMetrics] = useState<MetricsFile | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/ai/metrics.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && data && data.pages) setMetrics(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const base = basePath(pathname);
  if (base.startsWith("/admin") || base.startsWith("/link") || base.startsWith("/nda")) return null;
  const aiHref = aiPathFor(pathname);
  const current = metrics?.pages?.[base] || metrics?.pages?.[`${base}/`] || metrics?.summary;
  const humanCurrent = base === "/" || base === "/about" || base === "/thoughts" || base.startsWith("/thoughts/") || base.startsWith("/notes") || base.startsWith("/feedback") || base.startsWith("/work");

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <div className="inline-flex items-center rounded-full border border-[#69B8ED]/25 bg-white/65 p-0.5 font-pixel text-[10px] leading-none shadow-sm backdrop-blur-md dark:bg-black/40">
        <button
          type="button"
          aria-current="page"
          aria-describedby="view-switch-tooltip"
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="rounded-full bg-[#69B8ED]/15 px-2 py-[5px] text-[#0877D8] outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          Human View
        </button>
        <a
          href={aiHref}
          className="rounded-full px-2 py-[5px] text-gray-1000 outline-none hover:text-[#0877D8] focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-gray-100 dark:hover:text-[#69B8ED]"
        >
          AI View
        </a>
      </div>
      {open && current && humanCurrent ? (
        <div
          id="view-switch-tooltip"
          role="tooltip"
          className="absolute bottom-full left-0 z-[70] mb-2 w-[17.5rem] max-w-[calc(100vw-3rem)] rounded-md border border-[#69B8ED]/30 bg-white/85 px-2.5 py-2 font-pixel text-[10px] leading-[1.6] text-[#0877D8] shadow-sm backdrop-blur-md dark:bg-black/60 dark:text-[#69B8ED]"
        >
          <p>Human View: {current.humanRawTokens.toLocaleString("en-US")} tokens (raw HTML)</p>
          <p>AI View: {current.aiRawTokens.toLocaleString("en-US")} tokens (raw HTML)</p>
          <p>
            Saved: {current.savedRawTokens.toLocaleString("en-US")} tokens · {current.reductionPercent}% less markup
          </p>
          <p>
            Response size: {(current.humanBytes / 1024).toFixed(1)} KB → {(current.aiBytes / 1024).toFixed(1)} KB
          </p>
          <p className="mt-1 border-t border-[#69B8ED]/20 pt-1 text-[9px] opacity-80">
            Extracted content: {current.humanContentTokens.toLocaleString("en-US")} → {current.aiContentTokens.toLocaleString("en-US")} tokens. Estimate at ~4 characters per token; providers tokenize differently.
          </p>
        </div>
      ) : null}
    </div>
  );
}
