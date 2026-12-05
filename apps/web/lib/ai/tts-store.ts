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
export async function saveClip(path: string, wav: Uint8Array) {
  const key = SERVER_KEY();
  const r = await fetch(`${URL_()}/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, apikey: key, "content-type": "audio/wav", "cache-control": "31536000", "x-upsert": "true" },
    body: new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }),
  });
  if (!r.ok) throw new Error(`upload_${r.status}`);
}
