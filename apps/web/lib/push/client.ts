/** What this browser can do with notifications right now (browser only; no network). */
import { isHomeScreenApp } from "@/lib/auth-hint";

export type PushHere = "on" | "off" | "denied" | "ios_home" | "unsupported";

export async function pushHere(): Promise<PushHere> {
  if (typeof window === "undefined") return "unsupported";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // iPhone/iPad: Web Push only exists inside the home-screen app (iOS 16.4+)
  if (iPhone && !isHomeScreenApp()) return "ios_home";
  if (!supported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    return sub ? "on" : "off";
  } catch {
    return "off";
  }
}
