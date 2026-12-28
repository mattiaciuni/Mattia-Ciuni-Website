/**
 * Cross-tab coordination and cache hygiene for on-device models.
 *
 * Two tabs opening the site at once must never race to download the same
 * checkpoint: the Web Locks API makes one tab do the work while the other
 * waits and then finds the model already in the browser cache. When a load
 * fails, only that model's entries are dropped once, so a corrupted or
 * interrupted download can recover without touching any other model.
 */

const TRANSFORMERS_CACHE = "transformers-cache";

/** Runs `task` while holding an exclusive cross-tab lock when supported. */
export async function withModelLock<T>(name: string, task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks?.request) return task();
  try {
    return await locks.request(`noesia-model:${name}`, task);
  } catch {
    // A blocked or unavailable lock manager must never break the load.
    return task();
  }
}

/**
 * Removes cached files belonging to one model id. Returns how many entries
 * were deleted. Only the transformers Cache Storage bucket is touched.
 */
export async function clearCachedModel(modelId: string): Promise<number> {
  if (typeof caches === "undefined" || !modelId) return 0;
  try {
    if (!(await caches.has(TRANSFORMERS_CACHE))) return 0;
    const cache = await caches.open(TRANSFORMERS_CACHE);
    const keys = await cache.keys();
    const needle = modelId.toLowerCase();
    let removed = 0;
    for (const request of keys) {
      const url = request.url.toLowerCase();
      // Match the repository path ("org/model") in the resolved CDN URL.
      if (url.includes(needle) || url.includes(encodeURIComponent(needle))) {
        if (await cache.delete(request)) removed += 1;
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

/** True when at least one cached file for this model already exists. */
export async function hasCachedModel(modelId: string): Promise<boolean> {
  if (typeof caches === "undefined" || !modelId) return false;
  try {
    if (!(await caches.has(TRANSFORMERS_CACHE))) return false;
    const cache = await caches.open(TRANSFORMERS_CACHE);
    const keys = await cache.keys();
    const needle = modelId.toLowerCase();
    return keys.some((request) => {
      const url = request.url.toLowerCase();
      return url.includes(needle) || url.includes(encodeURIComponent(needle));
    });
  } catch {
    return false;
  }
}
