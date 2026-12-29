"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { aiPathFor, basePath, markdownCardFor } from "@/lib/ai-view";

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

const VIEW_KEY = "mattiaciuni:representation";
const FALLBACK_TOOLTIP =
  "<p>HUMAN: full HTML page with CSS and JavaScript.</p>" +
  "<p>AI: lightweight semantic HTML with one small stylesheet and no JavaScript.</p>" +
  "<p>RAW: pure Markdown for reading and copying.</p>" +
  "<p>MCP: public knowledge as a read-only Model Context Protocol server.</p>" +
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

function remember(value: "human" | "ai" | "raw") {
  try {
    window.localStorage.setItem(VIEW_KEY, value);
  } catch {
    // Storage can be disabled; links still work.
  }
}

export default function ViewSwitch() {
  const pathname = usePathname() ?? "/";
  const [metrics, setMetrics] = useState<MetricsFile | null>(null);
  const [tip, setTip] = useState<"human" | "ai" | "raw" | "mcp">("human");
  const base = basePath(pathname);
  const hidden = base.startsWith("/admin") || base.startsWith("/link") || base.startsWith("/nda");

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

  // Human-facing persistence without cookies for machine access. Machine and
  // browser requests without JavaScript still get the default HTML or the
  // explicit /ai/ / .md URL. Only an explicit click on this selector is stored.
  useEffect(() => {
    if (hidden) return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "human") {
        window.localStorage.setItem(VIEW_KEY, "human");
        params.delete("view");
        const query = params.toString();
        window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
        return;
      }
      const stored = window.localStorage.getItem(VIEW_KEY);
      if (stored === "ai") {
        const target = aiPathFor(pathname);
        if (window.location.pathname !== target) window.location.replace(target);
      } else if (stored === "raw") {
        const target = markdownCardFor(pathname);
        if (window.location.pathname !== target) window.location.replace(target);
      }
    } catch {
      // No storage or history access: keep the current Human View.
    }
  }, [hidden, pathname]);

  if (hidden) return null;

  const locale = ["it", "fr", "es", "de"].find((item) => pathname.startsWith(`/${item}/`));
  const mcpHref = locale ? `/${locale}/mcp/` : "/mcp/";
  const aiHref = aiPathFor(pathname);
  const rawHref = markdownCardFor(pathname);
  const current = metrics?.pages?.[base] || metrics?.pages?.[`${base}/`] || metrics?.summary;
  const html =
    tip === "mcp"
      ? "<p>MCP: this site's public knowledge as a read-only Model Context Protocol server.</p>" +
        "<p>Search, fetch and explore documents from any compatible client. No keys, no accounts, no cookies.</p>" +
        '<p class="mt-1 border-t border-[#69B8ED]/20 pt-1 text-[9px] opacity-80">Endpoint and tools: /mcp/</p>'
      : tip === "raw"
        ? "<p>RAW: the same page as plain Markdown, for reading and copying.</p>" +
          "<p>Served at the .md URL or when a client sends Accept: text/markdown.</p>"
        : tip === "ai"
          ? "<p>AI View: the same page as pure semantic HTML, one small stylesheet, no JavaScript, no images.</p>" +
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
          onClick={() => remember("human")}
          onMouseEnter={() => setTip("human")}
          onFocus={() => setTip("human")}
          className="rounded-full bg-[#69B8ED]/15 px-2 py-[5px] text-[#0877D8] outline-none focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          HUMAN
        </button>
        <a
          href={aiHref}
          onClick={() => remember("ai")}
          onMouseEnter={() => setTip("ai")}
          onFocus={() => setTip("ai")}
          aria-label="AI — lightweight semantic HTML"
          className="rounded-full px-2 py-[5px] text-[#0877D8] outline-none transition-opacity hover:opacity-65 focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          AI
        </a>
        <a
          href={rawHref}
          onClick={() => remember("raw")}
          onMouseEnter={() => setTip("raw")}
          onFocus={() => setTip("raw")}
          aria-label="RAW — Markdown"
          className="rounded-full px-2 py-[5px] text-[#0877D8] outline-none transition-opacity hover:opacity-65 focus-visible:ring-2 focus-visible:ring-[#69B8ED] dark:text-[#69B8ED]"
        >
          RAW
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
        className="pointer-events-none absolute bottom-full right-0 z-[70] mb-2 w-[17.5rem] max-w-[calc(100vw-3rem)] rounded-md border border-[#69B8ED]/30 bg-white/85 px-2.5 py-2 font-pixel text-[10px] leading-[1.6] text-[#0877D8] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-black/60 dark:text-[#69B8ED]"
      >
        <div data-view-tooltip-inner suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
