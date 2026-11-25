/**
 * Feature flags (PostHog in production). Preview: stored per browser; staff toggle them in /admin/flags.
 * - story_s1: Canada Life season 1, episodes 1–4 (PRD M8 DoD: “live behind a flag”)
 * - realtime_voice: RealtimeVoiceProvider A/B against turn-based (PRD M8, optional)
 */
import type { FeatureFlag } from "@/lib/types";

export const FLAG_DEFAULTS: FeatureFlag[] = [
  { key: "story_s1", on: true, description: "Canada Life season 1 (episodes 1–4) for learners" },
  { key: "realtime_voice", on: false, description: "Realtime speech-to-speech examiner voice (A/B vs turn-based)" },
];
const KEY = "n7.flags";

function store(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}
export function flagOn(key: FeatureFlag["key"]) {
  if (typeof window === "undefined") return FLAG_DEFAULTS.find((f) => f.key === key)!.on;
  const s = store();
  return key in s ? !!s[key] : FLAG_DEFAULTS.find((f) => f.key === key)!.on;
}
export function listFlags(): FeatureFlag[] {
  return FLAG_DEFAULTS.map((f) => ({ ...f, on: flagOn(f.key) }));
}
export function setFlag(key: FeatureFlag["key"], on: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...store(), [key]: on }));
  } catch {
    /* storage unavailable */
  }
}
