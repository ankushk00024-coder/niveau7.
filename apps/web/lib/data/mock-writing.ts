/**
 * Mock implementation of the M3 data surface (writing attempts, content, rubrics, gold set, evals).
 * Scoring goes through the PREVIEW scorer; status moves queued → processing → scored on a timer,
 * the same way Supabase Realtime will push it. TODO(supabase): replace with API + realtime.
 */
import type { Attempt, ContentItem, EvalReport, Examiner, Goal, GoldSample, LevelEstimate, Profile, Rubric, Skill, SpeakingResult, WritingResult } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { applyCalibration } from "./calib-runtime";
import { read, uuid, wait, write } from "./store";
import { DIAGNOSTIC_ITEM, SEED_ITEMS, SEED_RUBRICS as WRITING_RUBRICS, WRITING_BLUEPRINTS, withItemLimits } from "@/lib/writing/content";
import { SPEAKING_RUBRICS } from "@/lib/speaking/content";

const SEED_RUBRICS = [...WRITING_RUBRICS, ...SPEAKING_RUBRICS];
import { GOLD_SEED } from "@/lib/writing/gold-seed";
import { scoreWriting } from "@/lib/writing/scorer";
import { paceLimit, updateLevel } from "@/lib/ml/level";
import { pAtTarget } from "@/lib/core/readiness";
import { PLACEMENT_SD } from "@/lib/placement/check";
import { overallLevel } from "@/lib/core/level";
import { GOLD_TARGET, writingGates } from "@/lib/ml/metrics";
import { logEffort, recordScored, scoringAllowance } from "./mock-plan";
import { linkMockAttempt, setAttemptAdvancer } from "./mock-mcq";
import { STORY_WRITING_ITEMS } from "@/lib/story/season1";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  attempts: "n7.mock.attempts",
  levels: "n7.mock.levels",
  items: "n7.mock.items",
  rubrics: "n7.mock.rubrics",
  gold: "n7.mock.gold",
};

import { QUEUED_MS, SCORED_MS } from "@/lib/writing/timing";
export { QUEUED_MS, SCORED_MS };

type StoredAttempt = Attempt & { applied?: boolean; ai_pending_until?: string | null };

/** AI scoring runs in the background (Model Gateway); the attempt stays "processing" until it lands or times out. */
export const AI_WAIT_MS = 60_000;
export function markAiPending(id: string, pending: boolean) {
  const list = attempts();
  const i = list.findIndex((a) => a.id === id);
  if (i < 0) return;
  (list[i] as StoredAttempt).ai_pending_until = pending ? new Date(Date.now() + AI_WAIT_MS).toISOString() : null;
  write(K.attempts, list);
}
/** Same for speaking attempts (their result lives in `speaking_result`). */
export function patchSpeakingResult(id: string, fn: (r: SpeakingResult) => SpeakingResult) {
  const list = attempts();
  const i = list.findIndex((a) => a.id === id);
  const a = list[i] as StoredAttempt | undefined;
  if (!a || a.applied || !a.speaking_result) return false;
  list[i] = { ...a, speaking_result: fn(a.speaking_result), ai_pending_until: null } as StoredAttempt;
  write(K.attempts, list);
  return true;
}
/** Replace the stored result (before scoring completes) — used when the AI result arrives. */
export function patchAttemptResult(id: string, fn: (r: WritingResult) => WritingResult) {
  const list = attempts();
  const i = list.findIndex((a) => a.id === id);
  const a = list[i] as StoredAttempt | undefined;
  if (!a || a.applied || !a.result) return false;
  list[i] = { ...a, result: fn(a.result), ai_pending_until: null } as StoredAttempt;
  write(K.attempts, list);
  return true;
}

// ── content ──
function items(): ContentItem[] {
  const stored = read<ContentItem[]>(K.items);
  if (stored) {
    // prompts added in a later release reach devices that already have a copy
    const have = new Set(stored.map((i) => i.id));
    const fresh = SEED_ITEMS.filter((i) => !have.has(i.id));
    if (!fresh.length) return stored;
    const merged = [...stored, ...fresh];
    write(K.items, merged);
    return merged;
  }
  const seeded = [...SEED_ITEMS, ...seedDrafts()];
  write(K.items, seeded);
  return seeded;
}
function seedDrafts(): ContentItem[] {
  return [
    draft("TEF_EE_B", "health", 7, 0),
    draft("TCF_EE_T2", "work", 7, 1),
    draft("TCF_EE_T3", "transport", 8, 2),
  ];
}

const THEMES: Record<string, { lead: string[]; statement: string[]; situation: string[]; experience: string[]; doc1: string[]; doc2: string[] }> = {
  health: {
    lead: ["Trois-Rivières, mercredi. Une clinique sans rendez-vous a ouvert ses portes dans un centre commercial. Dès 8 h, une longue file d’attente s’était formée…", "Rimouski, samedi. Un groupe de marche pour aînés a lancé un défi de 100 kilomètres en un mois. À la surprise des organisateurs…", "Kingston, mardi. Un hôpital a remplacé la musique d’attente par des enregistrements d’enfants de l’école voisine. Les réactions ne se sont pas fait attendre…"],
    statement: ["« Les entreprises devraient offrir une heure de sport par semaine à leurs employés, sur le temps de travail. »", "« Les boissons sucrées devraient être taxées comme le tabac. »", "« Les consultations médicales en ligne devraient remplacer la plupart des visites en clinique. »"],
    situation: ["Vous avez commencé à faire du vélo pour aller au travail. Écrivez un message à un collègue pour lui raconter vos premières semaines", "Vous avez rendez-vous chez un nouveau médecin. Écrivez à une amie pour lui raconter comment s’est passée la visite", "Vous voulez commencer le yoga avec un collègue. Écrivez-lui pour lui proposer un cours"],
    experience: ["Vous avez participé à une course caritative de 10 km", "Vous avez suivi un cours de premiers soins", "Vous avez arrêté le café pendant un mois"],
    doc1: ["« Les applications de santé aident chacun à mieux prendre soin de soi. »", "« Le sport en équipe est le meilleur remède contre le stress. »", "« Dormir huit heures par nuit devrait être une priorité au travail. »"],
    doc2: ["« Ces applications créent de l’anxiété et collectent trop de données personnelles. »", "« Chacun doit trouver seul l’activité qui lui convient. »", "« Les horaires modernes rendent ce conseil impossible à suivre. »"],
  },
  work: {
    lead: ["Sudbury, vendredi. Une entreprise minière a annoncé l’ouverture d’un centre de formation gratuit pour les nouveaux arrivants. Les inscriptions ont dépassé toutes les attentes…", "Saint-Jean, mercredi. Une boulangerie a décidé de fermer le lundi pour offrir trois jours de repos à son équipe. Six semaines plus tard…", "Victoria, jeudi. Une agence municipale a autorisé les chiens au bureau. Le premier bilan est étonnant…"],
    statement: ["« Les entreprises devraient publier le salaire dans toutes leurs offres d’emploi. »", "« Les entreprises devraient interdire les courriels professionnels après 18 h. »", "« Chaque employé devrait pouvoir choisir ses propres horaires. »"],
    situation: ["Vous commencez un nouvel emploi lundi. Écrivez un message à un ami pour lui présenter votre poste et votre équipe", "Vous organisez le pot de départ d’une collègue. Écrivez un message à l’équipe pour l’inviter", "Vous devez changer votre jour de congé. Écrivez à votre collègue pour lui demander d’échanger"],
    experience: ["Vous avez passé votre premier entretien d’embauche au Canada", "Vous avez participé à une journée portes ouvertes dans une entreprise", "Vous avez fait un stage dans une organisation canadienne"],
    doc1: ["« Le travail à temps partiel offre un meilleur équilibre de vie. »", "« Le bureau à aire ouverte favorise la collaboration. »", "« Les réunions quotidiennes rendent les équipes plus efficaces. »"],
    doc2: ["« Le temps partiel limite la carrière et le revenu. »", "« Il réduit surtout la concentration et augmente le bruit. »", "« Elles font perdre un temps précieux à tout le monde. »"],
  },
  transport: {
    lead: ["Ottawa, lundi. Pour la première fois, la ville a rendu les autobus gratuits pendant une semaine complète. Le premier bilan réserve quelques surprises…", "Québec, samedi. Un téléphérique temporaire a été installé pour relier la Basse-Ville au plateau. Dès la première heure…", "Winnipeg, lundi. Une tempête de neige a paralysé les routes, mais un groupe de cyclistes a eu une idée…"],
    statement: ["« Les transports en commun devraient être gratuits pour tous les résidents. »", "« Les trottinettes électriques en libre-service devraient être interdites en ville. »", "« Les villes devraient construire plus de pistes cyclables que de routes. »"],
    situation: ["Vous avez acheté une voiture d’occasion. Écrivez un message à votre sœur pour lui en parler", "Votre voiture est au garage pour la semaine. Écrivez à un collègue pour lui demander de vous déposer au travail", "Vous avez découvert un nouveau trajet à vélo. Écrivez à un ami pour le lui recommander"],
    experience: ["Vous avez fait un long voyage en train à travers le Canada", "Vous avez essayé le covoiturage pour aller au travail pendant un mois", "Vous avez traversé votre ville uniquement en transport en commun"],
    doc1: ["« Le vélo électrique est la solution idéale pour se déplacer en ville. »", "« Les voitures autonomes rendront les routes plus sûres. »", "« Le télétravail est la meilleure solution aux embouteillages. »"],
    doc2: ["« Le vélo électrique est dangereux et inadapté à l’hiver canadien. »", "« Personne ne devrait confier sa vie à un ordinateur. »", "« Il faut plutôt améliorer les transports en commun. »"],
  },
  environment: {
    lead: ["Halifax, dimanche. Des centaines de résidents ont participé à une journée sans plastique organisée par le marché local. À la fin de la journée…", "Charlottetown, vendredi. Une épicerie a supprimé tous les emballages de son rayon fruits et légumes. Un mois après…", "Sherbrooke, dimanche. Des élèves ont transformé le toit de leur école en potager. La récolte a surpris tout le monde…"],
    statement: ["« Les emballages en plastique à usage unique devraient être totalement interdits. »", "« Les vols intérieurs de moins de 500 km devraient être remplacés par le train. »", "« Les jardins communautaires devraient être obligatoires dans chaque quartier. »"],
    situation: ["Vous avez commencé à composter à la maison. Écrivez un message à un voisin pour lui expliquer comment faire", "Vous organisez une vente de vêtements d’occasion dans votre immeuble. Écrivez un message aux voisins", "Vous avez réduit vos déchets de moitié. Écrivez à un ami pour lui expliquer comment"],
    experience: ["Vous avez participé à une journée de plantation d’arbres", "Vous avez passé une semaine sans acheter de plastique", "Vous avez participé au nettoyage d’une plage ou d’un parc"],
    doc1: ["« Chacun peut sauver la planète en changeant ses habitudes. »", "« Manger local est le geste le plus utile pour la planète. »", "« Les voitures électriques vont résoudre le problème de la pollution. »"],
    doc2: ["« Seules les grandes entreprises et les gouvernements peuvent vraiment changer les choses. »", "« Les produits locaux coûtent trop cher pour beaucoup de familles. »", "« Il faut surtout réduire le nombre de voitures. »"],
  },
  education: {
    lead: ["Edmonton, jeudi. Une école secondaire a remplacé les examens finaux par des projets en équipe. Les premiers résultats ont été présentés aux parents…", "Regina, mardi. Une bibliothèque a lancé des cours de conversation gratuits pour les nouveaux arrivants. La liste d’attente…", "Moncton, lundi. Un cégep a supprimé les notes en première année. Les enseignants racontent…"],
    statement: ["« Les cours de finances personnelles devraient être obligatoires à l’école secondaire. »", "« L’apprentissage d’une deuxième langue devrait commencer dès la maternelle. »", "« Les universités devraient être gratuites pour tous. »"],
    situation: ["Vous vous êtes inscrit à un cours du soir. Écrivez un message à une amie pour lui parler de votre premier cours", "Vous avez réussi un examen important. Écrivez un message à votre famille pour annoncer la nouvelle", "Vous cherchez un partenaire d’échange linguistique. Écrivez un message pour vous présenter"],
    experience: ["Vous avez suivi un atelier de français pour nouveaux arrivants", "Vous avez assisté à une conférence qui vous a marqué", "Vous avez appris une nouvelle compétence grâce à des tutoriels en ligne"],
    doc1: ["« Apprendre en ligne est aussi efficace qu’en classe. »", "« Les jeux vidéo peuvent être d’excellents outils d’apprentissage. »", "« Les examens sont le meilleur moyen d’évaluer les élèves. »"],
    doc2: ["« Rien ne remplace un vrai professeur et des camarades de classe. »", "« Ils détournent surtout les enfants de la lecture. »", "« Ils mesurent la mémoire, pas la compréhension. »"],
  },
  housing: {
    lead: ["Laval, mardi. Un groupe de voisins a transformé un terrain vacant en jardin communautaire. Six mois plus tard…", "Longueuil, jeudi. Des locataires d’un immeuble ont créé une bibliothèque d’outils partagée dans le hall. Trois mois plus tard…", "Calgary, samedi. Une famille a ouvert sa cour arrière pour un souper de quartier. Plus de cent voisins sont venus…"],
    statement: ["« Les villes devraient construire des logements abordables dans tous les quartiers, même les plus chers. »", "« Les animaux de compagnie devraient être acceptés dans tous les logements locatifs. »", "« Les grandes maisons individuelles devraient être remplacées par des petits immeubles. »"],
    situation: ["Vous cherchez un colocataire. Écrivez un message pour décrire l’appartement et ce que vous cherchez", "Votre voisin fait beaucoup de bruit le soir. Écrivez-lui un message poli", "Vous déménagez le mois prochain. Écrivez à des amis pour leur demander de l’aide"],
    experience: ["Vous avez visité plusieurs appartements avant de trouver le bon", "Vous avez vécu votre premier déménagement au Canada", "Vous avez habité en colocation pour la première fois"],
    doc1: ["« Être propriétaire reste le meilleur investissement. »", "« Vivre au centre-ville vaut le prix plus élevé. »", "« Les mini-maisons sont l’avenir du logement. »"],
    doc2: ["« Louer offre plus de liberté et moins de risques. »", "« La banlieue offre plus d’espace et de calme pour le même prix. »", "« Elles ne conviennent pas aux familles ni au climat canadien. »"],
  },
};

export const VARIANTS_PER_THEME = 3;
function draft(blueprintId: string, theme: string, level: number, variant: number): ContentItem {
  const all = THEMES[theme] ?? THEMES.work;
  const v = ((variant % VARIANTS_PER_THEME) + VARIANTS_PER_THEME) % VARIANTS_PER_THEME;
  const t = { lead: all.lead[v], statement: all.statement[v], situation: all.situation[v], experience: all.experience[v], doc1: all.doc1[v], doc2: all.doc2[v] };
  const content: ContentItem["content"] =
    blueprintId === "TEF_EE_A"
      ? { lead_fr: t.lead, prompt_fr: "Rédigez la suite de cet article (80 mots minimum).", required_elements: ["Ce qui s’est passé ensuite", "Une réaction ou un témoignage", "La conclusion de l’événement"] }
      : blueprintId === "TEF_EE_B"
        ? { prompt_fr: `${t.statement} Vous écrivez au courrier des lecteurs d’un journal pour donner votre opinion. Développez au moins trois arguments (200 mots minimum).`, required_elements: ["Une opinion claire", "Trois arguments au moins", "Des exemples concrets", "Une formule de lettre"] }
        : blueprintId === "TCF_EE_T1"
          ? { prompt_fr: `${t.situation} (60 à 120 mots).`, required_elements: ["La situation", "Deux détails au moins", "Une formule amicale"] }
          : blueprintId === "TCF_EE_T2"
            ? { prompt_fr: `${t.experience}. Écrivez un billet de blogue pour raconter cette expérience et donner vos impressions (120 à 150 mots).`, required_elements: ["Le récit", "Un moment marquant", "Vos impressions"] }
            : { prompt_fr: `Document 1 : ${t.doc1} Document 2 : ${t.doc2} Résumez les deux points de vue, puis donnez votre opinion en la justifiant (120 à 180 mots).`, required_elements: ["Résumé du document 1", "Résumé du document 2", "Votre opinion justifiée"] };
  return {
    id: `gen-${blueprintId}-${theme}-${variant}-${uuid().slice(0, 6)}`,
    blueprint_id: blueprintId,
    skill: "writing",
    level_target: level,
    theme,
    content,
    status: "in_review",
    source: "ai_generated",
    reviewed_by: null,
    reviewed_at: null,
    qa_notes: [],
    created_at: new Date().toISOString(),
  };
}

/** Test hook: every blueprint × theme's variant texts, for the distinctness test. */
export function __variantTexts() {
  const out: string[][] = [];
  for (const b of WRITING_BLUEPRINTS) for (const th of Object.keys(THEMES)) out.push(Array.from({ length: VARIANTS_PER_THEME }, (_, v) => itemText(draft(b.id, th, 7, v))));
  return out;
}

function bag(s: string) {
  const m = new Map<string, number>();
  for (const w of s.toLowerCase().match(/\p{L}+/gu) ?? []) if (w.length > 3) m.set(w, (m.get(w) ?? 0) + 1);
  return m;
}
export function cosine(a: string, b: string) {
  const A = bag(a);
  const B = bag(b);
  let dot = 0;
  let na = 0;
  let nb = 0;
  A.forEach((v, k) => {
    na += v * v;
    dot += v * (B.get(k) ?? 0);
  });
  B.forEach((v) => (nb += v * v));
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
const itemText = (i: ContentItem) => `${i.content.lead_fr ?? ""} ${i.content.prompt_fr}`;

// ── attempts / levels ──
function session() {
  return read<Session>(K.session);
}
function attempts(): StoredAttempt[] {
  return read<StoredAttempt[]>(K.attempts) ?? [];
}
function levels(): Partial<Record<Skill, LevelEstimate>> {
  return read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
}

/** Advance the simulated pipeline for one attempt; applies side effects exactly once. */
function advance(a: StoredAttempt): StoredAttempt {
  const age = Date.now() - new Date(a.created_at).getTime();
  if (a.status === "scored" || a.status === "uncertain" || a.status === "failed") return a;
  if (age < QUEUED_MS) return { ...a, status: "queued" };
  if (age < SCORED_MS) return { ...a, status: "processing" };
  if (a.ai_pending_until && Date.now() < new Date(a.ai_pending_until).getTime()) return { ...a, status: "processing" };
  const r = a.result ?? a.speaking_result;
  if (!r) return { ...a, status: "failed", error_message: "scoring_unavailable" };
  const done: StoredAttempt = { ...a, status: r.uncertain ? "uncertain" : "scored", scored_at: new Date(Math.max(new Date(a.created_at).getTime() + SCORED_MS, Math.min(Date.now(), a.ai_pending_until ? new Date(a.ai_pending_until).getTime() : 0))).toISOString(), ai_pending_until: null };
  if (!a.applied) {
    applySideEffects(done);
    done.applied = true;
  }
  return done;
}

// practice exams read scores straight from storage: let them move the pipeline forward too
setAttemptAdvancer(() => {
  const list = attempts();
  let changed = false;
  const next = list.map((a) => {
    if (a.status === "scored" || a.status === "uncertain" || a.status === "failed") return a;
    const n = advance(a);
    if (n.status !== a.status || n.applied !== a.applied) changed = true;
    return n;
  });
  if (changed) write(K.attempts, next);
});

function applySideEffects(a: StoredAttempt) {
  const result = a.result ?? a.speaking_result;
  if (!result) return;
  // level_estimates (§10.2), measurement SD from the 80% CI
  const goal = read<Goal>(K.goal);
  const skill = a.skill;
  const target = goal?.target_nclc?.[skill] ?? 7;
  const lv = levels();
  const prev = lv[skill];
  // mocks are full-length and timed → a lower measurement SD (PRD M6)
  const tau = Math.max(0.3, (result.ci_high - result.ci_low) / 2 / 1.28) * (a.context === "mock" ? 0.75 : 1);
  const now = new Date();
  // Level test: the diagnostic prior σ₀ = 1.0 is combined with this first measurement (keeps SD ≤ 0.8)
  const start = !prev && a.context === "diagnostic" ? { mean: result.overall, sd: 1, updatedAt: now.toISOString() } : null;
  const raw = updateLevel(prev ? { mean: prev.nclc_mean, sd: prev.nclc_sd, updatedAt: prev.updated_at } : start, result.overall, tau, now, target);
  // never faster than the practice time can explain (a written task ≈ 15 min, a spoken one ≈ 8 min)
  const kind = a.context === "diagnostic" ? "diagnostic" : a.context === "mock" ? "mock" : "practice";
  const mean = prev ? paceLimit(prev.nclc_mean, raw.mean, a.speaking_result ? 8 : 15, kind) : raw.mean;
  const next = { mean, sd: raw.sd, p_at_target: pAtTarget(mean, raw.sd, target) };
  lv[skill] = {
    skill,
    nclc_mean: Math.round(next.mean * 100) / 100,
    nclc_sd: Math.round(next.sd * 100) / 100,
    p_at_target: next.p_at_target,
    source: a.context === "diagnostic" ? "diagnostic" : a.context === "mock" ? "mock" : "rolling",
    updated_at: new Date().toISOString(),
  };
  write(K.levels, lv);
  // M5: Repeat mistakes (FSRS), BKT, level history, plan refresh
  recordScored(a, result);
}

/** Shared with the speaking mock: store a new attempt (scored later by `advance`). */
export function insertAttempt(a: Attempt) {
  write(K.attempts, [a, ...attempts()]);
}
export function insertGold(g: GoldSample) {
  write(K.gold, [g, ...gold()]);
}

/** Stored rubrics plus any seeded rubric added since (e.g. speaking rubrics in M4). */
function rubricList(): Rubric[] {
  const stored = read<Rubric[]>(K.rubrics) ?? [];
  return [...stored, ...SEED_RUBRICS.filter((r) => !stored.some((x) => x.id === r.id))];
}

// ── gold ──
const EXAMINERS = (): Examiner[] => {
  const p = read<Profile>(K.profile);
  return [
    { id: "ex-me", name: p?.display_name ? `${p.display_name} (you)` : "You" },
    { id: "ex-b", name: "Examiner B" },
    { id: "ex-c", name: "Examiner C" },
  ];
};
function gold(): GoldSample[] {
  const stored = read<GoldSample[]>(K.gold);
  if (stored) return stored;
  const seeded: GoldSample[] = GOLD_SEED.map((g, i) => {
    const bp = WRITING_BLUEPRINTS.find((b) => b.id === g.blueprint_id)!;
    const ai = scoreWriting({ text: g.text, blueprint: bp, requiredElements: [], l1: null }).overall;
    const marks = g.marks.map((m) => ({
      id: uuid(),
      sample_id: g.id,
      examiner_id: m.examiner,
      criteria: { task: m.overall, coherence: m.overall, lexicon: m.overall, grammar: m.overall },
      overall_nclc: m.overall,
      notes: "",
      seconds_spent: 150 + i * 7,
      created_at: "2026-11-10T15:00:00Z",
    }));
    // double-marking: exactly two examiners per sample
    const assigned = marks.length >= 2 ? marks.map((m) => m.examiner_id) : ["ex-me", marks[0]?.examiner_id ?? (i % 2 ? "ex-c" : "ex-b")];
    return {
      id: g.id,
      skill: "writing",
      blueprint_id: g.blueprint_id,
      l1: g.l1,
      text: g.text,
      prompt_fr: g.prompt_fr,
      status: marks.length === 0 ? "open" : marks.length === 1 ? "marked_once" : "marked_twice",
      assigned_to: assigned,
      ai_overall: ai,
      marks,
      adjudicated_nclc: null,
      created_at: "2026-11-08T12:00:00Z",
    };
  });
  write(K.gold, seeded);
  return seeded;
}
function saveGold(list: GoldSample[]) {
  write(K.gold, list);
}
import { needsAdjudication } from "@/lib/ml/gold";
export { needsAdjudication };

export const writingMock: Pick<
  DataSource,
  | "listBlueprints"
  | "listItems"
  | "getItem"
  | "getDiagnosticItem"
  | "submitWriting"
  | "getAttempt"
  | "listAttempts"
  | "getLevelEstimates"
  | "applyPlacement"
  | "getLearnerLevel"
  | "updateItem"
  | "generateItems"
  | "listRubrics"
  | "saveRubric"
  | "listExaminers"
  | "currentExaminerId"
  | "listGoldSamples"
  | "getGoldSample"
  | "submitGoldMark"
  | "createGoldSample"
  | "assignGold"
  | "adjudicate"
  | "runEvals"
> = {
  async listBlueprints() {
    await wait(80);
    return WRITING_BLUEPRINTS;
  },
  async listItems({ blueprintId, status = "live" }) {
    await wait(120);
    return items().filter((i) => (!blueprintId || i.blueprint_id === blueprintId) && (status === "all" || i.status === status));
  },
  async getItem(id) {
    await wait(60);
    if (id === DIAGNOSTIC_ITEM.id) return DIAGNOSTIC_ITEM;
    return items().find((i) => i.id === id) ?? STORY_WRITING_ITEMS.find((i) => i.id === id) ?? null;
  },
  async getDiagnosticItem() {
    await wait(60);
    return DIAGNOSTIC_ITEM;
  },
  async submitWriting({ itemId, blueprintId, text, durationMs, context: ctx, missionId, mockId, ghostOf }) {
    const context = mockId ? "mock" : ctx;
    await wait(350);
    const s = session();
    if (!s) throw new Error("UNAUTHENTICATED");
    if (!scoringAllowance(context).allowed) throw new Error("ENTITLEMENT_REQUIRED");
    const bp = WRITING_BLUEPRINTS.find((b) => b.id === blueprintId);
    if (!bp) throw new Error("VALIDATION");
    const item = itemId === DIAGNOSTIC_ITEM.id ? DIAGNOSTIC_ITEM : (items().find((i) => i.id === itemId) ?? STORY_WRITING_ITEMS.find((i) => i.id === itemId));
    const profile = read<Profile>(K.profile);
    const id = uuid();
    const result = applyCalibration("writing", scoreWriting({ text, blueprint: withItemLimits(bp, item), requiredElements: item?.content.required_elements ?? [], l1: profile?.l1 ?? null }), profile?.l1 ?? null, id);
    const a: StoredAttempt = {
      id,
      user_id: s.userId,
      item_id: itemId,
      blueprint_id: blueprintId,
      context,
      skill: "writing",
      response_text: text,
      duration_ms: durationMs,
      word_count: result.signals.word_count,
      status: "queued",
      error_message: null,
      created_at: new Date().toISOString(),
      scored_at: null,
      result,
      mission_id: missionId ?? null,
      mock_id: mockId ?? null,
      ghost_of: ghostOf ?? null,
    };
    write(K.attempts, [a, ...attempts()]);
    if (mockId) linkMockAttempt(mockId, "writing", a.id);
    // effort minutes = active writing time (capped); a mission is done once its task is submitted
    logEffort("writing", Math.min(30, durationMs / 60000), missionId);
    return { ...a, result: null };
  },
  async getAttempt(id) {
    await wait(90);
    const list = attempts();
    const i = list.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const s = session();
    if (!s || list[i].user_id !== s.userId) return null; // RLS: own rows only
    const next = advance(list[i]);
    if (next.status !== list[i].status) {
      list[i] = next;
      write(K.attempts, list);
    }
    const { applied: _applied, ...pub } = next;
    // results are only visible once scored (scores/feedback are written by the worker)
    return pub.status === "scored" || pub.status === "uncertain" ? pub : { ...pub, result: null, speaking_result: null };
  },
  async listAttempts(filter) {
    await wait(120);
    const s = session();
    if (!s) return [];
    return attempts()
      .filter((a) => a.user_id === s.userId)
      .map((a) => advance(a))
      .filter((a) => !filter?.skill || a.skill === filter.skill)
      .map(({ applied: _a, ...pub }) => (pub.status === "scored" || pub.status === "uncertain" ? pub : { ...pub, result: null, speaking_result: null }));
  },
  async getLearnerLevel() {
    return overallLevel(Object.values(levels()) as LevelEstimate[], read<Goal>(K.goal)?.french_estimate ?? null);
  },
  async applyPlacement(nclc) {
    // quick level check → a rough starting estimate for skills nothing has measured yet (wide SD)
    const goal = read<Goal>(K.goal);
    const lv = levels();
    const now = new Date().toISOString();
    for (const skill of ["listening", "reading", "writing", "speaking"] as Skill[]) {
      if (lv[skill]) continue;
      const target = goal?.target_nclc?.[skill] ?? 7;
      lv[skill] = { skill, nclc_mean: nclc, nclc_sd: PLACEMENT_SD, p_at_target: Math.round(pAtTarget(nclc, PLACEMENT_SD, target) * 1000) / 1000, source: "placement", updated_at: now };
    }
    write(K.levels, lv);
  },
  async getLevelEstimates() {
    await wait(80);
    // advance any finished attempts so estimates are fresh
    const list = attempts().map(advance);
    write(K.attempts, list);
    return Object.values(levels()) as LevelEstimate[];
  },
  async updateItem(id, patch) {
    await wait(250);
    const list = items();
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) throw new Error("NOT_FOUND");
    const p = read<Profile>(K.profile);
    list[i] = { ...list[i], ...patch, ...(patch.status ? { reviewed_by: p?.display_name ?? "staff", reviewed_at: new Date().toISOString() } : {}) };
    write(K.items, list);
    return list[i];
  },
  async generateItems({ blueprintId, theme, level, count }) {
    await wait(1800);
    const list = items();
    const created: ContentItem[] = [];
    for (let n = 0; n < count; n++) {
      // try each variant; keep the least similar so the bank grows instead of duplicating
      const pool = [...list, ...created].filter((x) => x.blueprint_id === blueprintId);
      const candidates = Array.from({ length: VARIANTS_PER_THEME }, (_, v) => draft(blueprintId, theme, level, v));
      const scored = candidates.map((c) => ({ c, sim: pool.length ? Math.max(...pool.map((x) => cosine(itemText(x), itemText(c)))) : 0 }));
      const d = scored.sort((a, b) => a.sim - b.sim)[0].c;
      // self-critique against the blueprint spec
      const bp = WRITING_BLUEPRINTS.find((b) => b.id === blueprintId)!;
      const notes = [
        /\d+ (à \d+ )?mots/.test(d.content.prompt_fr) ? "✓ Word count stated" : "✗ Word count missing",
        d.content.required_elements.length >= 3 ? "✓ Required elements listed" : "✗ Fewer than 3 required elements",
        `✓ Format matches ${bp.name}`,
      ];
      // similarity check vs existing items (cosine > 0.9 rejected)
      const sims = [...list, ...created].filter((x) => x.blueprint_id === blueprintId).map((x) => cosine(itemText(x), itemText(d)));
      const maxSim = sims.length ? Math.max(...sims) : 0;
      if (maxSim > 0.9) {
        notes.push(`✗ Too similar to an existing item (${maxSim.toFixed(2)}) — rejected`);
        d.status = "retired";
      } else notes.push(`✓ Similarity ${maxSim.toFixed(2)} (limit 0.90)`);
      d.qa_notes = notes;
      created.push(d);
    }
    write(K.items, [...created, ...list]);
    return created;
  },
  async listRubrics() {
    await wait(100);
    return rubricList();
  },
  async saveRubric(r) {
    await wait(400);
    const sum = r.criteria.reduce((s, c) => s + c.weight, 0);
    if (Math.abs(sum - 1) > 0.001) throw new Error("weights_must_sum_to_1");
    const list = rubricList();
    const next = { ...r, version: r.version + 1, updated_at: new Date().toISOString() };
    write(K.rubrics, list.map((x) => (x.id === r.id ? next : x)));
    return next;
  },
  async listExaminers() {
    await wait(60);
    return EXAMINERS();
  },
  currentExaminerId() {
    return "ex-me";
  },
  async listGoldSamples(filter) {
    await wait(140);
    const list = gold();
    return filter?.assignedTo ? list.filter((g) => g.assigned_to.includes(filter.assignedTo!)) : list;
  },
  async getGoldSample(id) {
    await wait(80);
    return gold().find((g) => g.id === id) ?? null;
  },
  async submitGoldMark(sampleId, mark) {
    await wait(350);
    const list = gold();
    const i = list.findIndex((g) => g.id === sampleId);
    if (i < 0) throw new Error("NOT_FOUND");
    const me = "ex-me";
    const s = list[i];
    const marks = [...s.marks.filter((m) => m.examiner_id !== me), { ...mark, id: uuid(), sample_id: sampleId, examiner_id: me, created_at: new Date().toISOString() }];
    const next: GoldSample = { ...s, marks, status: s.adjudicated_nclc != null ? "adjudicated" : marks.length >= 2 ? "marked_twice" : "marked_once" };
    list[i] = next;
    saveGold(list);
    return next;
  },
  async createGoldSample({ text, blueprintId, l1, promptFr }) {
    await wait(400);
    const bp = WRITING_BLUEPRINTS.find((b) => b.id === blueprintId)!;
    const s: GoldSample = {
      id: `gs-${uuid().slice(0, 8)}`,
      skill: "writing",
      blueprint_id: blueprintId,
      l1,
      text,
      prompt_fr: promptFr,
      status: "open",
      assigned_to: [],
      ai_overall: scoreWriting({ text, blueprint: bp, requiredElements: [], l1: null }).overall,
      marks: [],
      adjudicated_nclc: null,
      created_at: new Date().toISOString(),
    };
    saveGold([s, ...gold()]);
    return s;
  },
  async assignGold(sampleId, examinerIds) {
    await wait(200);
    const list = gold();
    const i = list.findIndex((g) => g.id === sampleId);
    if (i < 0) throw new Error("NOT_FOUND");
    list[i] = { ...list[i], assigned_to: examinerIds };
    saveGold(list);
    return list[i];
  },
  async adjudicate(sampleId, nclc) {
    await wait(250);
    const list = gold();
    const i = list.findIndex((g) => g.id === sampleId);
    if (i < 0) throw new Error("NOT_FOUND");
    list[i] = { ...list[i], adjudicated_nclc: nclc, status: "adjudicated" };
    saveGold(list);
    return list[i];
  },
  async runEvals() {
    await wait(1200);
    const marked = gold().filter((g) => g.skill === "writing" && g.marks.length > 0 && g.ai_overall != null && !needsAdjudication(g));
    const truth = marked.map((g) => g.adjudicated_nclc ?? g.marks.reduce((s, m) => s + m.overall_nclc, 0) / g.marks.length);
    const pred = marked.map((g) => g.ai_overall!);
    const groups = marked.map((g) => g.l1);
    const r = writingGates(pred, truth, groups);
    const report: EvalReport = {
      suite: "writing",
      n: marked.length,
      qwk: r.qwk,
      within1: r.within1,
      mae: r.mae,
      bias_by_l1: r.bias.map((b) => ({ l1: b.group, n: b.n, bias: b.bias })),
      gates: [...r.gates, { name: "Re-score stability", value: 1, threshold: "≥ 95%", pass: marked.length ? true : null }],
      beta_label: marked.length < GOLD_TARGET,
      ran_at: new Date().toISOString(),
    };
    return report;
  },
};
