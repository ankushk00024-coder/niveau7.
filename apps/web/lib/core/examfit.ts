/**
 * PRD M6 Exam Fit Test — a 10-minute taste of TEF vs TCF formats + profile → recommendation with
 * reasons (sets goals.exam). Both families are accepted for the PRD goals; the choice is about which
 * format suits the learner. Deterministic so it can be tested; copy stays informational.
 */
import type { Bi } from "@/lib/i18n";
import type { ExamType, GoalType } from "@/lib/types";

export interface ExamFitInput {
  goal: GoalType;
  speaking: "convince" | "interview" | "either";
  writing: "two_long" | "three_short" | "either";
  /** 1 (hard going) … 5 (felt natural) after each taste task */
  tasteTef: number;
  tasteTcf: number;
}
export interface ExamFitResult {
  family: "TEF" | "TCF";
  exam: ExamType;
  scores: { tef: number; tcf: number };
  confidence: "clear" | "slight" | "toss_up";
  reasons: Bi[];
}

export function examFit(i: ExamFitInput): ExamFitResult {
  let tef = 0;
  let tcf = 0;
  const reasons: { w: number; fam: "TEF" | "TCF"; r: Bi }[] = [];
  if (i.speaking === "convince") {
    tef += 2;
    reasons.push({ w: 2, fam: "TEF", r: { en: "You prefer persuading someone in a role-play — TEF speaking section B is exactly that (about 10 minutes).", fr: "Vous préférez convaincre quelqu’un dans un jeu de rôle — c’est la section B de l’oral du TEF (environ 10 minutes)." } });
  } else if (i.speaking === "interview") {
    tcf += 2;
    reasons.push({ w: 2, fam: "TCF", r: { en: "You prefer a guided interview and giving your opinion — that matches the three TCF speaking tasks (about 12 minutes).", fr: "Vous préférez l’entretien dirigé et donner votre avis — cela correspond aux trois tâches orales du TCF (environ 12 minutes)." } });
  }
  if (i.writing === "two_long") {
    tef += 1.5;
    reasons.push({ w: 1.5, fam: "TEF", r: { en: "You like fewer, longer texts — TEF writing is two tasks, the second an argued letter.", fr: "Vous aimez écrire moins de textes, mais plus longs — l’écrit du TEF compte deux tâches, dont une lettre argumentée." } });
  } else if (i.writing === "three_short") {
    tcf += 1.5;
    reasons.push({ w: 1.5, fam: "TCF", r: { en: "You like several shorter texts — TCF writing is three tasks that build up in length.", fr: "Vous aimez plusieurs textes courts — l’écrit du TCF compte trois tâches de longueur croissante." } });
  }
  const d = i.tasteTef - i.tasteTcf;
  if (d > 0) {
    tef += d;
    reasons.push({ w: d, fam: "TEF", r: { en: "The TEF-style taste felt more natural to you.", fr: "L’essai de type TEF vous a semblé plus naturel." } });
  } else if (d < 0) {
    tcf += -d;
    reasons.push({ w: -d, fam: "TCF", r: { en: "The TCF-style taste felt more natural to you.", fr: "L’essai de type TCF vous a semblé plus naturel." } });
  }
  const family: "TEF" | "TCF" = tef >= tcf ? "TEF" : "TCF";
  const gap = Math.abs(tef - tcf);
  const confidence = gap >= 3 ? "clear" : gap >= 1 ? "slight" : "toss_up";
  const quebec = i.goal === "QUEBEC_PEQ" || i.goal === "QUEBEC_PSTQ";
  const exam: ExamType = quebec ? (family === "TEF" ? "TEFAQ" : "TCF_QUEBEC") : family === "TEF" ? "TEF_CANADA" : "TCF_CANADA";
  const out = reasons.filter((x) => x.fam === family).sort((a, b) => b.w - a.w).map((x) => x.r);
  if (confidence === "toss_up")
    out.push({ en: "Both formats suit you about equally — pick the one with the earliest seat at a centre near you.", fr: "Les deux formats vous conviennent à peu près autant — choisissez celui qui a la place la plus proche dans le temps près de chez vous." });
  out.push({ en: "Both are accepted for your goal; check current requirements on the official sites before booking.", fr: "Les deux sont acceptés pour votre objectif ; vérifiez les exigences actuelles sur les sites officiels avant de réserver." });
  return { family, exam, scores: { tef, tcf }, confidence, reasons: out };
}
