"use client";

import { useSyncExternalStore } from "react";

/**
 * Il toggle del tema nel footer.
 *
 * Minimal per scelta: un bottone che mostra il tema verso cui si può passare
 * (la luna nel light, il sole nel dark), no switch animato, no tre stati. Il
 * tema parte adattivo dal device (`prefers-color-scheme`, gestito dallo script
 * inline in app/layout.tsx prima del primo paint) e una volta che la persona
 * sceglie, la sua scelta vince e resta in localStorage.
 *
 * Lo stato vive sulla classe di <html>: useSyncExternalStore lo legge dopo
 * l'idratazione (null sul server, così il primo paint resta stabile) e si
 * aggiorna con un MutationObserver. Al click si scrive localStorage, si toggla
 * la classe e si aggiorna `color-scheme`.
 */
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot(): null {
  return null;
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  function choose(next: boolean) {
    const root = document.documentElement;
    root.classList.toggle("dark", next);
    root.style.colorScheme = next ? "dark" : "light";
    try {
      localStorage.setItem("mattia-ciuni-theme", next ? "dark" : "light");
    } catch {
      // Storage bloccato (es. browsing privato rigido): il tema cambia per la
      // sessione e nessuno se ne accorge, non e' un errore da mostrare.
    }
  }

  // Prima dell'idratazione il bottone esiste ma non mostra l'icona: evita lo
  // scambio di glifo al paint (sempre lo stesso spazio, niente layout shift).
  const label = dark === null ? "Theme" : dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => dark !== null && choose(!dark)}
      aria-label={label}
      title={label}
      className="inline-flex h-6 w-6 items-center justify-center text-[#0877D8] transition-opacity hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B8ED] dark:text-[#69B8ED]"
    >
      {dark === null ? null : dark ? (
        <svg aria-hidden="true" viewBox="0 0 7 7" fill="currentColor" shapeRendering="crispEdges" className="h-4 w-4"><rect x="3" y="0" width="1" height="1"/><rect x="1" y="1" width="1" height="1"/><rect x="3" y="1" width="1" height="1"/><rect x="5" y="1" width="1" height="1"/><rect x="2" y="2" width="1" height="1"/><rect x="3" y="2" width="1" height="1"/><rect x="4" y="2" width="1" height="1"/><rect x="0" y="3" width="1" height="1"/><rect x="1" y="3" width="1" height="1"/><rect x="2" y="3" width="1" height="1"/><rect x="3" y="3" width="1" height="1"/><rect x="4" y="3" width="1" height="1"/><rect x="5" y="3" width="1" height="1"/><rect x="6" y="3" width="1" height="1"/><rect x="2" y="4" width="1" height="1"/><rect x="3" y="4" width="1" height="1"/><rect x="4" y="4" width="1" height="1"/><rect x="1" y="5" width="1" height="1"/><rect x="3" y="5" width="1" height="1"/><rect x="5" y="5" width="1" height="1"/><rect x="3" y="6" width="1" height="1"/></svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 7 7" fill="currentColor" shapeRendering="crispEdges" className="h-4 w-4"><rect x="2" y="0" width="1" height="1"/><rect x="3" y="0" width="1" height="1"/><rect x="4" y="0" width="1" height="1"/><rect x="1" y="1" width="1" height="1"/><rect x="2" y="1" width="1" height="1"/><rect x="0" y="2" width="1" height="1"/><rect x="1" y="2" width="1" height="1"/><rect x="0" y="3" width="1" height="1"/><rect x="1" y="3" width="1" height="1"/><rect x="0" y="4" width="1" height="1"/><rect x="1" y="4" width="1" height="1"/><rect x="1" y="5" width="1" height="1"/><rect x="2" y="5" width="1" height="1"/><rect x="2" y="6" width="1" height="1"/><rect x="3" y="6" width="1" height="1"/><rect x="4" y="6" width="1" height="1"/></svg>
      )}
    </button>
  );
}
