/**
 * Learner recordings, kept on this device in IndexedDB until Supabase Storage is connected
 * (bucket `audio/{userId}/{sessionId}/{turn}.m4a`). Every call is safe when IndexedDB is missing.
 */
const DB = "n7-audio";
const STORE = "clips";

type Clip = { key: string; blob: Blob; created_at: number };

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

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req ? (req.result as T) : null);
      t.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const audioKey = (sessionId: string, turnIdx: number) => `${sessionId}/${turnIdx}`;

export async function saveClip(key: string, blob: Blob) {
  await tx("readwrite", (s) => s.put({ key, blob, created_at: Date.now() } satisfies Clip));
}
export async function getClip(key: string): Promise<Blob | null> {
  const c = await tx<Clip>("readonly", (s) => s.get(key));
  return c?.blob ?? null;
}
export async function deleteAllClips() {
  await tx("readwrite", (s) => s.clear());
}
/** Client-side stand-in for the audio retention cron (PRD M4). Returns how many clips were removed. */
export async function purgeOlderThan(days: number): Promise<number> {
  const all = (await tx<Clip[]>("readonly", (s) => s.getAll())) ?? [];
  const cutoff = Date.now() - days * 864e5;
  const old = all.filter((c) => c.created_at < cutoff);
  if (old.length) await tx("readwrite", (s) => old.forEach((c) => s.delete(c.key)));
  return old.length;
}
/** Every recording on this device (for the data export). */
export async function listClips(): Promise<{ key: string; blob: Blob; created_at: number }[]> {
  return ((await tx<Clip[]>("readonly", (s) => s.getAll())) ?? []).map((c) => ({ key: c.key, blob: c.blob, created_at: c.created_at }));
}
