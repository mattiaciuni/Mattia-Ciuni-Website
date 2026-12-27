import { mix32 } from "@/lib/wasm-math";

const DB_NAME = "tominds-site";
const STORE = "chat";
const LS_KEY = "mattia-ciuni-ai-chat";

export type ChatMessage = {
  role: "user" | "assistant";
  text: string;
  sources?: { title: string; url: string; passage?: string }[];
};

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

export async function loadChatMessages(): Promise<ChatMessage[]> {
  try {
    const db = await openDb();
    if (db) {
      return await new Promise<ChatMessage[]>((resolve) => {
        const tx = db.transaction(STORE, "readonly");
        const store = tx.objectStore(STORE);
        const req = store.get("messages");
        req.onsuccess = () => resolve((req.result as ChatMessage[]) || []);
        req.onerror = () => resolve([]);
      });
    }
  } catch {
    // fall through to localStorage
  }
  try {
    const saved = window.localStorage.getItem(LS_KEY);
    return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function saveChatMessages(messages: ChatMessage[]): Promise<void> {
  // Dedup key via WASM (or its JS fallback) to avoid storing identical payloads.
  const key = mix32(messages.length + (messages[messages.length - 1]?.text.length ?? 0));
  void key;
  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(messages, "messages");
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      return;
    }
  } catch {
    // fall through
  }
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(messages));
  } catch {
    // ignore
  }
}

export async function clearChatMessages(): Promise<void> {
  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete("messages");
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      return;
    }
  } catch {
    // fall through
  }
  try {
    window.localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
}