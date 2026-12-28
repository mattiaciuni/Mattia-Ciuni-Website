"use client";

import { useEffect } from "react";

/**
 * Registers the offline shell worker (`public/mind-sw.js`).
 *
 * Scope is the same-origin site only: pages are network-first with a cached
 * fallback, hashed assets are cache-first, and cross-origin model downloads
 * pass straight through. Registration waits for the page to finish loading so
 * it never competes with the first paint or the Mind's own preparation.
 */
export default function MindOfflineShell() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    // A worker must not register from an embedded frame.
    if (window.top !== window.self) return;

    let cancelled = false;

    const register = () => {
      if (cancelled) return;
      void navigator.serviceWorker
        .register("/mind-sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          // Pick up a new worker on the next visit instead of mid-session.
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                installing.postMessage({ type: "mind-sw-ready" });
              }
            });
          });
        })
        .catch(() => {
          /* service workers unsupported or blocked: the site works unchanged */
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", register);
    };
  }, []);

  return null;
}
