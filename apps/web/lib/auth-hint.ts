/**
 * Synchronous hint, before Supabase has answered: does this browser hold a saved sign-in?
 * Used only to avoid flashing the landing / sign-in form at people who are already signed in.
 * Never used for access decisions.
 */
export function hasStoredSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? "";
      if (/^sb-.+-auth-token$/.test(k) || k === "n7.mock.session") return true;
    }
  } catch {}
  return false;
}

/** The browser came back from Google / a magic link carrying a one-time code or token. */
export function hasAuthReturn(): boolean {
  if (typeof window === "undefined") return false;
  const q = new URLSearchParams(window.location.search);
  const h = new URLSearchParams(window.location.hash.slice(1));
  return q.has("code") || h.has("access_token");
}
