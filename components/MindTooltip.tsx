"use client";

import { useEffect, useState } from "react";

/**
 * Micro-tooltip — the only first-visit annotation.
 *
 * Two lines, pixel typeface, monochrome, content-sized, no shadow and no
 * controls: the whole surface is one button that opens the voice-first Mind.
 * AI transparency lives in the secondary surfaces (the Mind control's
 * accessible description and the text composer footer).
 */

const STORAGE_KEY = "mind-tooltip-dismissed";

const COPY: Record<string, { heading: string; line: string; label: string }> = {
  en: {
    heading: "Explore my mind",
    line: "Talk to Mattia Ciuni's Mind.",
    label: "Explore my mind. Talk to Mattia Ciuni's AI Mind. It answers from his published work and is AI, not Mattia himself.",
  },
  it: {
    heading: "Esplora la mia mente",
    line: "Parla con la Mente di Mattia Ciuni.",
    label: "Esplora la mia mente. Parla con la Mente AI di Mattia Ciuni. Risponde dai suoi lavori pubblicati ed è IA, non Mattia.",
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
  onOpen: () => void;
  onDismiss: () => void;
}

export default function MindTooltip({ language = "en", show, onOpen, onDismiss }: MindTooltipProps) {
  const [ready, setReady] = useState(false);
  const copy = COPY[language] ?? COPY.en;

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 240);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!show) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissTooltip();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss, show]);

  if (!show || !ready) return null;

  return (
    <button
      type="button"
      id="mind-tooltip"
      data-mind-tooltip=""
      aria-label={copy.label}
      onClick={() => {
        dismissTooltip();
        onOpen();
      }}
      className="mind-microtip"
    >
      <span className="mind-microtip-heading">{copy.heading}</span>
      <span className="mind-microtip-line">{copy.line}</span>
    </button>
  );
}
