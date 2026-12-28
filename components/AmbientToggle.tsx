"use client";

import { useSyncExternalStore } from "react";

const KEY = "mattia-ciuni-dots";
const EVENT = "mattia-ciuni-dots-change";

const LABELS: Record<string, { pause: string; play: string }> = {
  en: { pause: "Pause background motion", play: "Resume background motion" },
  it: { pause: "Metti in pausa lo sfondo", play: "Riprendi lo sfondo" },
  fr: { pause: "Mettre le fond en pause", play: "Reprendre le fond" },
  es: { pause: "Pausar el fondo", play: "Reanudar el fondo" },
  de: { pause: "Hintergrund pausieren", play: "Hintergrund fortsetzen" },
};

function subscribeDots(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getEnabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

const getServerEnabled = () => true;
const subscribeMounted = () => () => undefined;
const getMounted = () => true;
const getServerMounted = () => false;

/**
 * Accessible control for the ambient generative-dots animation. Persists the
 * choice in localStorage and tells the canvas through a window event, so the
 * canvas never needs React state. With no JS, the site simply renders without
 * dots and this control stays hidden until hydrated.
 */
export function AmbientToggle({ locale = "en" }: { locale?: string }) {
  const mounted = useSyncExternalStore(subscribeMounted, getMounted, getServerMounted);
  const enabled = useSyncExternalStore(subscribeDots, getEnabled, getServerEnabled);

  function toggle() {
    try {
      localStorage.setItem(KEY, enabled ? "off" : "on");
    } catch {
      // Storage blocked: the choice still applies for this session.
    }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { source: "toggle" } }));
  }

  const labels = LABELS[locale] ?? LABELS.en;
  const label = enabled ? labels.pause : labels.play;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={!enabled}
      hidden={!mounted}
      className="inline-flex h-6 items-center gap-1.5 rounded-full text-gray-1000 transition-colors hover:text-gray-1200"
    >
      <span aria-hidden="true" className="grid grid-cols-2 gap-[3px]">
        <span className="h-[3px] w-[3px] bg-current" />
        <span className="h-[3px] w-[3px] bg-current" />
        <span className="h-[3px] w-[3px] bg-current" />
        <span className={`h-[3px] w-[3px] bg-current ${enabled ? "" : "opacity-30"}`} />
      </span>
      <span className="text-xs">{enabled ? labels.pause : labels.play}</span>
    </button>
  );
}
