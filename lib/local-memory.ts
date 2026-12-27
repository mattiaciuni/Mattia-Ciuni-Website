const DB_NAME = "tominds-mind";
const DB_VERSION = 1;
const STORES = ["conversations", "personalization", "attachments", "model-cache"];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: "id", autoIncrement: true });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveConversation(messages: any[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("conversations", "readwrite");
  const store = tx.objectStore("conversations");
  store.clear();
  store.add({ id: 1, messages, savedAt: Date.now() });
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  db.close();
}

export async function loadConversation(): Promise<any[]> {
  const db = await openDB();
  const tx = db.transaction("conversations", "readonly");
  const store = tx.objectStore("conversations");
  const req = store.get(1);
  const result = await new Promise<any>((res, rej) => {
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  db.close();
  return result?.messages || [];
}

export async function clearAllMemory(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES, "readwrite");
  for (const store of STORES) {
    tx.objectStore(store).clear();
  }
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  db.close();
}

export async function savePersonalization(data: Record<string, any>): Promise<void> {
  const db = await openDB();
  const tx = db.transaction("personalization", "readwrite");
  const store = tx.objectStore("personalization");
  store.clear();
  store.add({ id: 1, data, savedAt: Date.now() });
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  db.close();
}

export async function loadPersonalization(): Promise<Record<string, any> | null> {
  const db = await openDB();
  const tx = db.transaction("personalization", "readonly");
  const store = tx.objectStore("personalization");
  const req = store.get(1);
  const result = await new Promise<any>((res, rej) => {
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  db.close();
  return result?.data || null;
}

export async function exportConversations(): Promise<string> {
  const msgs = await loadConversation();
  return JSON.stringify(msgs, null, 2);
}
