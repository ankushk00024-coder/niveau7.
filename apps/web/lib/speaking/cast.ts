/**
 * Who speaks each character: one fixed voice per person, the same in every sentence and every session (ElevenLabs library voices).
 * Used by the server (recordings) and the screens (which character is speaking). Changing a voice here changes the file names, so
 * that character is recorded again.
 */
export type CastVoice = { voiceId: string; voice: string; gender: "f" | "m" };

export const CAST: Record<string, CastVoice> = {
  elise: { voiceId: "d3AXX0BlgJHYFCuH9X88", voice: "Emilie", gender: "f" },
  marc: { voiceId: "OOiDJrD1goukqfTpiySr", voice: "Greg", gender: "m" },
  nadia: { voiceId: "NEjemlRxgWmL5ZGJetsB", voice: "Claire", gender: "f" },
  jp: { voiceId: "Xy5q4w05TJGcKXPWeWoz", voice: "Max Doré", gender: "m" },
  amina: { voiceId: "WW0JfNPk5DgcQdM0d6X6", voice: "Claudia (Québec)", gender: "f" },
  luc: { voiceId: "QzX5K3Qt7HvMRrjZ9Fek", voice: "Rémi (Québec)", gender: "m" },
  "st-rejean": { voiceId: "SiR4zZ1flVz0NT6S7XGX", voice: "Darren (Québec)", gender: "m" },
  "st-gabrielle": { voiceId: "2CjvGoUw3yLswYUbWLpH", voice: "Maude (Québec)", gender: "f" },
  "st-maxime": { voiceId: "jTMntimkJ1YmFkjl8alT", voice: "Olivier (Québec)", gender: "m" },
  "st-sophie": { voiceId: "6FXyooAOTqUK8m2HWm32", voice: "Marine", gender: "f" },
};

/** The character's own voice; the guided lessons (no character) use Élise or Marc. */
export function castId(persona: string | null | undefined, gender: "f" | "m"): string {
  return persona && Object.hasOwn(CAST, persona) ? persona : gender === "m" ? "marc" : "elise";
}

/** Which set of recordings a session plays: each character's own voice, or the earlier shared pair. Never both in one session. */
export type VoiceSet = "cast" | "shared";
