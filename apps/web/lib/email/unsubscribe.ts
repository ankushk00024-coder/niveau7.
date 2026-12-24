/**
 * "Stop these e-mails" links in reminder e-mails (server only). The link names the learner by id and is signed (HMAC-SHA256 with a key
 * derived from the server's secret), so nobody can switch off someone else's e-mails and no address appears in a URL.
 * Only reminders carry it: sign-in codes and payment e-mails can't be switched off. Web Crypto only (Vercel + Cloudflare Workers).
 */
if (typeof window !== "undefined") throw new Error("unsubscribe links are server-only");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const secret = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

async function sign(userId: string): Promise<string | null> {
  const s = secret();
  if (s.length < 20) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(`p7-email-stop:${s}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(userId)));
  return [...mac.slice(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function stopUrl(base: string, userId: string | null | undefined, locale: "en" | "fr"): Promise<string | null> {
  if (!userId || !UUID.test(userId)) return null;
  const t = await sign(userId);
  return t && `${base}/api/email/stop?u=${userId}&t=${t}${locale === "fr" ? "&l=fr" : ""}`;
}

export async function stopTokenOk(userId: string, token: string): Promise<boolean> {
  if (!UUID.test(userId) || !/^[0-9a-f]{40}$/.test(token)) return false;
  const good = await sign(userId);
  if (!good) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
