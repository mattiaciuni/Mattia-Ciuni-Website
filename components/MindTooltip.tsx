"use client";

import { useEffect, useState } from "react";

/**
 * Micro-tooltip — the only first-visit annotation.
 *
 * One line, pixel typeface, monochrome, content-sized, no shadow and no
 * controls: the whole surface is one button that opens the voice-first Mind.
 * AI transparency lives in the button's accessible name and the secondary
 * surfaces (the Mind control's accessible description and composer footer).
 */

const STORAGE_KEY = "mind-tooltip-dismissed";

const COPY: Record<string, { heading: string; label: string }> = {
  en: {
    heading: "Explore my mind",
    label: "Explore my mind. Talk to Mattia Ciuni's AI Mind. It answers from his published work and is AI, not Mattia himself.",
  },
  it: {
    heading: "Esplora la mia mente",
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
      {copy.heading}
    </button>
  );
}

interface MindDiscoveryLabelProps {
  language?: string;
  /** True only while the Mind is really loading/preparing. */
  preparing?: boolean;
  /** Optional escape hatch for the initial tooltip window. */
  hidden?: boolean;
  onOpen: () => void;
}

const LETTER_STAGGER_MS = 18;

/**
 * Persistent, discreet label under the brain. Fixed so it never shifts layout;
 * text-only hit target. The pixel assembly reveal is CSS-only (per-letter
 * opacity/transform, 18 ms stagger, under 700 ms) and static under reduced
 * motion.
 */
export function MindDiscoveryLabel({ language = "en", preparing = false, hidden = false, onOpen }: MindDiscoveryLabelProps) {
  const copy = COPY[language] ?? COPY.en;
  const chars = Array.from(copy.heading);

  return (
    <button
      type="button"
      data-mind-discovery-label=""
      aria-label={copy.label}
      hidden={hidden || undefined}
      onClick={() => {
        dismissTooltip();
        onOpen();
      }}
      className="mind-discovery-label"
    >
      <span className="mind-discovery-text" aria-hidden="true">
        {chars.map((char, index) => (
          <span
            key={index}
            className="mind-discovery-char"
            style={{ animationDelay: `${index * LETTER_STAGGER_MS}ms` }}
          >
            {char === " " ? "\u00A0" : char}
          </span>
        ))}
      </span>
      {preparing && (
        <span className="mind-discovery-pixels" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}
