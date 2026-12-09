/**
 * Creator dashboard keys (server only). A key is 32 random bytes (base64url, 43 chars) that travels only in the link's
 * #fragment (never sent to servers by browsers, never in logs); the database stores its sha256 alone.
 */
if (typeof window !== "undefined") throw new Error("server-only");

export const KEY_RE = /^[A-Za-z0-9_-]{43}$/;

export function newKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function keyHash(key: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export const dashboardUrl = (base: string, key: string) => `${base.replace(/\/+$/, "")}/creator#k=${key}`;
