"use client";

import { useEffect, useState } from "react";
import { clearChatMessages } from "@/lib/chat-storage";

export function PrivacyRightsCenter() {
  const [keys, setKeys] = useState<string[]>([]);
  const [cleared, setCleared] = useState(false);
  const [failed, setFailed] = useState(false);

  function refresh() {
    const found: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) found.push(k);
      }
    } catch {
      // Storage blocked by the browser: the list stays empty.
    }
    setKeys(found);
  }

  // Storage exists only in the browser, so the first read runs after mount.
  useEffect(() => { refresh(); }, []);

  async function clearAll() {
    setFailed(false);
    try {
      await clearChatMessages();
      localStorage.clear();
      sessionStorage.clear();
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      setCleared(true);
      refresh();
    } catch {
      setCleared(false);
      setFailed(true);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-1000">
        Data stored in your browser for this site:
      </p>
      {keys.length === 0 ? (
        <p className="text-sm text-gray-1000">No local storage keys found.</p>
      ) : (
        <ul className="m-0 list-none space-y-1 p-0 font-mono text-[12px] text-gray-1200">
          {keys.map((k) => <li key={k}>{k}</li>)}
        </ul>
      )}
      <button
        type="button"
        onClick={clearAll}
        className="rounded-full border border-gray-300 px-4 py-2 text-sm text-gray-1200 transition-colors hover:border-gray-1200"
      >
        Clear all local data
      </button>
      {cleared && <output className="block text-sm text-gray-1000">Local data cleared.</output>}
      {failed && <p role="alert" className="text-sm text-red-700">The browser blocked clearing local data. Clear site data from the browser settings instead.</p>}
      <p className="text-xs text-gray-1000/80">
        This clears conversations, preferences and caches stored in this browser. It does not affect data you submitted through forms, which is handled separately.
      </p>
    </div>
  );
}
