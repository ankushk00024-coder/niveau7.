/**
 * The app's VAPID key pair (server only). Generated once here, stored in Supabase Vault (`push_vapid_set` keeps the first
 * one ever written, so concurrent first calls agree), cached in memory. The private key never leaves the server.
 */
if (typeof window !== "undefined") throw new Error("push is server-only");

import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { generateVapid, type VapidKeys } from "../webpush";

let cached: VapidKeys | null = null;

export async function vapidKeys(): Promise<VapidKeys | null> {
  if (cached) return cached;
  if (!billingDbConfigured()) return null;
  let raw = await serviceRpc<string | null>("push_vapid_get", {});
  if (!raw) raw = await serviceRpc<string>("push_vapid_set", { v: JSON.stringify(await generateVapid()) });
  const k = JSON.parse(raw) as VapidKeys;
  if (!k?.publicKey || !k.privateJwk?.d) return null;
  cached = k;
  return k;
}

/** VAPID "sub": a bare mailto address (EMAIL_FROM may carry a display name, which Apple's push service rejects). */
export const VAPID_SUBJECT = () => {
  const m = (process.env.EMAIL_FROM ?? "").match(/[^\s<>@]+@[^\s<>@]+\.[A-Za-z]{2,}/);
  return `mailto:${m ? m[0] : "hello@parle7.com"}`;
};
