import type { Bi } from "@/lib/i18n";

/**
 * Free vs Premium. Free learners keep writing practice, listening practice and the score tools (CRS calculator,
 * score translator) for good. Every other feature is Premium, with one free try each (FREE_TRY_MINUTES long, enforced
 * by the database — `feature_trial_take` / `feature_access`). Keep these lists in step with
 * `private.feature_known` / `private.feature_free` in supabase/migrations/20261129000200_billing.sql.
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
  | "strategy";

export const FREE_FEATURES: readonly Feature[] = ["writing", "listening", "tools"];
export const FREE_TRY_MINUTES = 60;

export function isFree(f: Feature) {
  return FREE_FEATURES.includes(f);
}

export const FEATURE_LABEL: Record<Feature, Bi> = {
  writing: { en: "Writing practice", fr: "Pratique de l’écrit" },
  listening: { en: "Listening practice", fr: "Pratique de l’écoute" },
  tools: { en: "Score tools", fr: "Outils de score" },
  speaking: { en: "Speaking with an AI examiner", fr: "L’oral avec un examinateur IA" },
  reading: { en: "Reading practice", fr: "Pratique de la lecture" },
  mock: { en: "Practice exams", fr: "Examens blancs" },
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
  ["/app/read", "reading"],
  ["/app/mock", "mock"],
  ["/app/diagnostic", "diagnostic"],
  ["/app/genome", "genome"],
  ["/app/shadow", "pronunciation"],
  ["/app/armour", "opinion"],
  ["/app/ghost", "ghost"],
  ["/app/story", "story"],
  ["/app/duels", "duels"],
  ["/app/squad", "squad"],
  ["/app/streak", "streak"],
  ["/app/theme-radar", "topics"],
  ["/app/results", "results"],
  ["/app/reviews", "reviews"],
  ["/app/draw", "draw"],
];

export function featureForPath(path: string): Feature | null {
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
