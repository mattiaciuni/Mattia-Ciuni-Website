"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * First-visit discovery annotation.
 *
 * Transparent editorial annotation — no card, no modal, no backdrop — with a
 * thin dotted Heaven Blue connector pointing at the brain. It stays until the
 * visitor interacts or dismisses it; there is no timer. The dismissal is
 * remembered locally (no account, no tracking).
 */

const STORAGE_KEY = "mind-discovery-dismissed";

type Copy = {
  headline: string;
  instructions: string;
  attribution: string;
  disclosure: string;
  dismiss: string;
};

const COPY: Record<string, Copy> = {
  en: {
    headline: "Explore my mind.",
    instructions: "Ask me anything. Type or talk.",
    attribution: "POWERED BY TOMINDS",
    disclosure:
      "This is Mattia Ciuni's AI-powered Personal Mind, built with ToMinds. Explore his published knowledge, ideas and perspectives through conversation. It is AI, not Mattia himself.",
    dismiss: "Dismiss",
  },
  it: {
    headline: "Esplora la mia mente.",
    instructions: "Chiedimi qualsiasi cosa. Scrivi o parla.",
    attribution: "POWERED BY TOMINDS",
    disclosure:
      "Questo è il Personal Mind di Mattia Ciuni, un'IA costruita con ToMinds. Esplora la sua conoscenza pubblicata, le idee e le prospettive attraverso la conversazione. È un'IA, non Mattia.",
    dismiss: "Chiudi",
  },
};

export function readDiscoveryDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissDiscovery(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* storage may be unavailable: the annotation simply shows again */
  }
}

interface DiscoveryAnnotationProps {
  language: string;
  /** The brain was activated: the annotation has done its job. */
  show: boolean;
  onDismiss: () => void;
}

export default function DiscoveryAnnotation({ language, show, onDismiss }: DiscoveryAnnotationProps) {
  const [ready, setReady] = useState(false);
  const [explain, setExplain] = useState(false);
  const copy = COPY[language] ?? COPY.en;

  useEffect(() => {
    // Small delay so the entrance reads as intentional, then stay.
    const timer = window.setTimeout(() => setReady(true), 260);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => {
    dismissDiscovery();
    onDismiss();
  }, [onDismiss]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  if (!show || !ready) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[7.25rem] z-30 flex justify-center px-4 motion-safe:animate-[mind-discovery-in_280ms_ease-out_1]"
      style={{ opacity: 1, transition: "opacity 240ms ease" }}
    >
      <div className="pointer-events-auto flex max-w-[min(360px,calc(100vw-2rem))] flex-col items-center text-center">
        {/* Thin dotted connector pointing up towards the brain */}
        <span aria-hidden="true" className="mb-2 flex h-8 flex-col items-center gap-[3px]">
          {Array.from({ length: 5 }).map((_, index) => (
            <span key={index} className="h-[2px] w-[2px] rounded-full bg-[#69B8ED]" style={{ opacity: 0.35 + index * 0.14 }} />
          ))}
        </span>
        <h2
          id="mind-discovery-title"
          className="font-serif text-[26px] leading-tight tracking-[-0.01em] text-[rgb(var(--tc-gray-1200))]"
          style={{ fontFamily: "var(--font-instrument-serif, 'Instrument Serif', Georgia, serif)" }}
        >
          {copy.headline}
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-[rgb(var(--tc-gray-1000))]">{copy.instructions}</p>
        <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#398ED5]">{copy.attribution}</p>
        <div className="mt-1.5 flex items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setExplain((value) => !value)}
            aria-expanded={explain}
            aria-controls="mind-discovery-disclosure"
            className="text-[rgb(var(--tc-gray-1000))]/80 underline decoration-dotted underline-offset-2 transition-colors duration-200 hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
          >
            What is this?
          </button>
          <span aria-hidden="true" className="text-[rgb(var(--tc-gray-1000))]/30">·</span>
          <button
            type="button"
            onClick={close}
            aria-label={copy.dismiss}
            className="text-[rgb(var(--tc-gray-1000))]/70 transition-colors duration-200 hover:text-[#398ED5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED]"
          >
            {copy.dismiss}
          </button>
        </div>
        {explain && (
          <p
            id="mind-discovery-disclosure"
            className="mt-1.5 max-w-[min(320px,calc(100vw-2rem))] text-[11px] leading-relaxed text-[rgb(var(--tc-gray-1000))]/85"
          >
            {copy.disclosure}
          </p>
        )}
      </div>
    </div>
  );
}
