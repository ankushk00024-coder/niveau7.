/**
 * Signed stats requests (Web Crypto only: Vercel, Cloudflare Workers, browsers, Node 20+).
 * The main Parlé 7 server signs "parle7-stats/1|<target host>|<unix seconds>" with its ECDSA P-256 private key; a client
 * platform (same code) accepts the request only if the signature checks out against the public key served by the main site
 * (MAIN_ORIGIN/api/platform/signer), the host is its own and the time is within 5 minutes. No shared password anywhere.
 */

export const MAIN_ORIGIN = () => (process.env.PARLE7_MAIN_ORIGIN || "https://www.parle7.com").replace(/\/+$/, "");
export const SIG_HEADER = "x-p7-stats-sig";
export const MAX_SKEW_S = 300;

export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };
export type SignerKeys = { publicJwk: PublicJwk; privateJwk: JsonWebKey };

const ALG = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN = { name: "ECDSA", hash: "SHA-256" } as const;

const b64url = (buf: ArrayBuffer) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export const message = (host: string, ts: number) => `parle7-stats/1|${host.toLowerCase()}|${ts}`;

export async function generateSigner(): Promise<SignerKeys> {
  const pair = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  const priv = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  return { publicJwk: { kty: "EC", crv: "P-256", x: pub.x!, y: pub.y! }, privateJwk: priv };
}

/** Header value for a request to `url`: "<unix seconds>.<signature>". */
export async function signFor(url: string, privateJwk: JsonWebKey, now = Date.now()): Promise<string> {
  const ts = Math.floor(now / 1000);
  const key = await crypto.subtle.importKey("jwk", privateJwk, ALG, false, ["sign"]);
  const sig = await crypto.subtle.sign(SIGN, key, new TextEncoder().encode(message(new URL(url).host, ts)));
  return `${ts}.${b64url(sig)}`;
}

/** Checks a header value for this host. */
export async function verifySig(header: string, host: string, publicJwk: PublicJwk, now = Date.now()): Promise<boolean> {
  const m = /^(\d{9,11})\.([A-Za-z0-9_-]{40,200})$/.exec(header.trim());
  if (!m) return false;
  const ts = Number(m[1]);
  if (Math.abs(now / 1000 - ts) > MAX_SKEW_S) return false;
  if (publicJwk?.kty !== "EC" || publicJwk.crv !== "P-256" || !publicJwk.x || !publicJwk.y) return false;
  try {
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: publicJwk.x, y: publicJwk.y, ext: true }, ALG, false, ["verify"]);
    return await crypto.subtle.verify(SIGN, key, unb64url(m[2]), new TextEncoder().encode(message(host, ts)));
  } catch {
    return false;
  }
}
