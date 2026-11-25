/**
 * PRD M10 Theme Radar. After an official exam, learners report THEMES AND FORMATS ONLY (topic category,
 * task type, perceived difficulty). Free text is screened and rejected if it looks like a verbatim question.
 * Reports are aggregated weekly (with decay) into theme weights that bias Content Studio generation.
 */
import { moderate } from "@/lib/social/moderation";

export const THEME_CATEGORIES = ["housing", "work", "health", "environment", "education", "technology", "transport", "culture", "community", "consumption", "family", "travel", "leisure", "daily_life"] as const;
export type ThemeCat = (typeof THEME_CATEGORIES)[number];
export const THEME_NAME: Record<ThemeCat, { en: string; fr: string; emoji: string }> = {
  housing: { en: "Housing", fr: "Logement", emoji: "🏠" },
  work: { en: "Work", fr: "Travail", emoji: "💼" },
  health: { en: "Health", fr: "Santé", emoji: "🩺" },
  environment: { en: "Environment", fr: "Environnement", emoji: "🌲" },
  education: { en: "Education", fr: "Éducation", emoji: "🎓" },
  technology: { en: "Technology", fr: "Technologie", emoji: "💻" },
  transport: { en: "Transport", fr: "Transport", emoji: "🚌" },
  culture: { en: "Culture", fr: "Culture", emoji: "🎭" },
  community: { en: "Community", fr: "Communauté", emoji: "🤝" },
  consumption: { en: "Shopping & money", fr: "Consommation", emoji: "🛒" },
  family: { en: "Family", fr: "Famille", emoji: "👨‍👩‍👧" },
  travel: { en: "Travel", fr: "Voyage", emoji: "✈️" },
  leisure: { en: "Leisure", fr: "Loisirs", emoji: "⚽" },
  daily_life: { en: "Daily life", fr: "Vie quotidienne", emoji: "☕" },
};

export type NoteIssue = "verbatim" | "too_long" | "exam_leak" | "contact_details" | "abuse";
/** Free-text screen: themes and formats only — never the question itself. */
export function screenNote(note: string | null | undefined): { ok: boolean; reasons: NoteIssue[] } {
  const t = (note ?? "").trim();
  if (!t) return { ok: true, reasons: [] };
  const reasons: NoteIssue[] = [];
  if (t.length > 160) reasons.push("too_long");
  const quoted = t.match(/[«"“]([^»"”]+)[»"”]/g) ?? [];
  if (quoted.some((q) => q.split(/\s+/).length >= 5)) reasons.push("verbatim");
  // a full question sentence, or "the question was / la question était"
  if (/\?\s*$/.test(t) && t.split(/\s+/).length >= 7) reasons.push("verbatim");
  if (/(la question (était|etait|disait)|the (exact )?question (was|said)|le sujet exact|mot pour mot|word for word|question\s*n?°?\s*\d+)/i.test(t)) reasons.push("verbatim");
  const m = moderate(t);
  for (const r of m.reasons) if (r === "exam_leak" || r === "contact_details" || r === "abuse") reasons.push(r);
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)] };
}

export interface ReportLite {
  theme: ThemeCat;
  task: string;
  difficulty: number;
  created_at: string;
  status: "accepted" | "rejected";
}
export interface ThemeWeight {
  theme: ThemeCat;
  weight: number;
  count: number;
  this_week: number;
  last_week: number;
  difficulty: number | null;
}

/**
 * Weekly aggregation: each accepted report counts 0.5^(age_weeks / half-life), plus a Laplace prior α
 * for every theme so no topic ever drops to zero. Weights sum to 1.
 */
export function themeWeights(reports: ReportLite[], now = Date.now(), halfLifeWeeks = 4, alpha = 1): ThemeWeight[] {
  const ok = reports.filter((r) => r.status === "accepted");
  const W = 7 * 864e5;
  const raw = THEME_CATEGORIES.map((theme) => {
    const rs = ok.filter((r) => r.theme === theme);
    const ages = rs.map((r) => Math.max(0, (now - new Date(r.created_at).getTime()) / W));
    const mass = ages.reduce((s, a) => s + 0.5 ** (a / halfLifeWeeks), 0) + alpha;
    return {
      theme,
      mass,
      count: rs.length,
      this_week: ages.filter((a) => a < 1).length,
      last_week: ages.filter((a) => a >= 1 && a < 2).length,
      difficulty: rs.length ? Math.round((rs.reduce((s, r) => s + r.difficulty, 0) / rs.length) * 10) / 10 : null,
    };
  });
  const total = raw.reduce((s, r) => s + r.mass, 0);
  return raw.map(({ mass, ...r }) => ({ ...r, weight: mass / total })).sort((a, b) => b.weight - a.weight);
}

/** Weighted theme pick for generation, with a 20% uniform floor so coverage never collapses. */
export function pickTheme(weights: { theme: string; weight: number }[], rand: () => number): string {
  const K = weights.length;
  const mixed = weights.map((w) => ({ theme: w.theme, p: 0.8 * w.weight + 0.2 / K }));
  let u = rand();
  for (const m of mixed) {
    if ((u -= m.p) <= 0) return m.theme;
  }
  return mixed[mixed.length - 1].theme;
}
