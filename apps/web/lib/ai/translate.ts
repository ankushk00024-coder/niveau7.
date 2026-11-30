/**
 * Translate-to-English for practice questions (pure helpers, shared by the route and tests).
 * Free learners get FREE_TRANSLATIONS in total; Premium is unlimited. Web-standard only (crypto.subtle).
 */
import type { Schema } from "@/lib/ai/gemini";

export const FREE_TRANSLATIONS = 5;
export const MAX_PARTS = 16;
export const MAX_CHARS = 8000;

export type TranslateStatus = { premium: boolean; used: number; limit: number };

/** Cleans the request: 1–16 non-empty strings, ≤ 8000 characters in total. Returns null when invalid. */
export function cleanParts(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_PARTS) return null;
  const parts = input.map((x) => (typeof x === "string" ? x.replace(/\s+\n/g, "\n").trim() : ""));
  if (parts.some((p) => !p)) return null;
  if (parts.reduce((n, p) => n + p.length, 0) > MAX_CHARS) return null;
  return parts;
}

/** Stable cache key for a set of French parts. */
export async function hashParts(parts: string[]): Promise<string> {
  const bytes = new TextEncoder().encode(`v1\u0000${parts.join("\u0000")}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const TRANSLATE_SCHEMA: Schema = {
  type: "OBJECT",
  properties: { en: { type: "ARRAY", items: { type: "STRING" } } },
  required: ["en"],
};

export function translatePrompt(parts: string[]) {
  const system = `You are a professional French-to-English translator for Parlé 7, an app that prepares newcomers to Canada for the TEF Canada and TCF Canada French exams.
Translate each numbered French text into natural, accurate Canadian English so a learner can understand exactly what the question asks.
Rules:
- Translate the meaning faithfully. Do not add, explain, answer, simplify or correct anything.
- Keep names, numbers, times, prices and line breaks. Keep blanks like "___" and "…" as they are.
- Quebec/Canadian terms keep their Canadian meaning (e.g. "courriel" → "email", "fin de semaine" → "weekend", "dépanneur" → "convenience store").
- If a text is already English or is only a name or number, return it unchanged.
- Return exactly ${parts.length} translations, in the same order, in the "en" array.`;
  const user = parts.map((p, i) => `[${i + 1}]\n${p}`).join("\n\n");
  return { system, user };
}

/** Accepts the model's answer only if it has one non-empty translation per part. */
export function validTranslation(parts: string[], out: unknown): string[] | null {
  const en = (out as { en?: unknown } | null)?.en;
  if (!Array.isArray(en) || en.length !== parts.length) return null;
  const clean = en.map((x) => (typeof x === "string" ? x.trim() : ""));
  if (clean.some((x) => !x || x.length > 4 * MAX_CHARS)) return null;
  return clean;
}

/** How many free translations remain (Infinity for Premium). */
export function remaining(s: TranslateStatus | null): number {
  if (!s) return FREE_TRANSLATIONS;
  return s.premium ? Infinity : Math.max(0, s.limit - s.used);
}
