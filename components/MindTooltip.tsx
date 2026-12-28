"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * First-visit discovery tooltip, anchored below the brain.
 *
 * A small opaque rounded card (200–240 px), not scattered editorial text and
 * not a modal. Dismissible, remembered locally, never repeated on internal
 * navigation.
 */

const STORAGE_KEY = "mind-tooltip-dismissed";

const COPY: Record<string, { title: string; body: string; attribution: string; dismiss: string; disclosure: string }> = {
  en: {
    title: "Explore my mind",
    body: "Talk to my AI Mind.",
    attribution: "Powered by ToMinds",
    dismiss: "Dismiss",
    disclosure:
      "An AI built with ToMinds that answers from Mattia Ciuni's published work. It is AI, not Mattia himself.",
  },
  it: {
    title: "Esplora la mia mente",
    body: "Parla con la mia Mente AI.",
    attribution: "Powered by ToMinds",
    dismiss: "Chiudi",
    disclosure:
      "Un'IA costruita con ToMinds che risponde dai lavori pubblicati di Mattia Ciuni. È IA, non Mattia in persona.",
  },
};

export function readTooltipDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissTooltip() {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* ignore */
  }
}

interface MindTooltipProps {
  language?: string;
  /** Hidden while the Mind is active (voice call or text mode). */
  show: boolean;
  onDismiss: () => void;
}

export default function MindTooltip({ language = "en", show, onDismiss }: MindTooltipProps) {
  const [ready, setReady] = useState(false);
  const [explain, setExplain] = useState(false);
  const copy = COPY[language] ?? COPY.en;

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 240);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => {
    dismissTooltip();
    onDismiss();
  }, [onDismiss]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && show) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, show]);

  if (!show || !ready) return null;

  return (
    <div
      id="mind-tooltip"
      data-mind-tooltip=""
      role="status"
      className="pointer-events-auto fixed left-1/2 top-[88px] z-40 w-[228px] -translate-x-1/2 rounded-[18px] border border-[rgb(var(--tc-gray-300))] bg-[rgb(var(--tc-preview-bg))] px-3 py-2.5 text-center shadow-[0_2px_10px_rgba(0,0,0,0.06)] motion-safe:animate-[mind-bubble-in_200ms_ease-out_1]"
    >
      <p className="text-[13px] font-medium leading-tight text-[rgb(var(--tc-gray-1200))]">{copy.title}</p>
      <p className="mt-0.5 text-[12px] leading-snug text-[rgb(var(--tc-gray-1000))]">{copy.body}</p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-[#398ED5]">{copy.attribution}</p>

      <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => setExplain((value) => !value)}
          aria-expanded={explain}
          aria-controls="mind-tooltip-disclosure"
          className="text-[rgb(var(--tc-gray-1000))]/80 underline decoration-dotted underline-offset-2 transition-colors hover:text-[#398ED5]"
        >
          What is this?
        </button>
        <span aria-hidden="true" className="text-[rgb(var(--tc-gray-1000))]/30">·</span>
        <button
          type="button"
          onClick={close}
          aria-label={copy.dismiss}
          className="text-[rgb(var(--tc-gray-1000))]/70 transition-colors hover:text-[#398ED5]"
        >
          {copy.dismiss}
        </button>
      </div>
      {explain && (
        <p id="mind-tooltip-disclosure" className="mt-1.5 text-left text-[11px] leading-snug text-[rgb(var(--tc-gray-1000))]/85">
          {copy.disclosure}
        </p>
      )}
    </div>
  );
}
