import type { ReactNode } from "react";
import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";

export function IntelligenceShell({
  title,
  kicker,
  intro,
  children,
}: {
  title: string;
  kicker?: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main id="content" className="mx-auto max-w-[692px] px-6 py-12 leading-relaxed sm:py-24">
      <nav aria-label="Breadcrumb" className="mb-12 flex items-center gap-3 text-sm text-gray-1000">
        <HistoryBackButton fallbackLabel="Go back" /> <span aria-hidden="true">·</span>
        <Link href="/intelligence/" className="article-underline">Intelligence</Link>
        <span aria-hidden="true">·</span>
        <span aria-current="page">{title}</span>
      </nav>
      {kicker && <p className="mb-3 font-pixel text-[10px] uppercase text-[#0877D8] dark:text-[#69B8ED]">{kicker}</p>}
      <header className="mb-10">
        <h1 className="font-serif text-4xl font-medium leading-tight text-gray-1200 sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-[580px] text-text-paragraph">{intro}</p>
      </header>
      <div className="space-y-12">{children}</div>
      <p className="mt-16 border-t border-gray-300 pt-5 text-sm text-gray-1000">
        <Link href="/intelligence/" className="article-underline">All protocols and discovery surfaces</Link>
      </p>
    </main>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="mb-4 flex items-center gap-3 font-serif text-2xl font-medium leading-tight text-gray-1200">
        <span>{title}</span>
        <span className="h-px min-w-8 flex-1 bg-gray-300" aria-hidden="true" />
      </h2>
      <div className="space-y-4 text-text-paragraph">{children}</div>
    </section>
  );
}

export function CodeBlock({ children, language }: { children: string; language?: string }) {
  return (
    <pre className="overflow-x-auto rounded border border-gray-300 bg-gray-50 p-4 text-xs leading-relaxed text-gray-1200">
      <code data-language={language}>{children}</code>
    </pre>
  );
}

export function StatusBadge({ children, tone = "blue" }: { children: ReactNode; tone?: "blue" | "neutral" | "amber" }) {
  const tones = {
    blue: "border-[#69B8ED]/35 bg-[#69B8ED]/12 text-[#0877D8] dark:text-[#69B8ED]",
    neutral: "border-gray-300 bg-gray-50 text-gray-1000",
    amber: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 font-pixel text-[10px] leading-none ${tones[tone]}`}>
      {children}
    </span>
  );
}
