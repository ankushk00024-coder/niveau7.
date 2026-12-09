/** Browser side of creator links: the p7_ref cookie set by /r/<slug> (readable on purpose, no personal data in it). */
import { parseRefCookie, REF_COOKIE } from "./shared";

export function readRef(): { slug: string; source: string | null } | null {
  if (typeof document === "undefined") return null;
  const m = new RegExp(`(?:^|;\\s*)${REF_COOKIE}=([^;]*)`).exec(document.cookie);
  return parseRefCookie(m?.[1]);
}

export function clearRef() {
  if (typeof document === "undefined") return;
  document.cookie = `${REF_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
}
