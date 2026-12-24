/** Storage for natural-voice clips (server only): the public `listen-audio` bucket, written with the secret key. */
if (typeof window !== "undefined") throw new Error("server-only");

const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVER_KEY = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const BUCKET = "listen-audio";

export function clipStoreConfigured() {
  return Boolean(URL_() && SERVER_KEY());
}
export function clipUrl(path: string) {
  return `${URL_()}/storage/v1/object/public/${BUCKET}/${path}`;
}
export async function clipExists(path: string) {
  const r = await fetch(clipUrl(path), { method: "HEAD" }).catch(() => null);
  return !!r && r.ok;
}

/**
 * The names of every stored recording, read 1,000 at a time and remembered on this server. Asking for files one by one
 * (1,134 requests every 15 minutes, up to 120 when a speaking session opens) overloaded the database on 24 December.
 */
const PAGE = 1000;
const MISS_FRESH_MS = 2 * 60_000;
let known = new Set<string>();
let readAt = 0;
let reading: Promise<boolean> | null = null;

async function readList(): Promise<boolean> {
  const key = SERVER_KEY();
  const names = new Set<string>();
  for (let offset = 0; offset < 100 * PAGE; offset += PAGE) {
    const r = await fetch(`${URL_()}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ prefix: "clips/", limit: PAGE, offset, sortBy: { column: "name", order: "asc" } }),
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!r || !r.ok) return false;
    const page = (await r.json().catch(() => null)) as { name: string }[] | null;
    if (!Array.isArray(page)) return false;
    for (const f of page) names.add(`clips/${f.name}`);
    if (page.length < PAGE) break;
  }
  known = names;
  readAt = Date.now();
  return true;
}

/** Which of these recordings exist. A missing one is looked up again after 2 minutes, or at once with `fresh`. */
export async function clipsThere(paths: string[], fresh = false): Promise<Set<string>> {
  const has = () => new Set(paths.filter((p) => known.has(p)));
  const old = !readAt || Date.now() - readAt > MISS_FRESH_MS;
  if (!fresh && (!old || (readAt && paths.every((p) => known.has(p))))) return has();
  reading ??= readList().finally(() => {
    reading = null;
  });
  if (await reading) return has();
  // the list can't be read: ask file by file, only a few at a time
  const found = has();
  const ask = paths.filter((p) => !found.has(p));
  let next = 0;
  const work = async () => {
    while (next < ask.length) {
      const p = ask[next++];
      if (await clipExists(p)) found.add(p);
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
  return found;
}

export async function saveClip(path: string, wav: Uint8Array) {
  const key = SERVER_KEY();
  const r = await fetch(`${URL_()}/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, apikey: key, "content-type": "audio/wav", "cache-control": "31536000", "x-upsert": "true" },
    body: new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }),
  });
  if (!r.ok) throw new Error(`upload_${r.status}`);
  known.add(path);
}
