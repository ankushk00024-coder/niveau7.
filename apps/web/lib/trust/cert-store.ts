/**
 * Certificate files on this device (IndexedDB) until Supabase Storage is connected
 * (private bucket `certificates/{userId}/{certificateId}.pdf|jpg`, owner + staff read).
 * Every call is safe when IndexedDB is missing.
 */
const DB = "n7-certificates";
const STORE = "files";

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCertFile(key: string, blob: Blob): Promise<boolean> {
  const db = await open();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(STORE, "readwrite");
      t.objectStore(STORE).put({ key, blob, created_at: Date.now() });
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getCertFile(key: string): Promise<Blob | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as { blob: Blob } | undefined)?.blob ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
