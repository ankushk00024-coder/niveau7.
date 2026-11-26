/**
 * PRD A1 Orchestrator — rules decide, the LLM only writes the one-line framing (templated here).
 * Order: an in-progress mission → today’s first open mission → due Repeat mistakes reviews → weakest-skill drill.
 */
import type { Mission, Skill } from "@/lib/types";
import type { Bi } from "@/lib/i18n";

export type NextActivity = { mission: Mission | null; href: string; label: Bi; framing: Bi; minutes: number };

const AVAILABLE = new Set(["examiner_session", "xray", "armour_drill", "genome_review", "listening_set", "reading_set", "mock", "draw_challenge", "shadowing", "story_episode"]);

export function hrefFor(m: Pick<Mission, "type" | "payload" | "id">) {
  const q = `mission=${encodeURIComponent(m.id)}`;
  switch (m.type) {
    case "examiner_session":
      return `/app/speak/${m.payload.blueprint_id ?? "TCF_EO_T3"}?${q}`;
    case "xray":
      return `/app/write/${m.payload.blueprint_id ?? "TEF_EE_B"}?${q}`;
    case "armour_drill":
      return `/app/armour?${q}`;
    case "genome_review":
      return `/app/genome?${q}`;
    case "listening_set":
      return `/app/listen?${q}${m.payload.accent ? `&accent=${encodeURIComponent(String(m.payload.accent))}` : ""}`;
    case "reading_set":
      return `/app/read?${q}${m.payload.timed ? "&timed=1" : ""}`;
    case "mock":
      return `/app/mock?${q}`;
    case "shadowing":
      return `/app/shadow?${q}`;
    case "story_episode":
      return `/app/story?${q}`;
    case "draw_challenge":
      return `/app/draw/${encodeURIComponent(String(m.payload.draw_id ?? ""))}?${q}`;
    default:
      return "/app/plan";
  }
}

export const MISSION_LABEL: Record<string, Bi> = {
  examiner_session: { en: "Examiner session", fr: "Séance avec l’examinateur" },
  xray: { en: "Writing feedback", fr: "Radiographie écrite" },
  armour_drill: { en: "Opinion practice", fr: "Défendre une opinion" },
  genome_review: { en: "Review your mistakes", fr: "Revoir vos erreurs" },
  listening_set: { en: "Listening set", fr: "Série d’écoute" },
  reading_set: { en: "Reading set", fr: "Série de lecture" },
  mock: { en: "Practice exam", fr: "Examen blanc" },
  draw_challenge: { en: "Draw-day challenge", fr: "Défi du jour de tirage" },
  shadowing: { en: "Shadowing", fr: "Répétition" },
  story_episode: { en: "Canada Life episode", fr: "Épisode Canada Life" },
};

const SKILL_FR: Record<Skill, string> = { listening: "l’écoute", reading: "la lecture", writing: "l’écrit", speaking: "l’oral" };

export function nextActivity(args: { today: Mission[]; activeMissionId: string | null; genomeDue: number; weakest: Skill | null; gapToTarget: number | null }): NextActivity {
  const open = args.today.filter((m) => m.status === "todo" && AVAILABLE.has(m.type));
  const active = open.find((m) => m.id === args.activeMissionId);
  const gap = args.gapToTarget;
  const near = gap != null && gap > 0 && gap <= 0.5;
  const frame = (m: Mission): Bi =>
    near && args.weakest
      ? { en: `${gap!.toFixed(1)} from 7 in ${args.weakest}. ${m.est_minutes} minutes now?`, fr: `À ${gap!.toFixed(1)} du 7 en ${SKILL_FR[args.weakest]}. ${m.est_minutes} minutes maintenant ?` }
      : m.target_skill && m.target_skill === args.weakest
        ? { en: `Straight at your weakest link — ${m.est_minutes} focused minutes.`, fr: `Droit sur votre maillon faible — ${m.est_minutes} minutes concentrées.` }
        : { en: `${m.est_minutes} minutes. One step closer to seven.`, fr: `${m.est_minutes} minutes. Un pas de plus vers le sept.` };
  const pick = active ?? open[0];
  if (pick) return { mission: pick, href: hrefFor(pick), label: MISSION_LABEL[pick.type], framing: active ? { en: "Pick up where you left off.", fr: "Reprenez là où vous en étiez." } : frame(pick), minutes: pick.est_minutes };
  if (args.genomeDue > 0) return { mission: null, href: "/app/genome", label: MISSION_LABEL.genome_review, framing: { en: `${args.genomeDue} error${args.genomeDue > 1 ? "s" : ""} ready for a 2-minute review.`, fr: `${args.genomeDue} erreur${args.genomeDue > 1 ? "s" : ""} à revoir en 2 minutes.` }, minutes: 3 };
  if (args.weakest === "writing") return { mission: null, href: "/app/write", label: MISSION_LABEL.xray, framing: { en: "Today’s plan is done. One extra text on your weakest skill?", fr: "Plan du jour terminé. Un texte de plus sur votre point faible ?" }, minutes: 20 };
  return { mission: null, href: "/app/armour", label: MISSION_LABEL.armour_drill, framing: { en: "Today’s plan is done. A quick argument drill?", fr: "Plan du jour terminé. Un petit exercice d’argumentation ?" }, minutes: 8 };
}
