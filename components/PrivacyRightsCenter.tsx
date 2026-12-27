"use client";

import { useEffect, useState } from "react";
import { clearChatMessages } from "@/lib/chat-storage";

export function PrivacyRightsCenter() {
  const [keys, setKeys] = useState<string[]>([]);
  const [cleared, setCleared] = useState(false);

  function refresh() {
    const found: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) found.push(k);
      }
    } catch {}
    setKeys(found);
  }

  useEffect(() => { refresh(); }, []);

  async function clearAll() {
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
    } catch {}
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
      {cleared && <p className="text-sm text-gray-1000">Local data cleared.</p>}
      <p className="text-xs text-gray-1000/80">
        This clears conversations, preferences and caches stored in this browser. It does not affect data you submitted through forms, which is handled separately.
      </p>
    </div>
  );
}
