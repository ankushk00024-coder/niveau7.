/** Light Opinion practice grader (PRD M5: single grader + rules for drills). Preview, deterministic. */
import type { ArmourDrill, ArmourResult } from "@/lib/types";
import { applyFixes, findErrors } from "@/lib/writing/scorer";
import { norm } from "@/lib/speaking/examiner";

const STEP_RE: Record<string, RegExp> = {
  claim: /(je pense|a mon avis|selon moi|je suis (pour|contre)|je crois|il faut|devrai(t|ent)|je trouve|oui,|non,|en somme|bref|en conclusion|pour conclure|finalement)/,
  reason: /(parce que|car |puisque|en effet|grace a|c'est pour (ca|cela)|vu que)/,
  example: /(par exemple|notamment|comme moi|prenons|\d)/,
  concession: /(certes|il est vrai que|c'est vrai que|je comprends|meme si|bien que|j'admets)/,
  rebuttal: /(cependant|pourtant|neanmoins|toutefois|en revanche|mais |par contre|il suffit)/,
};
const STEP_LABEL: Record<string, { en: string; fr: string }> = {
  claim: { en: "a clear position", fr: "une position claire" },
  reason: { en: "a reason", fr: "une raison" },
  example: { en: "a concrete example", fr: "un exemple concret" },
  concession: { en: "a concession", fr: "une concession" },
  rebuttal: { en: "a rebuttal", fr: "une réfutation" },
};

export function scoreArmour(drill: ArmourDrill, text: string): ArmourResult {
  const t = norm(text);
  const steps = drill.steps ?? [];
  const found = steps.filter((s) => STEP_RE[s].test(t));
  const missing = steps.filter((s) => !found.includes(s));
  const used = [...new Set(drill.connectors.filter((c) => t.includes(norm(c))).map((c) => c.replace("'", "’")))];
  const errors = findErrors(text);
  const words = t.split(/\s+/).filter(Boolean).length;
  const stepScore = steps.length ? found.length / steps.length : used.length ? 1 : 0;
  const connScore = drill.kind === "ladder" ? used.length / Math.max(1, new Set(drill.connectors.map((c) => c.replace("’", "'"))).size) : Math.min(1, used.length / 2);
  const weighted = errors.reduce((s, e) => s + (e.severity === 3 ? 1 : e.severity === 2 ? 0.6 : 0.3), 0);
  const raw = 4.4 + stepScore * 2.6 + connScore * 1.4 + (words >= 25 ? 0.6 : words >= 12 ? 0.3 : -0.8) - weighted * 0.5 + (drill.level >= 8 && stepScore === 1 ? 0.4 : 0);
  const nclc = Math.round(Math.min(9.5, Math.max(3, words < 4 ? 3 : raw)) * 10) / 10;
  const miss = missing.map((m) => STEP_LABEL[m]);
  const ladderMissing = drill.kind === "ladder" ? drill.connectors.filter((c) => !t.includes(norm(c))).filter((c, i, a) => a.findIndex((x) => norm(x) === norm(c)) === i) : [];
  return {
    drill_id: drill.id,
    nclc,
    steps_found: found,
    steps_missing: missing,
    connectors_used: used,
    errors: errors.map((e) => ({ excerpt: e.excerpt, correction: e.correction, type: e.type })),
    feedback_en: miss.length
      ? `Add ${miss.map((m) => m.en).join(" and ")} to complete the frame.`
      : ladderMissing.length
        ? `Try again with ${ladderMissing.map((c) => `“${c}”`).join(", ")}.`
        : errors.length
          ? "Strong structure. Clean up the highlighted slip and it’s exam-ready."
          : "Complete and clean — this is how a 7+ answer is built.",
    feedback_fr: miss.length
      ? `Ajoutez ${miss.map((m) => m.fr).join(" et ")} pour compléter le cadre.`
      : ladderMissing.length
        ? `Recommencez avec ${ladderMissing.map((c) => `« ${c} »`).join(", ")}.`
        : errors.length
          ? "Belle structure. Corrigez l’erreur signalée et c’est prêt pour l’examen."
          : "Complet et correct — c’est ainsi qu’on construit une réponse de niveau 7+.",
    improved_fr: applyFixes(text, errors),
  };
}
