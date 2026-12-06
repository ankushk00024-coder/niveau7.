/**
 * Mock of the M6 surface: MCQ item bank + QA (Content Studio for MCQ), Rasch IRT calibration,
 * adaptive sets (Listening practice, Reading practice), the full Level test status, Practice exams,
 * Readiness, Beat your score candidates.
 * TODO(supabase): POST /mcq/sets · /mcq/answer · /mocks · /mocks/:id/finish · GET /readiness ·
 * /diagnostic/* · nightly `irt_refit` job.
 */
import type { Attempt, Goal, LevelEstimate, ListenAccent, McqItem, McqResponse, McqSet, McqSkill, Mock, MockSection, Plan, Profile, ReadinessInfo, Skill, Stimulus } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { read, uuid, wait, write } from "./store";
import { SEED_MCQ, SEED_STIMULI } from "@/lib/mcq/bank";
import { candidatesFor, groupByStimulus, diagnosticShouldExtend, DIAGNOSTIC_SIZE, MOCK_MCQ_SIZE, itemB, PRACTICE_SIZE, pickNext, scoreSet, timeLimitFor, estimate } from "@/lib/mcq/engine";
import { generateMcqDrafts } from "@/lib/mcq/generator";
import { bFromLevel, fitRasch, MIN_N_FOR_REFIT, mulberry32, normal, pCorrect, pearson, thetaFromNclc, type PilotResponse } from "@/lib/ml/irt";
import { paceLimit, updateLevel } from "@/lib/ml/level";
import { overallLevel } from "@/lib/core/level";
import { capForBeginner } from "@/lib/core/beginner";
import { deviceProfile } from "./course-store";
import { band, pAtTarget, readinessDetail, weeksToReadiness } from "@/lib/core/readiness";
import { logEffort, recordObservations, scoringAllowance, todayIso } from "./mock-plan";
import { isoAdd } from "@/lib/plan/planner";
import { EXAM_TASKS, FULL_MCQ, orderSection, sectionSeconds } from "@/lib/mock/full";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  levels: "n7.mock.levels",
  attempts: "n7.mock.attempts",
  plan: "n7.mock.plan",
  itemOver: "n7.mock.mcqItemOver",
  genItems: "n7.mock.mcqGenItems",
  genStim: "n7.mock.mcqGenStimuli",
  responses: "n7.mock.irtResponses",
  sets: "n7.mock.mcqSets",
  mocks: "n7.mock.mocks",
  diagStart: "n7.mock.diagStart",
  irtReport: "n7.mock.irtReport",
  /** AI-written questions of full mock tests (kept apart from the shared bank, pruned) */
  mockAi: "n7.mock.mockAiItems",
};

// ── bank ──
function stimuli(): Stimulus[] {
  return [...SEED_STIMULI, ...(read<Stimulus[]>(K.genStim) ?? [])];
}
function bank(): McqItem[] {
  const over = read<Record<string, Partial<McqItem>>>(K.itemOver) ?? {};
  return [...SEED_MCQ, ...(read<McqItem[]>(K.genItems) ?? [])].map((i) => ({ ...i, ...over[i.id] }));
}
function patchItem(id: string, patch: Partial<McqItem>) {
  const over = read<Record<string, Partial<McqItem>>>(K.itemOver) ?? {};
  over[id] = { ...over[id], ...patch };
  write(K.itemOver, over);
}
type MockAiStore = { stimuli: Stimulus[]; items: McqItem[] };
const mockAi = (): MockAiStore => read<MockAiStore>(K.mockAi) ?? { stimuli: [], items: [] };
const maps = () => {
  const ai = mockAi();
  return { items: new Map([...bank(), ...ai.items].map((i) => [i.id, i])), stim: new Map([...stimuli(), ...ai.stimuli].map((s) => [s.id, s])) };
};

/** Store AI-written questions for one section of a mock (the newest 400 are kept on the device). */
export function attachMockAi(mockId: string, skill: McqSkill, out: MockAiStore) {
  const m = mocks().find((x) => x.id === mockId);
  if (!m || !out.items.length) return;
  const cur = mockAi();
  const items = [...cur.items, ...out.items].slice(-400);
  const keep = new Set(items.map((i) => i.stimulus_id));
  write(K.mockAi, { stimuli: [...cur.stimuli, ...out.stimuli].filter((x) => keep.has(x.id)), items });
  const fresh = orderSection(out.items).map((i) => i.id);
  m.ai_items = { ...(m.ai_items ?? {}), [skill]: [...(m.ai_items?.[skill] ?? []), ...fresh.filter((id) => !m.ai_items?.[skill]?.includes(id))] };
  saveMock(m);
  // the section is already running: add the new questions to it (whole texts only, never past the exam length)
  const sec = m.sections.find((x) => x.skill === skill && x.status === "active" && x.ref_id);
  if (sec?.ref_id) growMockSet(sec.ref_id, fresh);
}

/** Adds questions to a running practice-exam set: whole texts, in order, up to the set's size. */
function growMockSet(setId: string, ids: string[]) {
  const all = sets();
  const set = all.find((x) => x.id === setId);
  if (!set || set.finished_at || !set.fixed_items) return;
  const { items } = maps();
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const st = items.get(id)?.stimulus_id;
    if (!st || set.fixed_items.includes(id)) continue;
    groups.set(st, [...(groups.get(st) ?? []), id]);
  }
  let added = false;
  for (const g of groups.values()) {
    if (set.fixed_items.length + g.length > set.size) continue;
    set.fixed_items.push(...g);
    added = true;
  }
  if (added) saveSet(set);
}

function me() {
  return read<Session>(K.session);
}
function goal() {
  return read<Goal>(K.goal);
}
function targets(): Record<Skill, number> {
  return goal()?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 };
}
function levels(): Partial<Record<Skill, LevelEstimate>> {
  return read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
}
function sets(): McqSet[] {
  return read<McqSet[]>(K.sets) ?? [];
}
function saveSet(s: McqSet) {
  const all = sets();
  const i = all.findIndex((x) => x.id === s.id);
  if (i >= 0) all[i] = s;
  else all.unshift(s);
  write(K.sets, all.slice(0, 300));
}
function mocks(): Mock[] {
  return read<Mock[]>(K.mocks) ?? [];
}
function saveMock(m: Mock) {
  const all = mocks();
  const i = all.findIndex((x) => x.id === m.id);
  if (i >= 0) all[i] = m;
  else all.unshift(m);
  write(K.mocks, all.slice(0, 50));
}

/** How often this learner has seen each item in earlier sets (exposure penalty). */
function seenCounts(excludeSet?: string) {
  const c: Record<string, number> = {};
  for (const s of sets()) if (s.id !== excludeSet) for (const id of s.item_ids) c[id] = (c[id] ?? 0) + 1;
  return c;
}

function priorThetaFor(skill: McqSkill) {
  const lv = levels()[skill];
  if (lv) return thetaFromNclc(lv.nclc_mean);
  const fe = goal()?.french_estimate;
  return thetaFromNclc(typeof fe === "number" ? fe : 6);
}

function nextItemFor(set: McqSet): string | null {
  const { items, stim } = maps();
  if (set.fixed_items) {
    const next = set.fixed_items.find((id) => !set.item_ids.includes(id));
    if (next || !set.mock_id || set.item_ids.length >= set.size) return next ?? null;
    // the learner caught up with the AI: one more text from the bank, near the paper's level (never a wait)
    const level = mocks().find((x) => x.id === set.mock_id)?.level ?? null;
    const more = pickFixedItems(set.skill, Math.min(6, set.size - set.fixed_items.length), set.fixed_items, level);
    if (!more.length) return null;
    set.fixed_items.push(...more);
    return more[0];
  }
  let pool = candidatesFor([...items.values()], stim, set.skill, set.accent);
  if (set.level_cap != null) {
    // beginner mode: A1 items only; if the chosen accent has none left, any accent
    const capped = capForBeginner(pool, (i) => i.level_target, set.level_cap).filter((i) => !set.item_ids.includes(i.id));
    pool = capped.length ? capped : capForBeginner(candidatesFor([...items.values()], stim, set.skill, "mix"), (i) => i.level_target, set.level_cap).filter((i) => !set.item_ids.includes(i.id));
  }
  const last = set.item_ids.length ? items.get(set.item_ids[set.item_ids.length - 1])?.stimulus_id ?? null : null;
  if (last && set.level_cap != null) {
    // beginners finish the text they're on (its next question may be a half-level harder than the cap)
    const sibling = [...items.values()].find((i) => i.stimulus_id === last && i.status === "live" && !set.item_ids.includes(i.id) && i.level_target <= set.level_cap! + 1);
    if (sibling && set.item_ids.length < set.size) return sibling.id;
  }
  return pickNext({ theta: set.theta, pool, answered: set.item_ids, seenBefore: seenCounts(set.id), lastStimulus: last, remaining: Math.max(1, set.size - set.item_ids.length) })?.id ?? null;
}

// ── level estimate update for MCQ evidence (§10.2; MCQ sets use the IRT θ → NCLC mapping) ──
function applyLevel(skill: Skill, nclc: number, sd: number, context: McqSet["context"], minutes = 5) {
  const lv = levels();
  const prev = lv[skill];
  const target = targets()[skill];
  const now = new Date();
  let next: { mean: number; sd: number; p_at_target: number };
  if (!prev) {
    // the EAP posterior already includes a prior — it is the starting belief
    const s0 = Math.max(0.35, sd);
    next = { mean: nclc, sd: s0, p_at_target: pAtTarget(nclc, s0, target) };
  } else {
    const tau = Math.max(0.3, sd) * (context === "mock" ? 0.75 : 1);
    next = updateLevel({ mean: prev.nclc_mean, sd: prev.nclc_sd, updatedAt: prev.updated_at }, nclc, tau, now, target);
    // never faster than the time practised can explain (the Level test is a real measurement and moves freely)
    const mean = paceLimit(prev.nclc_mean, next.mean, minutes, context === "diagnostic" ? "diagnostic" : context === "mock" ? "mock" : "practice");
    next = { mean, sd: next.sd, p_at_target: pAtTarget(mean, next.sd, target) };
  }
  lv[skill] = {
    skill,
    nclc_mean: Math.round(next.mean * 100) / 100,
    nclc_sd: Math.round(next.sd * 100) / 100,
    p_at_target: next.p_at_target,
    source: context === "diagnostic" ? "diagnostic" : context === "mock" ? "mock" : "rolling",
    updated_at: now.toISOString(),
  };
  write(K.levels, lv);
}

function finish(set: McqSet): McqSet {
  if (set.finished_at) return set;
  const { items, stim } = maps();
  // a timed-out fixed section counts unanswered questions as wrong
  const responses = [...set.responses];
  if (set.fixed_items) for (const id of set.fixed_items) if (!responses.some((r) => r.item_id === id)) responses.push({ item_id: id, selected: null, correct: false, ms: 0, plays: 0, at: new Date().toISOString() });
  const result = scoreSet({ skill: set.skill, responses, bank: items, stimuli: stim, priorTheta: set.prior_theta, timed: !!set.time_limit_sec });
  const done: McqSet = { ...set, responses, result, current_item_id: null, finished_at: new Date().toISOString(), theta: result.theta, se: result.se };
  saveSet(done);
  if (result.total > 0) {
    // time actually spent on the questions (capped per question so a tab left open doesn't count)
    const onTask = responses.reduce((a, r) => a + Math.min(r.ms ?? 0, 3 * 60_000), 0) / 60_000;
    // an easy paper can't show a level far above it: a learner who chose an A2 paper and aced it keeps their higher estimate
    const paper = set.mock_id ? (mocks().find((x) => x.id === set.mock_id)?.level ?? null) : null;
    const prevMean = levels()[set.skill]?.nclc_mean ?? null;
    const ceiling = paper != null && result.nclc >= paper + 1 && prevMean != null && prevMean > result.nclc;
    if (!ceiling) applyLevel(set.skill, result.nclc, result.nclc_sd, set.context, Math.max(1, onTask));
    // BKT evidence (+ accent / speed / noise micro-skills for Listening practice)
    const obs: { micro: string; correct: boolean }[] = [];
    for (const r of responses) {
      const it = items.get(r.item_id)!;
      for (const m of it.micro_skills) obs.push({ micro: m, correct: r.correct });
      if (set.speed > 1) obs.push({ micro: "LIS_SPEED", correct: r.correct });
      if (set.noise) obs.push({ micro: "LIS_NOISE", correct: r.correct });
      if (set.skill === "reading" && set.time_limit_sec) obs.push({ micro: "REA_TIME_MGMT", correct: r.correct });
    }
    const minutes = (Date.now() - new Date(set.started_at).getTime()) / 60000;
    logEffort(set.skill, Math.min(15, Math.max(1, minutes)), set.mock_id ? null : set.mission_id);
    recordObservations(set.skill, obs);
  }
  if (set.mock_id) markMockSection(set.mock_id, set.skill, result.nclc);
  return done;
}

// ── Practice exams ──
function pickFixedItems(skill: McqSkill, target = MOCK_MCQ_SIZE, exclude: string[] = [], level: number | null = null): string[] {
  // exam-like: whole texts (all their questions together), a spread of difficulties, least-seen texts first;
  // with a chosen level, only texts within about a level of it (widened if the bank is too thin there)
  const seen = seenCounts();
  let pool = bank().filter((i) => i.skill === skill && i.status === "live" && !exclude.includes(i.id));
  if (level != null) {
    for (const w of [1, 1.5, 2.5, 99]) {
      const near = pool.filter((i) => Math.abs(i.level_target - level) <= w);
      if (near.length >= Math.min(target, 12) || w === 99) {
        pool = near;
        break;
      }
    }
  }
  const by = new Map<string, McqItem[]>();
  for (const it of pool) by.set(it.stimulus_id, [...(by.get(it.stimulus_id) ?? []), it]);
  const texts = [...by.values()].map((xs) => ({ xs, seen: Math.max(...xs.map((i) => seen[i.id] ?? 0)), level: xs.reduce((a, i) => a + i.level_target, 0) / xs.length }));
  texts.sort((a, b) => a.seen - b.seen || a.level - b.level);
  const bins: (typeof texts)[] = [[], [], [], []];
  for (const t of texts) bins[Math.min(3, Math.max(0, Math.floor((t.level - 4) / 1.75)))].push(t);
  const out: McqItem[] = [];
  let k = 0;
  while (out.length < target && bins.some((b) => b.length)) {
    const b = bins[k++ % 4];
    if (!b.length) continue;
    const left = target - out.length;
    const at = b.findIndex((t) => t.xs.length <= left);
    if (at < 0) {
      if (bins.every((x) => x.every((t) => t.xs.length > left))) break;
      continue;
    }
    out.push(...b.splice(at, 1)[0].xs);
  }
  return groupByStimulus(out).map((i) => i.id);
}

function markMockSection(mockId: string, skill: Skill, nclc: number | null, refId?: string) {
  const m = mocks().find((x) => x.id === mockId);
  if (!m) return;
  // a paper can have several writing/speaking tasks: the current one if it matches, else the first unfinished one
  const open = (x: MockSection) => x.skill === skill && x.status !== "done" && x.status !== "submitted";
  const cur = m.sections[m.current];
  const s = (cur && open(cur) ? cur : null) ?? m.sections.find(open) ?? m.sections.find((x) => x.skill === skill && x.ref_id === refId);
  if (!s) return;
  if (refId) s.ref_id = refId;
  if (nclc != null) {
    s.status = "done";
    s.nclc = Math.round(nclc * 10) / 10;
  } else s.status = "submitted";
  const idx = m.sections.findIndex((x) => x.status !== "done" && x.status !== "submitted");
  m.current = idx < 0 ? m.sections.length : idx;
  saveMock(m);
}

/** Called by the writing/speaking mocks when a mock section’s attempt is submitted. */
export function linkMockAttempt(mockId: string, skill: "writing" | "speaking", attemptId: string) {
  markMockSection(mockId, skill, null, attemptId);
}

/**
 * The writing/speaking pipeline only moves an attempt from "queued" to "scored" when something reads it. The mock never
 * opens the attempt page, so without this its sections waited forever ("Scoring your writing and speaking…").
 * mock-writing registers the advancer (it imports this file, so the hook avoids an import cycle).
 */
let advanceAttempts: (() => void) | null = null;
export function setAttemptAdvancer(fn: () => void) {
  advanceAttempts = fn;
}

function refreshMock(m: Mock): Mock {
  if (m.sections.some((s) => s.status === "submitted")) advanceAttempts?.();
  const atts = read<Attempt[]>(K.attempts) ?? [];
  let changed = false;
  for (const s of m.sections) {
    if (s.status === "submitted" && (s.skill === "writing" || s.skill === "speaking") && s.ref_id) {
      const a = atts.find((x) => x.id === s.ref_id);
      const r = a?.status === "scored" || a?.status === "uncertain" ? (a.result ?? a.speaking_result) : null;
      if (r) {
        s.status = "done";
        s.nclc = Math.round(r.overall * 10) / 10;
        changed = true;
      } else if (!a || a.status === "failed") {
        // nothing to score (attempt lost or scoring failed): the paper still finishes, this task shows "—"
        s.status = "done";
        s.nclc = null;
        changed = true;
      }
    }
  }
  if (!m.finished_at && m.sections.every((s) => s.status === "done")) {
    m.finished_at = new Date().toISOString();
    m.result = debrief(m, atts);
    changed = true;
  }
  if (changed) saveMock(m);
  return m;
}

const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);
const SK_FR: Record<Skill, string> = { listening: "écoute", reading: "lecture", writing: "écrit", speaking: "oral" };

/** Peak-end debrief: best moment first, then one fix, then the next step. */
function debrief(m: Mock, atts: Attempt[]): Mock["result"] {
  const t = targets();
  const per: Partial<Record<Skill, number>> = {};
  // several tasks of one skill (e.g. TCF writing tasks 1–3) → their average
  const acc: Partial<Record<Skill, number[]>> = {};
  for (const s of m.sections) if (s.nclc != null) (acc[s.skill] ??= []).push(s.nclc);
  for (const [k, xs] of Object.entries(acc)) per[k as Skill] = Math.round((xs!.reduce((a, b) => a + b, 0) / xs!.length) * 10) / 10;
  const scored = m.sections.filter((s) => s.nclc != null);
  const rel = (scored.length ? scored : m.sections).map((s) => ({ s, d: (s.nclc ?? 0) - t[s.skill] }));
  const best = rel.reduce((a, b) => (b.d > a.d ? b : a)).s;
  const worst = rel.reduce((a, b) => (b.d < a.d ? b : a)).s;
  const lv = levels();
  const complete = (["listening", "reading", "writing", "speaking"] as Skill[]).every((k) => lv[k]);
  const r = complete ? readinessDetail(Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, { mean: v!.nclc_mean, sd: v!.nclc_sd }])), t).value : null;
  // best moment: for output sections use the strength the grader found
  let bestEn = `${best.skill[0].toUpperCase()}${best.skill.slice(1)} was your strongest section at ${best.nclc?.toFixed(1) ?? "—"}.`;
  let bestFr = `Votre meilleure section : ${SK_FR[best.skill]}, à ${best.nclc?.toFixed(1) ?? "—"}.`;
  const bestAtt = best.ref_id ? atts.find((a) => a.id === best.ref_id) : null;
  const bestRes = bestAtt?.result ?? bestAtt?.speaking_result;
  if (bestRes?.feedback?.strength) {
    bestEn += ` ${cap(bestRes.feedback.strength.en)}`;
    bestFr += ` ${cap(bestRes.feedback.strength.fr)}`;
  }
  let fixEn = `${worst.skill[0].toUpperCase()}${worst.skill.slice(1)} is the one to work on (${worst.nclc?.toFixed(1) ?? "—"} vs ${t[worst.skill]}).`;
  let fixFr = `À travailler : ${SK_FR[worst.skill]} (${worst.nclc?.toFixed(1) ?? "—"} pour ${t[worst.skill]}).`;
  const worstAtt = worst.ref_id ? atts.find((a) => a.id === worst.ref_id) : null;
  const wr = worstAtt?.result ?? worstAtt?.speaking_result;
  if (wr?.feedback?.top_fix) {
    fixEn += ` Top Fix: ${wr.feedback.top_fix.title_en}.`;
    fixFr += ` Correction clé : ${wr.feedback.top_fix.title_fr}.`;
  } else if (worst.ref_id) {
    const set = sets().find((x) => x.id === worst.ref_id);
    const tip = set?.result?.tips[0];
    if (tip) {
      fixEn += ` ${tip.en}`;
      fixFr += ` ${tip.fr}`;
    }
  }
  const href = worst.skill === "listening" ? "/app/listen" : worst.skill === "reading" ? "/app/read" : worst.skill === "writing" ? "/app/write" : "/app/speak";
  return {
    per_skill: per,
    readiness: r,
    band: r == null ? null : band(r),
    best: { skill: best.skill, en: bestEn, fr: bestFr },
    fix: { skill: worst.skill, en: fixEn, fr: fixFr },
    next: { en: `Your plan now leans on ${worst.skill}. Start with one focused set.`, fr: `Votre plan mise maintenant sur l’${SK_FR[worst.skill]}. Commencez par une série ciblée.`, href },
  };
}

// ── readiness ──
function readinessInfo(): ReadinessInfo {
  const lv = levels();
  const t = targets();
  // only skills measured by real practice count — the onboarding level check is a starting guess, not a readiness signal
  const L = Object.fromEntries(Object.entries(lv).filter(([, v]) => v && v.source !== "placement").map(([k, v]) => [k, { mean: v!.nclc_mean, sd: v!.nclc_sd }])) as Partial<Record<Skill, { mean: number; sd: number }>>;
  const d = readinessDetail(L, t);
  let weeks: number | null = null;
  if (d.complete) {
    const plan = read<Plan>(K.plan);
    weeks = weeksToReadiness(L as Record<Skill, { mean: number; sd: number }>, t, goal()?.hours_per_week ?? 5, plan?.allocation ?? {});
  }
  return { ...d, weeks_to_80: weeks, date_80: weeks != null ? isoAdd(todayIso(), weeks * 7) : null };
}

// ── IRT calibration (pilot simulation + JMLE refit) ──
function refit() {
  const responses = read<PilotResponse[]>(K.responses) ?? [];
  const items = bank();
  const anchor = Object.fromEntries(items.map((i) => [i.id, bFromLevel(i.level_target)]));
  const fit = fitRasch(responses, anchor);
  let fitted = 0;
  const points: { id: string; skill: McqSkill; level_b: number; fitted_b: number; n: number }[] = [];
  for (const it of items) {
    const n = fit.n[it.id] ?? 0;
    const b = fit.b[it.id];
    if (n >= MIN_N_FOR_REFIT && b != null) {
      patchItem(it.id, { irt_b: Math.round(b * 1000) / 1000, irt_n: n });
      fitted++;
      points.push({ id: it.id, skill: it.skill, level_b: anchor[it.id], fitted_b: b, n });
    } else patchItem(it.id, { irt_n: n });
  }
  const r = points.length > 2 ? pearson(points.map((p) => p.level_b), points.map((p) => p.fitted_b)) : null;
  const report = { at: new Date().toISOString(), fitted, total: items.length, responses: responses.length, r, points };
  write(K.irtReport, report);
  return report;
}
export type IrtReport = ReturnType<typeof refit>;
export type { DiagnosticStatus } from "./source-types";

export const mcqMock: Pick<
  DataSource,
  | "listStimuli"
  | "listMcqItems"
  | "startMcqSet"
  | "answerMcq"
  | "finishMcqSet"
  | "getMcqSet"
  | "listMcqSets"
  | "getListeningLadder"
  | "generateMcq"
  | "reviewMcqItem"
  | "markHumanAudio"
  | "simulatePilot"
  | "refitIrt"
  | "getIrtReport"
  | "createMock"
  | "getMock"
  | "listMocks"
  | "startMockSection"
  | "getReadiness"
  | "getDiagnosticStatus"
  | "startDiagnostic"
> = {
  async listStimuli(opts) {
    await wait(60);
    return opts?.withMock ? [...stimuli(), ...mockAi().stimuli] : stimuli();
  },
  async listMcqItems(filter) {
    await wait(80);
    return [...bank(), ...(filter?.withMock ? mockAi().items : [])].filter((i) => (!filter?.skill || i.skill === filter.skill) && (!filter?.status || filter.status === "all" || i.status === filter.status));
  },
  async startMcqSet(input) {
    await wait(250);
    const u = me();
    if (!u) throw new Error("UNAUTHENTICATED");
    // beginner mode (not started from zero course yet done): short sets of A1 questions in everyday practice
    const adaptive = !input.fixedItems && !input.mockId && (input.context === "practice" || input.context === "mission");
    const prof = adaptive ? deviceProfile(overallLevel(Object.values(levels()) as LevelEstimate[], goal()?.french_estimate ?? null), input.size ?? PRACTICE_SIZE) : null;
    const cap = prof?.maxLevel ?? null;
    const a1Pool = cap != null ? capForBeginner(candidatesFor(bank(), new Map(stimuli().map((x) => [x.id, x])), input.skill, "mix"), (i) => i.level_target, cap).length : Infinity;
    // a practice exam section can start with its first texts and grow to the exam length while the AI writes the rest
    const size = input.fixedItems ? Math.max(input.fixedItems.length, input.size ?? 0) : (prof?.beginner ? Math.min(prof.setSize, a1Pool) : (input.size ?? (input.context === "diagnostic" ? DIAGNOSTIC_SIZE : PRACTICE_SIZE)));
    // beginners start from the easiest questions (an unknown level would otherwise default to the middle)
    const prior = cap != null ? thetaFromNclc(Math.min(prof?.level ?? 1.5, cap)) : priorThetaFor(input.skill);
    const set: McqSet = {
      id: uuid(),
      user_id: u.userId,
      skill: input.skill,
      context: input.mockId ? "mock" : input.missionId ? "mission" : input.context,
      mode: input.mode,
      accent: input.skill === "listening" ? (input.accent ?? "qc") : null,
      speed: input.skill === "listening" ? (input.speed ?? 1) : 1,
      noise: input.skill === "listening" ? !!input.noise : false,
      size,
      time_limit_sec: input.timeLimitSec !== undefined ? input.timeLimitSec : timeLimitFor(input.skill, size, input.mode),
      fixed_items: input.fixedItems ?? null,
      item_ids: [],
      responses: [],
      current_item_id: null,
      theta: prior,
      se: 1,
      prior_theta: prior,
      started_at: new Date().toISOString(),
      finished_at: null,
      result: null,
      mission_id: input.missionId ?? null,
      mock_id: input.mockId ?? null,
      ghost_of: input.ghostOf ?? null,
      level_cap: cap,
    };
    set.current_item_id = nextItemFor(set);
    if (!set.current_item_id) throw new Error("NO_ITEMS");
    set.item_ids = [set.current_item_id];
    saveSet(set);
    return set;
  },
  async answerMcq(setId, { itemId, selected, ms, plays }) {
    await wait(160);
    const set = sets().find((s) => s.id === setId);
    if (!set) throw new Error("NOT_FOUND");
    if (set.finished_at) throw new Error("FINISHED");
    if (set.current_item_id !== itemId) throw new Error("STALE_ITEM");
    const { items } = maps();
    const it = items.get(itemId);
    if (!it) throw new Error("NOT_FOUND");
    const correct = selected === it.answer;
    const r: McqResponse = { item_id: itemId, selected, correct, ms: Math.max(0, Math.round(ms)), plays, at: new Date().toISOString() };
    set.responses.push(r);
    const est = estimate(set.responses, items, set.prior_theta);
    set.theta = est.theta;
    set.se = est.se;
    // pilot data for the nightly IRT refit (anonymous person key)
    const pr = read<PilotResponse[]>(K.responses) ?? [];
    pr.push({ person: `u:${set.user_id.slice(0, 8)}:${set.id.slice(0, 6)}`, item: itemId, correct });
    write(K.responses, pr.slice(-20000));
    patchItem(itemId, { irt_n: (it.irt_n ?? 0) + 1 });
    if (set.context === "diagnostic" && !set.fixed_items && diagnosticShouldExtend(set.se, set.responses.length, set.size)) set.size += 1;
    if (set.responses.length >= set.size) {
      const done = finish(set);
      return { set: done, correct, item: it };
    }
    const next = nextItemFor(set);
    if (!next) {
      const done = finish(set);
      return { set: done, correct, item: it };
    }
    set.current_item_id = next;
    set.item_ids.push(next);
    saveSet(set);
    return { set, correct, item: it };
  },
  async finishMcqSet(setId) {
    await wait(200);
    const set = sets().find((s) => s.id === setId);
    if (!set) throw new Error("NOT_FOUND");
    // the current item was never answered: drop it from the adaptive record
    const trimmed = set.fixed_items ? set : { ...set, item_ids: set.item_ids.filter((id) => set.responses.some((r) => r.item_id === id)) };
    return finish(trimmed);
  },
  async getMcqSet(id) {
    await wait(60);
    return sets().find((s) => s.id === id) ?? null;
  },
  async listMcqSets(filter) {
    await wait(60);
    const u = me();
    return sets().filter((s) => s.user_id === u?.userId && (!filter?.skill || s.skill === filter.skill));
  },
  async getListeningLadder() {
    await wait(60);
    // the ladder tracks Listening practice practice (diagnostic and mock sections mix accents)
    const mine = sets().filter((s) => s.skill === "listening" && s.user_id === me()?.userId && s.context !== "diagnostic" && s.context !== "mock");
    const rungs: (ListenAccent | "mix")[] = ["qc", "acadian", "west_africa", "mix"];
    let unlocked = true;
    return rungs.map((a) => {
      const rs = mine.filter((s) => s.accent === a).flatMap((s) => s.responses);
      const correct = rs.filter((r) => r.correct).length;
      const mastered = rs.length >= 5 && correct / rs.length >= 0.7;
      const row = { accent: a, answered: rs.length, correct, unlocked, mastered };
      unlocked = unlocked && mastered;
      return row;
    });
  },
  async generateMcq({ templateKey, count, accent }) {
    await wait(900);
    const out = generateMcqDrafts({ templateKey, count, accent, seed: Date.now() % 100000, existing: stimuli(), uid: uuid });
    write(K.genStim, [...(read<Stimulus[]>(K.genStim) ?? []), ...out.stimuli]);
    write(K.genItems, [...(read<McqItem[]>(K.genItems) ?? []), ...out.items]);
    return { items: out.items, rejected: out.rejected };
  },
  async reviewMcqItem(id, status) {
    await wait(200);
    const p = read<Profile>(K.profile);
    if (!bank().some((i) => i.id === id)) throw new Error("NOT_FOUND");
    patchItem(id, { status, reviewed_by: p?.display_name ?? "staff", reviewed_at: new Date().toISOString() });
    return bank().find((i) => i.id === id)!;
  },
  async markHumanAudio(stimulusId) {
    for (const i of bank().filter((x) => x.stimulus_id === stimulusId)) patchItem(i.id, { has_human_audio: true, source: "human_written" });
  },
  async simulatePilot(personsPerItem = 40) {
    await wait(600);
    // virtual learners answer every live item; "true" difficulty = level map + a fixed per-item offset
    const items = bank().filter((i) => i.status === "live");
    const rand = mulberry32(42);
    const trueB: Record<string, number> = {};
    for (const i of items) trueB[i.id] = bFromLevel(i.level_target) + normal(rand) * 0.35;
    const pr = read<PilotResponse[]>(K.responses) ?? [];
    const r2 = mulberry32(Date.now() % 9973);
    for (let p = 0; p < personsPerItem; p++) {
      const th = normal(r2) * 1.1;
      for (const i of items) pr.push({ person: `sim:${Date.now()}:${p}`, item: i.id, correct: r2() < pCorrect(th, trueB[i.id]) });
    }
    write(K.responses, pr.slice(-20000));
    return pr.length;
  },
  async refitIrt() {
    await wait(700);
    return refit();
  },
  async getIrtReport() {
    return read<IrtReport>(K.irtReport);
  },
  async createMock({ exam, kind, level, missionId }) {
    await wait(300);
    const u = me();
    if (!u) throw new Error("UNAUTHENTICATED");
    // the writing and speaking sections are scored attempts: a free learner needs 2 left this week
    const al = scoringAllowance("mock");
    if (al.limit != null && al.limit - al.used < 2) throw new Error("ENTITLEMENT_REQUIRED");
    const sec = (skill: Skill, limit: number, bp: string | null): MockSection => ({ skill, status: "todo", time_limit_sec: limit, started_at: null, ref_id: null, blueprint_id: bp, nclc: null });
    // the paper's real order: listening, reading, then every writing task, then every speaking task
    const tasks = EXAM_TASKS[exam].map((t) => sec(t.skill, t.seconds, t.blueprint));
    const sections: MockSection[] = kind === "full" ? [sec("listening", FULL_MCQ[exam].listening.minutes * 60, null), sec("reading", FULL_MCQ[exam].reading.minutes * 60, null), ...tasks] : tasks;
    const lv = typeof level === "number" && Number.isFinite(level) ? Math.max(1, Math.min(12, level)) : null;
    const m: Mock = { id: uuid(), user_id: u.userId, exam, kind, level: lv, persona_id: exam === "TEF_CANADA" ? "marc" : "nadia", sections, current: 0, started_at: new Date().toISOString(), finished_at: null, result: null, mission_id: missionId ?? null };
    saveMock(m);
    return m;
  },
  async getMock(id) {
    await wait(80);
    const m = mocks().find((x) => x.id === id);
    return m ? refreshMock(m) : null;
  },
  async listMocks() {
    await wait(60);
    return mocks()
      .filter((m) => m.user_id === me()?.userId)
      .map(refreshMock);
  },
  async startMockSection(mockId, idx, opts) {
    await wait(150);
    const m = mocks().find((x) => x.id === mockId);
    if (!m) throw new Error("NOT_FOUND");
    const s = m.sections[idx];
    if (!s) throw new Error("VALIDATION");
    if (s.status === "todo") {
      s.status = "active";
      s.started_at = new Date().toISOString();
      if (s.skill === "listening" || s.skill === "reading") {
        // full mock: the exam's length — AI-written questions first (Pro), topped up from the bank; time follows the count
        const target = m.kind === "full" ? FULL_MCQ[m.exam][s.skill].questions : MOCK_MCQ_SIZE;
        // AI questions up to the exam length, never cutting a text in half
        const aiAll = m.ai_items?.[s.skill] ?? [];
        let ai = aiAll.slice(0, target);
        if (aiAll.length > target) {
          const itemMap = maps().items;
          const cut = itemMap.get(aiAll[target])?.stimulus_id;
          if (cut) ai = ai.filter((id) => itemMap.get(id)?.stimulus_id !== cut);
        }
        // progressive (AI on its way): open with what is ready, or the first texts from the bank, and grow while they work
        const first = opts?.progressive && ai.length < target ? (ai.length ? [] : pickFixedItems(s.skill, 6, ai, m.level ?? null)) : null;
        const ids = first ? [...ai, ...first] : [...ai, ...(ai.length < target ? pickFixedItems(s.skill, target - ai.length, ai, m.level ?? null) : [])];
        const { items } = maps();
        const fixed = groupByStimulus(ids.map((id) => items.get(id)).filter((x): x is McqItem => !!x)).map((i) => i.id);
        const size = first ? target : fixed.length;
        s.time_limit_sec = m.kind === "full" ? sectionSeconds(m.exam, s.skill, size) : s.time_limit_sec;
        const set = await mcqMock.startMcqSet({ skill: s.skill, mode: "exam", accent: "mix", speed: 1, noise: false, context: "mock", fixedItems: fixed, size, timeLimitSec: s.time_limit_sec, mockId });
        s.ref_id = set.id;
      }
      m.current = idx;
      saveMock(m);
    }
    return m;
  },
  async getReadiness() {
    await wait(80);
    return readinessInfo();
  },
  async getDiagnosticStatus() {
    await wait(80);
    const u = me();
    const atts = (read<Attempt[]>(K.attempts) ?? []).filter((a) => a.user_id === u?.userId && a.context === "diagnostic");
    const lv = levels();
    const mcq = sets().filter((s) => s.user_id === u?.userId && s.context === "diagnostic" && s.finished_at);
    const status = (skill: Skill) => {
      const done = skill === "listening" || skill === "reading" ? mcq.some((s) => s.skill === skill) : atts.some((a) => a.skill === skill);
      const e = lv[skill];
      return { done, nclc: done && e ? e.nclc_mean : null, sd: done && e ? e.nclc_sd : null };
    };
    const skills = { reading: status("reading"), listening: status("listening"), writing: status("writing"), speaking: status("speaking") };
    const started = read<string>(K.diagStart);
    return { skills, started_at: started, complete: Object.values(skills).every((s) => s.done) };
  },
  async startDiagnostic() {
    if (!read<string>(K.diagStart)) write(K.diagStart, new Date().toISOString());
  },
};
