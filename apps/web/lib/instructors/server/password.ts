/**
 * Teachers' passwords. Only a salted, deliberately slow fingerprint is stored (PBKDF2-SHA256). Cloudflare Workers allow at most
 * 100,000 rounds in one call, so the work is chained: 6 × 100,000. Web Crypto only.
 */
const ROUNDS = 100_000;
const CHAIN = 6;
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, chain: number): Promise<Uint8Array> {
  let secret: Uint8Array<ArrayBuffer> = new TextEncoder().encode(password.normalize("NFKC"));
  for (let i = 0; i < chain; i++) {
    const key = await crypto.subtle.importKey("raw", secret, "PBKDF2", false, ["deriveBits"]);
    secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS }, key, 256));
  }
  return secret;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `p1$${CHAIN}$${hex(salt)}$${hex(await derive(password, salt, CHAIN))}`;
}

/** With no stored password it does the same work and says no, so the time taken doesn't reveal who has an account. */
export async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  const m = /^p1\$(\d{1,2})\$([0-9a-f]{32})\$([0-9a-f]{64})$/.exec(stored ?? "");
  const got = await derive(password, m ? bytes(m[2]) : new Uint8Array(16), m ? +m[1] : CHAIN);
  if (!m) return false;
  const want = bytes(m[3]);
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want[i] ^ got[i];
  return diff === 0;
}
