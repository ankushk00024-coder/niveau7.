/**
 * Content Studio for MCQ — PREVIEW generator. In production the Content Studio agent (A7, frontier
 * tier) writes passages/scripts and questions, self-critiques them and runs a similarity check; a
 * human reviewer approves. Here we fill vetted templates with slot values so every draft is
 * grammatical and has exactly one correct answer, then run the same QA checks a reviewer sees.
 */
import type { ListenAccent, McqItem, McqSkill, Stimulus } from "@/lib/types";

type Slots = Record<string, string>;
const pick = <T,>(arr: T[], r: () => number) => arr[Math.floor(r() * arr.length) % arr.length];

const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi"];
const TIMES = [["8 h", "11 h"], ["9 h", "13 h"], ["13 h", "16 h"], ["10 h", "15 h"]];
const PLACES = ["la piscine municipale", "le centre communautaire", "la bibliothèque du quartier", "l’aréna", "le centre de services"];
const SERVICES = ["l’eau", "le chauffage", "l’électricité", "Internet"];
const AMOUNTS = ["25", "40", "60", "75"];

const money = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(".", ","));

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const TEMPLATES = [
  {
    key: "service_cut",
    skill: "listening" as McqSkill,
    level: 4.5,
    title: "Coupure de service",
    theme: "housing",
    build: (s: Slots) => `Avis aux résidents : en raison de travaux, ${s.service} sera coupé${s.service === "l’eau" || s.service === "l’électricité" ? "e" : ""} ${s.day} prochain, de ${s.t1} à ${s.t2}. Nous nous excusons pour ce dérangement.`,
    q: (s: Slots) => ({ stem: `Quand ${s.service} sera-t-${s.service === "l’eau" || s.service === "l’électricité" ? "elle" : "il"} coupé${s.service === "l’eau" || s.service === "l’électricité" ? "e" : ""} ?`, correct: `Le ${s.day}, de ${s.t1} à ${s.t2}.`, evidence: `${s.day} prochain, de ${s.t1} à ${s.t2}` }),
    distract: (s: Slots, r: () => number) => [`Le ${pick(DAYS.filter((d) => d !== s.day), r)}, de ${s.t1} à ${s.t2}.`, `Le ${s.day}, toute la journée.`, `Le ${s.day}, à partir de ${s.t2}.`],
    slots: (r: () => number): Slots => {
      const [t1, t2] = pick(TIMES, r);
      return { service: pick(SERVICES, r), day: pick(DAYS, r), t1, t2 };
    },
  },
  {
    key: "registration",
    skill: "reading" as McqSkill,
    level: 5,
    title: "Inscriptions",
    theme: "community",
    build: (s: Slots) => `INSCRIPTIONS — ${s.place.toUpperCase()}\n\nLes inscriptions aux activités d’hiver commencent le ${s.day} à ${s.t1}. Le coût est de ${s.amount} $ par session pour les adultes. Les enfants de moins de 12 ans paient la moitié du prix. Places limitées : inscrivez-vous en ligne ou sur place.`,
    q: (s: Slots) => ({ stem: "Combien paie un enfant de 8 ans pour une session ?", correct: `${money(Number(s.amount) / 2)} $.`, evidence: "Les enfants de moins de 12 ans paient la moitié du prix" }),
    distract: (s: Slots) => [`${s.amount} $.`, "Rien, c’est gratuit.", `${money(Number(s.amount) * 2)} $.`],
    slots: (r: () => number): Slots => ({ place: pick(PLACES, r), day: pick(DAYS, r), t1: pick(TIMES, r)[0], amount: pick(AMOUNTS, r) }),
  },
];

export const GENERATOR_TEMPLATES = TEMPLATES.map((t) => ({ key: t.key, skill: t.skill, level: t.level, title: t.title }));

/** QA checks shown to the reviewer (the agent’s self-critique + rules). */
export function qaChecks(item: Pick<McqItem, "options" | "answer" | "evidence" | "stem">, stimulusText: string): string[] {
  const notes: string[] = [];
  const opts = item.options.map((o) => o.trim().toLowerCase());
  notes.push(new Set(opts).size === opts.length ? "✓ four distinct options" : "✗ duplicate options");
  notes.push(item.answer >= 0 && item.answer < item.options.length ? "✓ exactly one keyed answer" : "✗ answer key missing");
  notes.push(stimulusText.includes(item.evidence) ? "✓ evidence found in the text" : "✗ evidence not found in the text");
  notes.push(item.stem.trim().endsWith("?") || item.stem.trim().endsWith("…") ? "✓ stem is a question" : "• stem is not phrased as a question");
  const lens = item.options.map((o) => o.length);
  notes.push(Math.max(...lens) <= Math.min(...lens) * 3 ? "✓ options of similar length" : "• the keyed option stands out by length");
  return notes;
}

/** Word-trigram Jaccard similarity — drafts too close to an existing stimulus are rejected. */
export function similarity(a: string, b: string) {
  const grams = (s: string) => {
    const w = s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
    const g = new Set<string>();
    for (let i = 0; i + 2 < w.length; i++) g.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
    return g;
  };
  const A = grams(a);
  const B = grams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return inter / (A.size + B.size - inter);
}

export function generateMcqDrafts(args: { templateKey: string; count: number; accent: ListenAccent | null; seed: number; existing: Stimulus[]; uid: () => string }): { stimuli: Stimulus[]; items: McqItem[]; rejected: number } {
  const tpl = TEMPLATES.find((t) => t.key === args.templateKey) ?? TEMPLATES[0];
  const r = rng(args.seed);
  const stimuli: Stimulus[] = [];
  const items: McqItem[] = [];
  let rejected = 0;
  const now = new Date().toISOString();
  for (let n = 0; n < args.count * 3 && stimuli.length < args.count; n++) {
    const s = tpl.slots(r);
    const text = tpl.build(s);
    const all = [...args.existing, ...stimuli];
    if (all.some((x) => similarity(x.text, text) > 0.6)) {
      rejected++;
      continue;
    }
    const sid = `G-${args.uid().slice(0, 6)}`;
    const stim: Stimulus = {
      id: sid,
      skill: tpl.skill,
      kind: tpl.skill === "listening" ? "announcement" : "notice",
      title: tpl.title,
      theme: tpl.theme,
      accent: tpl.skill === "listening" ? (args.accent ?? "qc") : null,
      level: tpl.level,
      text,
      lines: tpl.skill === "listening" ? [{ speaker: "Annonce", gender: "f", text }] : undefined,
      glossary: [],
    };
    const q = tpl.q(s);
    const wrong = tpl.distract(s, r);
    const pos = Math.floor(r() * 4);
    const options = [...wrong];
    options.splice(pos, 0, q.correct);
    const item: McqItem = {
      id: `${sid}a`,
      stimulus_id: sid,
      skill: tpl.skill,
      level_target: tpl.level,
      qtype: tpl.key === "registration" ? "inference" : "numbers",
      micro_skills: tpl.skill === "listening" ? ["LIS_ANNOUNCEMENTS", "LIS_NUMBERS_DATES"] : ["REA_DOCUMENTS", "REA_INFERENCE"],
      stem: q.stem,
      options,
      answer: pos,
      evidence: q.evidence,
      status: "draft",
      source: "ai_generated",
      irt_b: null,
      irt_n: 0,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
    };
    item.qa_notes = [...qaChecks(item, text), "✓ similarity below 0.6 against the bank"];
    stimuli.push(stim);
    items.push(item);
  }
  return { stimuli, items, rejected };
}
