/**
 * Instructor dashboard links (server only). Same scheme as the creator dashboard: 32 random bytes in the link's #fragment,
 * only the sha256 stored in the database (instructors.portal_token_hash). A new link replaces the old one.
 */
if (typeof window !== "undefined") throw new Error("server-only");

export { KEY_RE, keyHash, newKey } from "@/lib/referral/portal";

export const teachDashboardUrl = (base: string, key: string) => `${base.replace(/\/+$/, "")}/teach/dashboard#k=${key}`;
