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

const FALLBACK_TOOLTIP =
  "<p>Human View: full HTML page with CSS and JavaScript.</p>" +
  "<p>AI View: pure semantic HTML with no CSS, no JavaScript and no images.</p>" +
  "<p>Token metrics: /ai/metrics.json</p>";

function tooltipHtml(m: PageMetrics): string {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    `<p>Human View: ${fmt(m.humanRawTokens)} tokens (raw HTML)</p>` +
    `<p>AI View: ${fmt(m.aiRawTokens)} tokens (raw HTML)</p>` +
    `<p>Saved: ${fmt(m.savedRawTokens)} tokens · ${m.reductionPercent}% less markup</p>` +
    `<p>Response size: ${(m.humanBytes / 1024).toFixed(1)} KB → ${(m.aiBytes / 1024).toFixed(1)} KB</p>` +
    `<p class="mt-1 border-t border-[#69B8ED]/20 pt-1 text-[9px] opacity-80">` +
    `Extracted content: ${fmt(m.humanContentTokens)} → ${fmt(m.aiContentTokens)} tokens. Estimate at ~4 characters per token; providers tokenize differently.</p>`
  );
}

export default function ViewSwitch() {
  const pathname = usePathname() ?? "/";
  const [metrics, setMetrics] = useState<MetricsFile | null>(null);
  const [tip, setTip] = useState<"human" | "ai" | "mcp">("human");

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
  const locale = ["it", "fr", "es", "de"].find((item) => pathname.startsWith(`/${item}/`));
  const mcpHref = locale ? `/${locale}/mcp/` : "/mcp/";
  const aiHref = aiPathFor(pathname);
  const current = metrics?.pages?.[base] || metrics?.pages?.[`${base}/`] || metrics?.summary;
  const html =
    tip === "mcp"
      ? "<p>MCP: this site's public knowledge as a read-only Model Context Protocol server.</p>" +
        "<p>Search, fetch and explore documents from any compatible client. No keys, no accounts, no cookies.</p>" +
        '<p class="mt-1 border-t border-[#69B8ED]/20 pt-1 text-[9px] opacity-80">Endpoint and tools: /mcp/</p>'
      : tip === "ai"
        ? "<p>AI View: the same page as pure semantic HTML, no CSS, no JavaScript and no images.</p>" +
          "<p>A leaner document for machines to read the content directly.</p>"
        : current
          ? tooltipHtml(current)
          : FALLBACK_TOOLTIP;

  return (
    <div className="group relative inline-flex items-center">
      <div className="inline-flex items-center rounded-full border border-[#69B8ED]/25 p-0.5 font-pixel text-[10px] leading-none">
        <button
          type="button"
          aria-current="page"
          aria-describedby="view-switch-tooltip"
          onMouseEnter={() => setTip("human")}
          onFocus={() => setTip("human")}
          className="rounded-full bg-[#69B8ED]/15 px-2 py-[5px] text-[#0877D8] outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          Human View
        </button>
        <a
          href={aiHref}
          onMouseEnter={() => setTip("ai")}
          onFocus={() => setTip("ai")}
          className="rounded-full px-2 py-[5px] text-[#0877D8] outline-none transition-opacity hover:opacity-65 focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          AI View
        </a>
        <a
          href={mcpHref}
          onMouseEnter={() => setTip("mcp")}
          onFocus={() => setTip("mcp")}
          className="rounded-full px-2 py-[5px] text-[#0877D8] outline-none transition-opacity hover:opacity-65 focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          MCP
        </a>
      </div>
      <div
        id="view-switch-tooltip"
        role="tooltip"
        suppressHydrationWarning
        className="pointer-events-none absolute bottom-full left-0 z-[70] mb-2 w-[17.5rem] max-w-[calc(100vw-3rem)] rounded-md border border-[#69B8ED]/30 bg-white/85 px-2.5 py-2 font-pixel text-[10px] leading-[1.6] text-[#0877D8] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-black/60 dark:text-[#69B8ED]"
      >
        <div data-view-tooltip-inner suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
