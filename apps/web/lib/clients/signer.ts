/**
 * The main server's stats-signing key pair (server only). Generated once, kept in Supabase Vault (`stats_signer_set` keeps the
 * first one ever written, so concurrent first calls agree), cached in memory. The private key never leaves the server.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { MAIN_ORIGIN, generateSigner, type PublicJwk, type SignerKeys } from "./signature";

if (typeof window !== "undefined") throw new Error("server-only");

let mine: SignerKeys | null = null;
export async function signerKeys(): Promise<SignerKeys | null> {
  if (mine) return mine;
  if (!billingDbConfigured()) return null;
  let raw = await serviceRpc<string | null>("stats_signer_get", {});
  if (!raw) raw = await serviceRpc<string>("stats_signer_set", { v: JSON.stringify(await generateSigner()) });
  const k = JSON.parse(raw) as SignerKeys;
  if (!k?.publicJwk?.x || !k.privateJwk?.d) return null;
  mine = k;
  return k;
}

/** The main Parlé 7 site's public key, as a client platform sees it (fetched over https, cached for an hour). */
let main: { key: PublicJwk; at: number } | null = null;
export async function mainPublicKey(force = false): Promise<PublicJwk | null> {
  if (main && !force && Date.now() - main.at < 3600_000) return main.key;
  try {
    const r = await fetch(`${MAIN_ORIGIN()}/api/platform/signer`, { cache: "no-store", redirect: "error" });
    if (!r.ok) return main?.key ?? null;
    const k = (await r.json()) as PublicJwk;
    if (k?.kty !== "EC" || k.crv !== "P-256" || !k.x || !k.y) return main?.key ?? null;
    main = { key: { kty: "EC", crv: "P-256", x: k.x, y: k.y }, at: Date.now() };
    return main.key;
  } catch {
    return main?.key ?? null;
  }
}
