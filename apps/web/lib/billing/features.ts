import type { Bi } from "@/lib/i18n";

/**
 * Free, Premium ($29) and Pro ($59). Free learners keep writing, listening, the score tools and vocabulary for good,
 * and can use every other feature once a day (a FREE_TRY_MINUTES use that starts when they open it, one per local day).
 * Premium unlocks everything except PRO_FEATURES (full mock tests, PDF question packs), which only Pro has.
 * Enforced by the database (`feature_trial_take` / `feature_access`). Keep these lists in step with
 * `private.feature_known` / `feature_free` / `feature_pro` in supabase/migrations/20261204000100_plans.sql.
 */
export type Feature =
  | "writing"
  | "listening"
  | "tools"
  | "speaking"
  | "reading"
  | "mock"
  | "diagnostic"
  | "genome"
  | "pronunciation"
  | "opinion"
  | "ghost"
  | "story"
  | "duels"
  | "squad"
  | "streak"
  | "topics"
  | "results"
  | "reviews"
  | "draw"
  | "strategy"
  | "pdfs"
  | "vocab";

export const FREE_FEATURES: readonly Feature[] = ["writing", "listening", "tools", "vocab"];
/** Only in Pro. */
export const PRO_FEATURES: readonly Feature[] = ["mock", "pdfs"];
/** Length of the one free use a day. */
export const FREE_TRY_MINUTES = 5;

export function isFree(f: Feature) {
  return FREE_FEATURES.includes(f);
}
export function isProOnly(f: Feature) {
  return PRO_FEATURES.includes(f);
}

/** Today's free use of a feature: "open" (minutes left), "used" (come back tomorrow) or "none" (not opened today). */
export function dailyUse(startedIso: string | undefined | null, dayStartIso: string | undefined | null, now = Date.now()): { state: "none" | "open" | "used"; minutesLeft: number } {
  if (!startedIso) return { state: "none", minutesLeft: 0 };
  const started = new Date(startedIso).getTime();
  const day0 = dayStartIso ? new Date(dayStartIso).getTime() : new Date(new Date(now).toDateString()).getTime();
  if (started < day0) return { state: "none", minutesLeft: 0 };
  const left = Math.ceil((started + FREE_TRY_MINUTES * 60_000 - now) / 60_000);
  return left > 0 ? { state: "open", minutesLeft: left } : { state: "used", minutesLeft: 0 };
}

export const FEATURE_LABEL: Record<Feature, Bi> = {
  writing: { en: "Writing practice", fr: "Pratique de l’écrit" },
  listening: { en: "Listening practice", fr: "Pratique de l’écoute" },
  tools: { en: "Score tools", fr: "Outils de score" },
  speaking: { en: "Speaking with an AI examiner", fr: "L’oral avec un examinateur IA" },
  reading: { en: "Reading practice", fr: "Pratique de la lecture" },
  mock: { en: "Full mock tests", fr: "Examens blancs complets" },
  diagnostic: { en: "The full level test", fr: "Le test de niveau complet" },
  genome: { en: "Repeat mistakes", fr: "Erreurs fréquentes" },
  pronunciation: { en: "Pronunciation", fr: "Prononciation" },
  opinion: { en: "Opinion practice", fr: "Défendre une opinion" },
  ghost: { en: "Beat your score", fr: "Battre votre score" },
  story: { en: "Story mode", fr: "Mode histoire" },
  duels: { en: "Duels", fr: "Duels" },
  squad: { en: "Study with friends", fr: "Étudier avec des amis" },
  streak: { en: "Streaks", fr: "Séries" },
  topics: { en: "Exam topics", fr: "Sujets d’examen" },
  results: { en: "Your exam results", fr: "Vos résultats d’examen" },
  reviews: { en: "Examiner reviews", fr: "Corrections par un examinateur" },
  draw: { en: "Draw-day challenges", fr: "Défis des jours de tirage" },
  strategy: { en: "Exam strategy tools", fr: "Outils de stratégie" },
  pdfs: { en: "PDF question packs", fr: "Recueils de questions PDF" },
  vocab: { en: "Vocabulary", fr: "Vocabulaire" },
};

/** Route → feature. Longest prefix wins; routes not listed (home, plan, practice list, profile, billing…) stay open. */
const ROUTES: [string, Feature][] = [
  ["/app/write", "writing"],
  ["/app/attempts", "writing"],
  ["/app/diagnostic/writing", "diagnostic"],
  ["/app/listen", "listening"],
  ["/app/tools/crs", "tools"],
  ["/app/tools/score-translator", "tools"],
  ["/app/tools/exam-fit", "strategy"],
  ["/app/tools/booking", "strategy"],
  ["/app/speak", "speaking"],
  ["/app/speak/guided", "pronunciation"], // same checker, so the same daily use as Pronunciation
  ["/app/read", "reading"],
  ["/app/mock", "mock"],
  ["/app/diagnostic", "diagnostic"],
  ["/app/genome", "genome"],
  ["/app/shadow", "pronunciation"],
  ["/app/armour", "opinion"],
  ["/app/ghost", "ghost"],
  ["/app/story", "story"],
  ["/app/duels", "duels"],
  ["/app/streak", "streak"],
  ["/app/theme-radar", "topics"],
  ["/app/results", "results"],
  ["/app/reviews", "reviews"],
  ["/app/draw", "draw"],
  ["/app/pdfs", "pdfs"],
  ["/app/vocab", "vocab"],
];

/** Menus: choosing between Guided Speaking and Exam Practice, or picking a lesson, never uses up the day's free minutes. */
const MENUS = new Set(["/app/speak", "/app/speak/guided"]);

export function featureForPath(path: string): Feature | null {
  if (MENUS.has(path)) return null;
  let best: [string, Feature] | null = null;
  for (const r of ROUTES) {
    if ((path === r[0] || path.startsWith(r[0] + "/")) && (!best || r[0].length > best[0].length)) best = r;
  }
  return best ? best[1] : null;
}

/** Practice sets live under /app/sets/[id]; their feature depends on the set's skill. */
export function featureForSetSkill(skill: "listening" | "reading", context?: string): Feature {
  if (context === "diagnostic") return "diagnostic";
  if (context === "mock") return "mock";
  if (context === "draw") return "draw";
  return skill === "listening" ? "listening" : "reading";
}
