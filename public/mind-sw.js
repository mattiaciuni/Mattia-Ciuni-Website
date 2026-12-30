/*
 * mattiaciuni.com offline-first service worker.
 *
 * Cache Storage holds pages/assets; IndexedDB holds sync metadata and content
 * hashes. Navigation is network-first with an exact cached fallback; hashed
 * assets are cache-first. The sync engine reads /offline-manifest.json and
 * downloads only new or changed resources, in small progressive batches.
 */

const VERSION = "mattia-offline-v4";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const MANIFEST_CACHE = `${VERSION}-manifest`;
const STATE_DB = "mattia-offline-state";
const STATE_STORE = "state";
const DEFAULT_MAX_BYTES = 30 * 1024 * 1024;

let syncing = false;
let config = { maxBytes: DEFAULT_MAX_BYTES, saveData: false };
let status = {
  state: "online",
  done: 0,
  total: 0,
  bytes: 0,
  lastSync: null,
  manifestVersion: null,
  error: null,
};

function isExcluded(url) {
  if (url.origin !== self.location.origin) return true;
  const p = url.pathname;
  if (p === "/mind-sw.js" || p === "/sw.js") return true;
  if (p.startsWith("/api/")) return true;
  if (p.startsWith("/__nextjs") || p.startsWith("/_next/webpack-hmr")) return true;
  if (p.startsWith("/_next/image")) return true;
  if (p.startsWith("/admin")) return true;
  if (p.startsWith("/careers/") && p.includes("/apply")) return true;
  if (p === "/nda" || p.startsWith("/nda/")) return true;
  if (url.searchParams.has("_rsc")) return true;
  return false;
}

function isCacheableAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/flags/") ||
    /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|json|txt|md)$/i.test(pathname) ||
    pathname === "/offline.html"
  );
}

function openStateDb() {
  return new Promise((resolve, reject) => {
    if (!self.indexedDB) return reject(new Error("indexeddb_unavailable"));
    const request = self.indexedDB.open(STATE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STATE_STORE)) request.result.createObjectStore(STATE_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("indexeddb_open_failed"));
  });
}

async function stateGet(key, fallback) {
  try {
    const db = await openStateDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STATE_STORE, "readonly");
      const request = tx.objectStore(STATE_STORE).get(key);
      request.onsuccess = () => resolve(request.result ?? fallback);
      request.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

async function stateSet(key, value) {
  try {
    const db = await openStateDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STATE_STORE, "readwrite");
      tx.objectStore(STATE_STORE).put(value, key);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // Metadata persistence is best-effort; the caches still serve offline.
  }
}

async function clearState() {
  try {
    await stateSet("hashes", {});
    await stateSet("lastSync", null);
    await stateSet("manifestVersion", null);
  } catch {
    // ignore
  }
}

async function broadcast(patch = {}) {
  Object.assign(status, patch);
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
  for (const client of clients) client.postMessage({ type: "offline-status", status });
}

async function cachedPage(pathname) {
  const cache = await caches.open(PAGES);
  const direct = await cache.match(pathname);
  if (direct) return direct;
  const variant = await cache.match(pathname.endsWith("/") ? pathname.slice(0, -1) : `${pathname}/`);
  if (variant) return variant;
  return undefined;
}

async function cachePage(pathname, response) {
  if (!response || !response.ok || response.type !== "basic") return;
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html") && !type.includes("text/markdown")) return;
  const cache = await caches.open(PAGES);
  await cache.put(pathname, response.clone());
}

async function offlineFallback() {
  const assetCache = await caches.open(ASSETS);
  const fallback = await assetCache.match("/offline.html");
  if (fallback) {
    return new Response(await fallback.text(), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  return new Response(
    "<!doctype html><meta charset=\"utf-8\"><title>Offline — Mattia Ciuni</title><body style=\"font-family:system-ui;padding:24px\"><p>This page has not been stored for offline use yet.</p></body>",
    { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  try {
    const response = await fetch(event.request);
    await cachePage(url.pathname, response);
    return response;
  } catch {
    const cached = await cachedPage(url.pathname);
    if (cached) return cached;
    return offlineFallback();
  }
}

async function handleAsset(event) {
  const url = new URL(event.request.url);
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(event.request, { ignoreSearch: false });
  if (cached) {
    // Non-hashed files can change without a filename change: refresh quietly.
    if (!event.request.url.includes("/_next/static/")) {
      event.waitUntil(
        fetch(event.request)
          .then(async (response) => {
            if (isStorable(response)) await cache.put(event.request, response.clone());
          })
          .catch(() => undefined),
      );
    }
    return cached;
  }
  try {
    const response = await fetch(event.request);
    if (isStorable(response)) {
      const length = Number(response.headers.get("content-length") || 0);
      if (!length || length < 4 * 1024 * 1024) await cache.put(event.request, response.clone());
    }
    return response;
  } catch {
    return Response.error();
  }
}

function isStorable(response) {
  return !!response && response.ok && response.type === "basic" && response.status === 200 && !response.headers.has("content-range");
}

async function handleManifestFetch(request) {
  const cache = await caches.open(MANIFEST_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put("/offline-manifest.json", response.clone());
    return response;
  } catch {
    const cached = await cache.match("/offline-manifest.json");
    if (cached) return cached;
    throw new Error("manifest_unavailable");
  }
}

function orderedResources(manifest) {
  const pages = [...(manifest.pages || [])];
  const assets = [...(manifest.assets || [])];
  const core = pages.filter((page) => page.priority === 0);
  const rest = pages.filter((page) => page.priority !== 0);
  const codeAndFonts = assets.filter((asset) => asset.kind !== "image");
  const images = assets.filter((asset) => asset.kind === "image");
  return [...codeAndFonts, ...core, ...rest, ...images];
}

async function startSync() {
  if (syncing) return status;
  syncing = true;
  await broadcast({ state: "preparing", error: null });
  try {
    const manifestResponse = await fetch("/offline-manifest.json", { cache: "no-store" });
    if (!manifestResponse.ok) throw new Error(`manifest_http_${manifestResponse.status}`);
    const manifest = await manifestResponse.json();
    const manifestCache = await caches.open(MANIFEST_CACHE);
    await manifestCache.put(
      "/offline-manifest.json",
      new Response(JSON.stringify(manifest), { headers: { "content-type": "application/json; charset=utf-8" } }),
    );

    const resources = orderedResources(manifest);
    const hashes = (await stateGet("hashes", {})) || {};
    delete hashes["__started__"];
    const pagesCache = await caches.open(PAGES);
    const assetsCache = await caches.open(ASSETS);
    const total = resources.length;
    const progress = { done: 0, bytes: 0, aborted: false };
    await broadcast({ state: "syncing", done: 0, total, bytes: 0, manifestVersion: manifest.version });

    if (config.saveData) {
      // Data Saver: essential text and code only, optional illustrations wait.
      resources.splice(0, resources.length, ...resources.filter((resource) => resource.kind !== "image"));
    }

    const queue = [...resources];
    const CONCURRENCY = 4;
    let lastBroadcast = 0;
    let lastPersist = 0;

    async function syncOne(resource) {
      const targetCache = resource.kind === "page" || resource.kind === "ai" ? pagesCache : assetsCache;
      const alreadyCached = Boolean(await targetCache.match(resource.path));
      if (alreadyCached && hashes[resource.path] === resource.hash) {
        progress.done += 1;
        return true;
      }
      const estimated = Number(resource.bytes || 0);
      if (progress.bytes + estimated > config.maxBytes && progress.done > 0) {
        progress.aborted = true;
        return false;
      }
      try {
        const headers = resource.kind === "ai" ? { Accept: "text/markdown" } : {};
        const response = await fetch(new Request(resource.path, { cache: "no-store", headers }));
        if (!response.ok) throw new Error(`http_${response.status}`);
        await targetCache.put(resource.path, response.clone());
        hashes[resource.path] = resource.hash;
        progress.bytes += Number(response.headers.get("content-length") || estimated);
        progress.done += 1;
        return true;
      } catch (error) {
        progress.error = String(error && error.message ? error.message : error);
        progress.aborted = true;
        return false;
      }
    }

    async function worker() {
      while (queue.length && !progress.aborted) {
        const resource = queue.shift();
        const ok = await syncOne(resource);
        if (!ok) break;
        const now = Date.now();
        if (now - lastBroadcast > 300) {
          lastBroadcast = now;
          await broadcast({ done: progress.done, total, bytes: progress.bytes });
        }
        if (now - lastPersist > 1500) {
          lastPersist = now;
          await stateSet("hashes", hashes);
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    await stateSet("hashes", hashes);

    if (progress.error) {
      await broadcast({
        state: navigator.onLine === false ? "offline" : "syncing",
        done: progress.done,
        total,
        bytes: progress.bytes,
        error: progress.error,
      });
      syncing = false;
      return status;
    }

    if (!progress.aborted) {
      const paths = new Set(resources.map((resource) => resource.path));
      for (const request of await pagesCache.keys()) {
        const pathname = new URL(request.url).pathname;
        if (!paths.has(pathname) && pathname !== "/") await pagesCache.delete(request);
      }
      await stateSet("lastSync", Date.now());
      await stateSet("manifestVersion", manifest.version);
    }
    const finished = {
      state: "ready",
      done: progress.done,
      total,
      bytes: progress.bytes,
      lastSync: progress.aborted ? await stateGet("lastSync", null) : Date.now(),
      manifestVersion: manifest.version,
      error: null,
    };
    syncing = false;
    await broadcast(finished);
    return status;
  } catch (error) {
    syncing = false;
    await broadcast({ state: navigator.onLine === false ? "offline" : "online", error: String(error && error.message ? error.message : error) });
    return status;
  }
}

async function clearOffline() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith("mattia-offline-")).map((name) => caches.delete(name)));
  await clearState();
  try {
    const db = await openStateDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STATE_STORE, "readwrite");
      tx.objectStore(STATE_STORE).clear();
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // ignore
  }
  syncing = false;
  await broadcast({ state: navigator.onLine === false ? "offline" : "online", done: 0, total: 0, bytes: 0, lastSync: null, manifestVersion: null, error: null });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(ASSETS)
      .then(async (cache) => {
        try {
          const response = await fetch("/offline", { cache: "no-store" });
          if (response.ok) await cache.put("/offline.html", response.clone());
        } catch {
          // The inline fallback in offlineFallback still works.
        }
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("mattia-offline-") && !name.startsWith(VERSION))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
      const lastSync = await stateGet("lastSync", null);
      const manifestVersion = await stateGet("manifestVersion", null);
      const hashes = (await stateGet("hashes", {})) || {};
      await broadcast({
        state: navigator.onLine === false ? "offline" : lastSync ? "ready" : "online",
        lastSync,
        manifestVersion,
        done: Object.keys(hashes).filter((key) => key !== "__started__").length,
      });
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "offline-sync") {
    if (data.maxBytes) config.maxBytes = Math.max(2 * 1024 * 1024, Number(data.maxBytes) || DEFAULT_MAX_BYTES);
    if (typeof data.saveData === "boolean") config.saveData = data.saveData;
    event.waitUntil(startSync());
    return;
  }
  if (data.type === "offline-config") {
    if (data.maxBytes) config.maxBytes = Math.max(2 * 1024 * 1024, Number(data.maxBytes) || DEFAULT_MAX_BYTES);
    if (typeof data.saveData === "boolean") config.saveData = data.saveData;
    event.waitUntil(broadcast({}));
    return;
  }
  if (data.type === "offline-clear") {
    event.waitUntil(clearOffline());
    return;
  }
  if (data.type === "offline-status") {
    event.waitUntil(broadcast({}));
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.headers.has("range")) return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && url.pathname === "/offline-manifest.json") {
    event.respondWith(handleManifestFetch(request));
    return;
  }

  if (isExcluded(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (isCacheableAsset(url.pathname)) {
    event.respondWith(handleAsset(event));
    return;
  }
});
