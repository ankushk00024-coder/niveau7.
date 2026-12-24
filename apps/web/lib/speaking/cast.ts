/**
 * Who speaks each character: one fixed voice per person, the same in every sentence and every session (ElevenLabs library voices).
 * Used by the server (recordings) and the screens (which character is speaking). Changing a voice here changes the file names, so
 * that character is recorded again.
 */
export type CastVoice = { voiceId: string; voice: string; gender: "f" | "m";
  /** talks slower than this voice normally does (1 = its own pace): learners need about 16 letters a second, not 20+ */ speed?: number;
  /** steadier than the shared setting (0.5): a voice whose pitch jumped from one sentence to the next */ stability?: number };

export const CAST: Record<string, CastVoice> = {
  elise: { voiceId: "d3AXX0BlgJHYFCuH9X88", voice: "Emilie", gender: "f", speed: 0.8 },
  marc: { voiceId: "eOwAMwUJEGkP44SKOXIH", voice: "Julien", gender: "m", speed: 0.75, stability: 0.6 },
  nadia: { voiceId: "NEjemlRxgWmL5ZGJetsB", voice: "Claire", gender: "f", speed: 0.78 },
  jp: { voiceId: "Xy5q4w05TJGcKXPWeWoz", voice: "Max Doré", gender: "m", speed: 0.84 },
  amina: { voiceId: "WW0JfNPk5DgcQdM0d6X6", voice: "Claudia (Québec)", gender: "f", speed: 0.9 },
  luc: { voiceId: "QzX5K3Qt7HvMRrjZ9Fek", voice: "Rémi (Québec)", gender: "m" },
  "st-rejean": { voiceId: "SiR4zZ1flVz0NT6S7XGX", voice: "Darren (Québec)", gender: "m" },
  "st-gabrielle": { voiceId: "2CjvGoUw3yLswYUbWLpH", voice: "Maude (Québec)", gender: "f" },
  "st-maxime": { voiceId: "jTMntimkJ1YmFkjl8alT", voice: "Olivier (Québec)", gender: "m" },
  "st-sophie": { voiceId: "6FXyooAOTqUK8m2HWm32", voice: "Marine", gender: "f", speed: 0.85 },
};

/** The character's own voice; the guided lessons (no character) use Élise or Marc. */
export function castId(persona: string | null | undefined, gender: "f" | "m"): string {
  return persona && Object.hasOwn(CAST, persona) ? persona : gender === "m" ? "marc" : "elise";
}

/** Which set of recordings a session plays: each character's own voice, or the earlier shared pair. Never both in one session. */
export type VoiceSet = "cast" | "shared";
