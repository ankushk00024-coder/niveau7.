import type { Bi } from "@/lib/i18n";
import type { ExamType, GoalType, Skill } from "@/lib/types";

/** Target levels prefilled by goal (PRD M2: "target levels prefilled by goal"). */
export const DEFAULT_TARGETS: Record<GoalType, Record<Skill, number>> = {
  EXPRESS_ENTRY: { listening: 7, reading: 7, writing: 7, speaking: 7 },
  // Francophone Mobility work permits ask for NCLC 5 in speaking and listening
  WORK_PERMIT: { listening: 5, reading: 5, writing: 5, speaking: 5 },
  QUEBEC_PEQ: { listening: 7, reading: 5, writing: 5, speaking: 7 },
  QUEBEC_PSTQ: { listening: 7, reading: 5, writing: 5, speaking: 7 },
  CITIZENSHIP: { listening: 4, reading: 4, writing: 4, speaking: 4 },
  SLE: { listening: 7, reading: 7, writing: 7, speaking: 7 },
  CAREER: { listening: 7, reading: 7, writing: 7, speaking: 7 },
  OTHER: { listening: 7, reading: 7, writing: 7, speaking: 7 },
};

export const GOAL_LABEL: Record<GoalType, Bi> = {
  EXPRESS_ENTRY: { en: "Express Entry", fr: "Entrée express" },
  WORK_PERMIT: { en: "Work permit extension", fr: "Prolonger mon permis de travail" },
  QUEBEC_PEQ: { en: "Quebec — PEQ", fr: "Québec — PEQ" },
  QUEBEC_PSTQ: { en: "Quebec — PSTQ", fr: "Québec — PSTQ" },
  CITIZENSHIP: { en: "Citizenship", fr: "Citoyenneté" },
  SLE: { en: "Public service (SLE)", fr: "Fonction publique (ELS)" },
  CAREER: { en: "Bilingual career", fr: "Carrière bilingue" },
  OTHER: { en: "Something else", fr: "Autre" },
};

export const EXAM_LABEL: Record<ExamType, string> = {
  TEF_CANADA: "TEF Canada",
  TCF_CANADA: "TCF Canada",
  TCF_QUEBEC: "TCF Québec",
  TEFAQ: "TEFAQ",
  SLE: "SLE",
  CITIZENSHIP: "TEF/TCF",
};

export function examOptionsFor(goal: GoalType): ExamType[] {
  if (goal === "QUEBEC_PEQ" || goal === "QUEBEC_PSTQ") return ["TEFAQ", "TCF_QUEBEC", "TEF_CANADA", "TCF_CANADA"];
  return ["TEF_CANADA", "TCF_CANADA"];
}

export const SKILL_LABEL: Record<Skill, Bi & { code: string }> = {
  listening: { en: "Listening", fr: "Compréhension orale", code: "CO" },
  reading: { en: "Reading", fr: "Compréhension écrite", code: "CE" },
  writing: { en: "Writing", fr: "Expression écrite", code: "EE" },
  speaking: { en: "Speaking", fr: "Expression orale", code: "EO" },
};

export const ANCHOR_CHIPS: Bi[] = [
  { en: "Before work, with coffee", fr: "Avant le travail, avec un café" },
  { en: "On my commute", fr: "Dans les transports" },
  { en: "Lunch break", fr: "À la pause du midi" },
  { en: "After dinner at my desk", fr: "Après le souper, à mon bureau" },
  { en: "Before bed", fr: "Avant de dormir" },
  { en: "Weekend mornings", fr: "Les matins de fin de semaine" },
];

export const L1_OPTIONS: [string, string][] = [
  ["en", "English"],
  ["hi", "हिन्दी · Hindi"],
  ["pa", "ਪੰਜਾਬੀ · Punjabi"],
  ["ur", "اردو · Urdu"],
  ["tl", "Tagalog"],
  ["zh", "中文 · Chinese"],
  ["ar", "العربية · Arabic"],
  ["fa", "فارسی · Persian"],
  ["es", "Español · Spanish"],
  ["pt", "Português · Portuguese"],
  ["other", "Other / Autre"],
];

export function formatDate(iso: string, locale: "en" | "fr", opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { ...opts, timeZone: "UTC" });
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function weeksUntil(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d) - Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  return Math.round(ms / (7 * 864e5));
}

/** Exams are booked by month: the goal stores the 1st of that month (YYYY-MM-01). */
export function examMonthIso(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** The next 24 months, starting with the current one, as YYYY-MM-01. */
export function monthOptions(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return Array.from({ length: 24 }, (_, i) => examMonthIso(y + Math.floor((m + i) / 12), ((m + i) % 12) + 1));
}

/** "May 2027" / "mai 2027" */
export function formatMonth(iso: string, locale: "en" | "fr", short = false) {
  return formatDate(iso.slice(0, 7) + "-01", locale, { year: "numeric", month: short ? "short" : "long" });
}
