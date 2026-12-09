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

/** Last account used on this device (set after a sign-in), shown as "Continue as …". Hint only. */
export function lastAccountHint(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const e = localStorage.getItem("n7.lastEmail");
    return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
  } catch {
    return null;
  }
}

/** Opened from the home screen as an app (iOS / Android), not in a browser tab. */
export function isHomeScreenApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** Inside an app's own browser (Instagram, Facebook, LinkedIn, Snapchat, TikTok, Android WebView…), where Google blocks sign-in. */
export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\/|; wv\)/i.test(ua);
}
