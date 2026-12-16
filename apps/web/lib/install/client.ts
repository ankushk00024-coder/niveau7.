"use client";
/**
 * Browser side of "put Parlé 7 on your home screen": the one-tap install event (Chrome/Edge/Samsung offer it once per page
 * load), a random id for this browser (so staff can see each device), snoozes, and the "open the guide" event.
 */
import { currentDevice, type DeviceInfo } from "./device";

export type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
export const INSTALL_OPEN = "p7:install-open";
export const INSTALLED = "p7:installed";

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for our own button
    deferred = e as InstallPromptEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    try {
      localStorage.setItem(KEYS.installedAt, String(Date.now()));
    } catch {}
    listeners.forEach((f) => f());
    window.dispatchEvent(new Event(INSTALLED));
  });
}

export const KEYS = {
  device: "p7.device.id",
  pinged: "p7.device.pinged", // session: this app session already told the server
  card: "p7.install.card", // device: card closed (timestamp) → hidden 3 days
  coach: "p7.install.coach", // device: last day the guide opened by itself (YYYY-MM-DD)
  later: "p7.install.later", // device: "Not now" in the guide (timestamp) → no auto-open for 7 days
  installedAt: "p7.install.done", // device: the browser said "installed"
};

export function canOneTap(): boolean {
  return !!deferred;
}
export function onInstallChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
/** Chrome's own install dialog. true = installed. */
export async function oneTapInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  listeners.forEach((f) => f());
  try {
    await e.prompt();
    const r = await e.userChoice;
    return r.outcome === "accepted";
  } catch {
    return false;
  }
}

export function deviceId(): string {
  try {
    let id = localStorage.getItem(KEYS.device);
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(KEYS.device, id);
    }
    return id;
  } catch {
    return "00000000-0000-4000-8000-000000000000";
  }
}

export function openInstallGuide() {
  window.dispatchEvent(new Event(INSTALL_OPEN));
}

const DAY = 86_400_000;
export function snoozed(key: string, days: number): boolean {
  try {
    const t = Number(localStorage.getItem(key) || 0);
    return t > 0 && Date.now() - t < days * DAY;
  } catch {
    return false;
  }
}
export function snooze(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {}
}

/**
 * Android phone/tablet model ("Pixel 8", "SM-S918B") when the browser shares it (Chrome, Edge, Samsung Internet via
 * User-Agent Client Hints). iPhone and computers never share a model → null. Never throws.
 */
export async function deviceModel(): Promise<string | null> {
  try {
    const uad = (navigator as Navigator & { userAgentData?: { mobile?: boolean; platform?: string; getHighEntropyValues?: (h: string[]) => Promise<{ model?: string }> } }).userAgentData;
    if (!uad?.getHighEntropyValues || uad.platform !== "Android") return null;
    const v = await uad.getHighEntropyValues(["model"]);
    const m = (v.model ?? "").trim().slice(0, 60);
    return /^[A-Za-z0-9 ._()+-]{1,60}$/.test(m) ? m : null;
  } catch {
    return null;
  }
}

/** This device now (installed counts the "appinstalled" event too: Chrome fires it before the app is ever opened). */
export function thisDevice(): DeviceInfo | null {
  const d = currentDevice();
  if (!d) return null;
  let done = false;
  try {
    done = !!localStorage.getItem(KEYS.installedAt);
  } catch {}
  return done ? { ...d, installed: true } : d;
}
