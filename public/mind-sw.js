/*
 * ToMinds Living Mind — offline shell service worker.
 *
 * Scope: same-origin pages and static assets only.
 *
 * Rules that keep the site honest:
 *  - Pages are network-first: a visitor who is online always gets fresh HTML.
 *    Only when the network fails does the last cached copy of *that exact
 *    path* get served, so a previously visited page still reloads offline.
 *  - Hashed build assets (`/_next/static/`) and the Mind's local runtime files
 *    are cache-first: they never change under the same URL.
 *  - Nothing from another origin is touched. Model downloads from the
 *    HuggingFace CDN pass straight through, and the `transformers-cache`
 *    Cache Storage bucket the inference runtime owns is never read or evicted.
 *  - No API, no non-GET, no range request, no streaming response is cached.
 */

const VERSION = "mind-offline-v1";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;

/** Paths that must never be cached or intercepted. */
function isExcluded(url) {
  if (url.origin !== self.location.origin) return true;
  const p = url.pathname;
  if (p === "/mind-sw.js") return true;
  if (p.startsWith("/api/")) return true;
  if (p.startsWith("/__nextjs") || p.startsWith("/_next/webpack-hmr")) return true;
  if (p.startsWith("/_next/image")) return true;
  if (p.startsWith("/admin")) return true;
  // Next.js router payload requests and prefetches: never worth a cache entry.
  if (url.searchParams.has("_rsc")) return true;
  return false;
}

/** Assets under these prefixes are content-addressed or local runtime files. */
function isCacheFirstAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/rag/") ||
    pathname === "/audio-worklet-processor.js" ||
    pathname === "/mind-sw.js"
  );
}

function isCacheableAsset(pathname) {
  return (
    isCacheFirstAsset(pathname) ||
    /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|wav|ogg|m4a|webm|json|txt|js|css)$/i.test(pathname)
  );
}

self.addEventListener("install", () => {
  // The new worker waits for nothing: a fresh deploy should be able to take
  // over on the next navigation without a forced reload loop.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("mind-offline-") && key !== PAGES && key !== ASSETS)
          .map((key) => caches.delete(key)),
      );
      // Nothing else is touched: `transformers-cache` belongs to the runtime.
      await self.clients.claim();
    })(),
  );
});

/** Store a page under its clean pathname (queries never matter for HTML). */
async function cachePage(pathname, response) {
  if (!response || !response.ok || response.type !== "basic") return;
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) return;
  const cache = await caches.open(PAGES);
  await cache.put(pathname, response.clone());
}

/** Serve a cached page for exactly this path, else the cached site root. */
async function cachedPage(pathname) {
  const cache = await caches.open(PAGES);
  const direct = await cache.match(pathname);
  if (direct) return direct;
  // Trailing-slash normalisation: /work/tominds and /work/tominds/ are one page.
  const variant = await cache.match(pathname.endsWith("/") ? pathname.slice(0, -1) : `${pathname}/`);
  if (variant) return variant;
  // No root fallback: showing the home page under another URL would lie about
  // where the visitor is. An unvisited page gets an honest offline notice.
  return undefined;
}

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  try {
    const response = await fetch(event.request);
    // Await the cache write inside the response promise: waitUntil() is not
    // allowed once the event has finished dispatching.
    await cachePage(url.pathname, response);
    return response;
  } catch {
    const cached = await cachedPage(url.pathname);
    if (cached) return cached;
    return new Response(
      "<!doctype html><meta charset=\"utf-8\"><title>Offline — Mattia Ciuni</title><body style=\"font-family:system-ui;padding:24px\"><p>This page has not been stored for offline use yet. Open it once while online and it will be available here.</p></body>",
      { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
}

async function handleAsset(event) {
  const url = new URL(event.request.url);
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(event.request, { ignoreSearch: false });

  if (cached && isCacheFirstAsset(url.pathname)) {
    return cached;
  }

  if (cached) {
    // Stale-while-revalidate for unhashed files: hand back the cached copy now
    // and refresh it in the background on the asset promise itself.
    void fetch(event.request)
      .then(async (response) => {
        if (isStorable(response)) await cache.put(event.request, response.clone());
      })
      .catch(() => undefined);
    return cached;
  }

  try {
    const response = await fetch(event.request);
    if (isStorable(response)) {
      const length = Number(response.headers.get("content-length") || 0);
      // Never store large media the browser can re-fetch; keep the quota for code and data.
      if (!length || length < 4 * 1024 * 1024) await cache.put(event.request, response.clone());
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

function isStorable(response) {
  return !!response && response.ok && response.type === "basic" && response.status === 200 && !response.headers.has("content-range");
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.headers.has("range")) return;
  const url = new URL(request.url);
  if (isExcluded(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (isCacheableAsset(url.pathname)) {
    event.respondWith(handleAsset(event));
    return;
  }

  // Everything else: plain network pass-through. No respondWith call.
});
