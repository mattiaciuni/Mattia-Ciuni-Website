"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type OfflineState = "online" | "preparing" | "syncing" | "ready" | "offline";

type OfflineStatus = {
  state: OfflineState;
  done: number;
  total: number;
  bytes: number;
  lastSync: number | null;
  manifestVersion: string | null;
  error: string | null;
};

type ManifestPage = {
  path: string;
  title: string;
  description: string;
  kind: string;
};

const STATE_LABEL: Record<OfflineState, string> = {
  online: "Online",
  preparing: "Preparing offline access",
  syncing: "Synchronizing",
  ready: "Available offline",
  offline: "Offline · Local intelligence",
};

const initialStatus: OfflineStatus = {
  state: "online",
  done: 0,
  total: 0,
  bytes: 0,
  lastSync: null,
  manifestVersion: null,
  error: null,
};

function formatBytes(bytes: number): string {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatWhen(timestamp: number | null): string {
  if (!timestamp) return "Not yet";
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

/**
 * Registers the offline service worker and exposes a minimal, pixel-styled
 * connectivity indicator + storage panel. The sync work happens in the worker,
 * never on the main thread.
 */
export default function MindOfflineShell() {
  const pathname = usePathname() || "/";
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<OfflineStatus>(initialStatus);
  const [open, setOpen] = useState(false);
  const [manifestPages, setManifestPages] = useState<ManifestPage[]>([]);
  const [query, setQuery] = useState("");
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const registered = useRef(false);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    if (pathname.startsWith("/promptworth")) return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    if (window.top !== window.self) return;
    setSupported(true);

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; status?: OfflineStatus };
      if (data?.type === "offline-status" && data.status) setStatus({ ...initialStatus, ...data.status });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);

    const askForStorage = async () => {
      try {
        const estimate = await navigator.storage?.estimate?.();
        return estimate?.quota ? estimate : null;
      } catch {
        return null;
      }
    };

    const startSync = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const target = registration.active || navigator.serviceWorker.controller;
        if (!target) return;
        const estimate = await askForStorage();
        const connection = navigator as Navigator & { connection?: { saveData?: boolean } };
        target.postMessage({
          type: "offline-sync",
          maxBytes: estimate?.quota ? Math.max(16 * 1024 * 1024, Math.min(96 * 1024 * 1024, Math.floor(estimate.quota * 0.05))) : undefined,
          saveData: connection.connection?.saveData === true,
        });
      } catch {
        // Offline sync is progressive; the next online event retries it.
      }
    };

    const register = () => {
      if (registered.current) return;
      registered.current = true;
      void navigator.serviceWorker
        .register("/mind-sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            installing?.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                installing.postMessage({ type: "offline-sync" });
              }
            });
          });
          // On the very first visit the worker is still installing; wait until it
          // is active and controlling before asking it to synchronize.
          void navigator.serviceWorker.ready.then(startSync);
        })
        .catch(() => {
          setSupported(false);
        });
    };

    const onOnline = () => {
      setStatus((previous) => ({ ...previous, state: "syncing" }));
      void startSync();
    };
    const onOffline = () => setStatus((previous) => ({ ...previous, state: "offline" }));

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("load", register);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/offline-manifest.json", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest: { pages?: ManifestPage[] } | null) => {
        if (!cancelled && manifest?.pages) setManifestPages(manifest.pages);
      })
      .catch(() => undefined);
    navigator.storage
      ?.estimate?.()
      .then((estimate) => {
        if (!cancelled) setStorage({ usage: estimate.usage || 0, quota: estimate.quota || 0 });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return manifestPages
      .filter((page) => `${page.title} ${page.description} ${page.path}`.toLowerCase().includes(term))
      .slice(0, 8);
  }, [manifestPages, query]);

  function refresh() {
    const target = navigator.serviceWorker?.controller;
    if (target) target.postMessage({ type: "offline-sync" });
    setStatus((previous) => ({ ...previous, state: "syncing" }));
  }

  function clearOffline() {
    const target = navigator.serviceWorker?.controller;
    if (target) target.postMessage({ type: "offline-clear" });
    setStatus(initialStatus);
    setManifestPages([]);
  }

  if (!supported || pathname.startsWith("/admin") || pathname.startsWith("/promptworth")) return null;

  const isReady = status.state === "ready";
  const dotClass = isReady || status.state === "offline" ? "px-b-sky" : "px-b-sky animate-pulse";
  const label = STATE_LABEL[status.state] ?? STATE_LABEL.online;

  return (
    <div className="fixed bottom-3 left-3 z-[70] font-pixel" data-offline-ui="">
      {open ? (
        <section
          role="dialog"
          aria-label="Offline access"
          className="mb-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-xl border px-bd-sky-30 bg-preview-bg/95 p-3 shadow-sm backdrop-blur-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="m-0 flex items-center gap-2 text-[11px] font-semibold px-t-ink px-d-t-sky">
              <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
              {label}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close offline panel"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] leading-none px-t-ink-60 px-h-t-ink"
            >
              ×
            </button>
          </div>
          <p className="m-0 mb-2 text-[10px] leading-snug px-t-ink-60 px-d-t-sky-60">
            {status.total > 0 ? `${status.done} / ${status.total} resources` : "Preparing the offline library"}
            {status.error ? ` · ${status.error}` : ""}
          </p>
          <dl className="m-0 mb-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] px-t-ink-60 px-d-t-sky-60">
            <dt>Downloaded</dt>
            <dd className="m-0 text-right px-t-ink px-d-t-sky">{formatBytes(status.bytes)}</dd>
            <dt>Last sync</dt>
            <dd className="m-0 text-right px-t-ink px-d-t-sky">{formatWhen(status.lastSync)}</dd>
            {storage ? (
              <>
                <dt>Browser storage</dt>
                <dd className="m-0 text-right px-t-ink px-d-t-sky">{formatBytes(storage.usage)}</dd>
              </>
            ) : null}
          </dl>
          <label className="mb-1 block text-[10px] px-t-ink-60 px-d-t-sky-60" htmlFor="offline-search">
            Search the offline library
          </label>
          <input
            id="offline-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mb-2 w-full rounded-full border px-bd-sky-25 bg-transparent px-2.5 py-1 text-[10px] outline-none px-t-ink px-d-t-sky focus-visible:ring-2 px-fv-r-sky"
            placeholder="Article, note or topic"
            type="search"
          />
          {results.length > 0 ? (
            <ul className="m-0 mb-2 list-none space-y-1 p-0 text-[10px]">
              {results.map((page) => (
                <li key={page.path}>
                  <Link href={page.path} className="block truncate px-t-ink underline-offset-2 hover:underline px-d-t-sky" onClick={() => setOpen(false)}>
                    {page.title || page.path}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex items-center justify-end gap-2 border-t px-bd-sky-20 pt-2">
            <button type="button" onClick={refresh} className="rounded-full border px-bd-sky-25 px-2.5 py-1 text-[9px] leading-none px-t-ink px-h-bd-sky-50">
              Refresh
            </button>
            <button type="button" onClick={clearOffline} className="rounded-full border px-bd-sky-25 px-2.5 py-1 text-[9px] leading-none px-t-ink-60 px-h-t-ink">
              Clear offline data
            </button>
          </div>
        </section>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label={`${label}. Open offline access panel`}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border px-bd-sky-25 bg-white/65 px-2.5 py-1.5 text-[10px] leading-none px-t-ink shadow-sm backdrop-blur-md transition-colors px-h-bd-sky-50 px-d-t-sky dark:bg-black/40"
      >
        <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  );
}
