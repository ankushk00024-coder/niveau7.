/**
 * PRD A5 Planner — deterministic part (the LLM only rewords the rationale later).
 * (1) per-skill gap + time-to-target forecast (§10.5)
 * (2) weekly minutes ∝ gap² × urgency, ≥ 15% for every non-weakest skill
 * (3) fill days from the Appendix C templates: hours_per_week, 2 rest days/week,
 *     a mock every 14 days (weekly in the final 2 weeks)
 * (4) re-plan after each scored attempt — only future days change (see mergePlans).
 */
import { weakestOf } from "@/lib/core/progress";
import type { Mission, MissionType, Plan, PlanDay, Skill, SkillForecast } from "@/lib/types";
import { weeksToTarget } from "@/lib/ml/forecast";

export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

/** Appendix C mission templates. `module` = where the activity ships. */
export const TEMPLATES: Record<MissionType, { minutes: [number, number]; skill: Skill | "any" | "mixed"; module: string }> = {
  examiner_session: { minutes: [12, 18], skill: "speaking", module: "M4" },
  xray: { minutes: [15, 25], skill: "writing", module: "M3" },
  armour_drill: { minutes: [8, 12], skill: "speaking", module: "M5" },
  genome_review: { minutes: [3, 6], skill: "any", module: "M5" },
  listening_set: { minutes: [10, 15], skill: "listening", module: "M6" },
  reading_set: { minutes: [10, 15], skill: "reading", module: "M6" },
  shadowing: { minutes: [6, 10], skill: "speaking", module: "M8" },
  story_episode: { minutes: [15, 20], skill: "mixed", module: "M8" },
  mock: { minutes: [60, 170], skill: "mixed", module: "M6" },
  // M7: added on draw day only (never by the weekly allocation)
  draw_challenge: { minutes: [15, 15], skill: "mixed", module: "M7" },
};

export interface PlannerInput {
  today: string;
  examDate: string | null;
  exam: "TEF_CANADA" | "TCF_CANADA" | string | null;
  hoursPerWeek: number;
  targets: Record<Skill, number>;
  levels: Partial<Record<Skill, { mean: number; sd: number }>>;
  genomeEntries: number;
  genomeDue: number;
  lastMockDate: string | null;
  /** 0 = Sunday … 6 = Saturday */
  restWeekdays: number[];
  /** the learner's very first day: always a practice day, even if it falls on a rest weekday */
  firstDay?: boolean;
  /** mission types that exist in the app today */
  available: MissionType[];
  horizonDays?: number;
  hoursSoFar?: Partial<Record<Skill, number>>;
  /** Listening practice rung for listening missions */
  listenAccent?: string;
  /** M8: a Canada Life episode is available (reward slot 1–2×/week) */
  storyAvailable?: boolean;
  /** M8: pronunciation work is useful (shadowing every other training day) */
  pronunciationFocus?: boolean;
}

const DAY = 864e5;
export function isoAdd(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + days * DAY);
  return t.toISOString().slice(0, 10);
}
export function weekday(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
export function daysBetween(a: string, b: string) {
  const p = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((p(b) - p(a)) / DAY);
}

function skillMissionType(skill: Skill, available: Set<MissionType>): MissionType | null {
  const t: MissionType = skill === "speaking" ? "examiner_session" : skill === "writing" ? "xray" : skill === "listening" ? "listening_set" : "reading_set";
  return available.has(t) ? t : null;
}

/** The skill clearly furthest from its target; null on a tie (e.g. a new account where the level check gave one level). */
export function weakestSkill(levels: PlannerInput["levels"], targets: Record<Skill, number>): Skill | null {
  return weakestOf(levels, targets);
}

/** Weekly share of practice per trainable skill. Weakest ≥ every other; every other ≥ 15%. */
export function allocate(input: PlannerInput): { allocation: Partial<Record<Skill, number>>; weakest: Skill | null } {
  const available = new Set(input.available);
  const trainable = SKILLS.filter((s) => skillMissionType(s, available));
  const weakest = weakestSkill(input.levels, input.targets);
  if (!trainable.length) return { allocation: {}, weakest };
  const weeksLeft = input.examDate ? Math.max(1, daysBetween(input.today, input.examDate) / 7) : 12;
  const w: Partial<Record<Skill, number>> = {};
  for (const s of trainable) {
    const lv = input.levels[s];
    const gap = lv ? Math.max(0.15, input.targets[s] - lv.mean) : 1; // unknown skill: assume one level short
    const wks = lv ? weeksToTarget(lv.mean, input.targets[s], input.hoursPerWeek, 1 / trainable.length) : null;
    const urgency = wks != null && wks > weeksLeft ? 1.5 : 1;
    w[s] = gap * gap * urgency;
  }
  const total = trainable.reduce((a, s) => a + w[s]!, 0);
  const share: Partial<Record<Skill, number>> = Object.fromEntries(trainable.map((s) => [s, w[s]! / total]));
  if (trainable.length > 1) {
    const floor = 0.15;
    const top = trainable.reduce((a, b) => (share[a]! >= share[b]! ? a : b));
    let borrowed = 0;
    for (const s of trainable) if (s !== top && share[s]! < floor) (borrowed += floor - share[s]!), (share[s] = floor);
    share[top] = share[top]! - borrowed;
    // the weakest skill always gets at least as much as any other
    const wk = weakest && share[weakest] != null ? weakest : top;
    const maxOther = Math.max(...trainable.filter((s) => s !== wk).map((s) => share[s]!));
    if (share[wk]! < maxOther) {
      const other = trainable.find((s) => s !== wk && share[s] === maxOther)!;
      [share[wk], share[other]] = [share[other], share[wk]];
    }
  }
  return { allocation: share, weakest };
}

function blueprintFor(type: MissionType, exam: string | null, n: number) {
  const tef = exam !== "TCF_CANADA";
  if (type === "xray") return tef ? ["TEF_EE_A", "TEF_EE_B"][n % 2] : ["TCF_EE_T1", "TCF_EE_T2", "TCF_EE_T3"][n % 3];
  if (type === "examiner_session") return tef ? ["TEF_EO_B", "TEF_EO_A"][n % 2] : ["TCF_EO_T3", "TCF_EO_T1", "TCF_EO_T2"][n % 3];
  return undefined;
}

/** Max missions of one type per day, for variety. */
const DAILY_CAP: Record<MissionType, number> = { examiner_session: 2, xray: 1, armour_drill: 1, genome_review: 1, listening_set: 2, reading_set: 2, mock: 1, shadowing: 1, story_episode: 1, draw_challenge: 1 };

export function buildPlan(input: PlannerInput, id = "plan"): Plan {
  const available = new Set(input.available);
  const { allocation, weakest } = allocate(input);
  // horizon includes exam day itself (shown, but nothing scheduled on it)
  const horizon = input.horizonDays ?? Math.min(56, input.examDate ? Math.max(1, daysBetween(input.today, input.examDate) + 1) : 28);
  const trainingDays = 7 - Math.min(2, input.restWeekdays.length);
  const dailyMinutes = Math.max(10, Math.round((input.hoursPerWeek * 60) / trainingDays));
  const daysToExam = input.examDate ? daysBetween(input.today, input.examDate) : null;

  // mock schedule: every 14 days since the last one (or from day 13); weekly in the final 2 weeks
  const mockDays = new Set<number>();
  if (available.has("mock")) {
    let next = input.lastMockDate ? Math.max(1, 14 - daysBetween(input.lastMockDate, input.today)) : 13;
    const lastAllowed = daysToExam != null ? daysToExam - 2 : horizon - 1; // never in the last 2 days before the exam
    while (next < horizon) {
      // mocks never take a rest day: shift to the next training day
      let day = next;
      while (input.restWeekdays.includes(weekday(isoAdd(input.today, day))) && day < next + 7) day++;
      if (day > lastAllowed) break;
      mockDays.add(day);
      const finalStart = daysToExam != null ? daysToExam - 14 : Infinity;
      const inFinal = day >= finalStart;
      next = inFinal ? day + 7 : Math.min(day + 14, Math.max(day + 1, finalStart)); // weekly once the final 2 weeks begin
    }
  }

  const counters: Partial<Record<MissionType, number>> = {};
  const used: Partial<Record<Skill, number>> = {};
  const days: PlanDay[] = [];
  let mid = 0;
  // story slots: the 2nd and 4th training day of each 7-day block (fixed day offsets could all land on rest days)
  let trainingInBlock = 0;
  for (let i = 0; i < horizon; i++) {
    if (i % 7 === 0) trainingInBlock = 0;
    const date = isoAdd(input.today, i);
    if (daysToExam != null && i > daysToExam) break;
    const rest = input.restWeekdays.includes(weekday(date)) && !(i === 0 && input.firstDay);
    const missions: Mission[] = [];
    const add = (type: MissionType, skill: Skill | null, minutes: number, payload: Mission["payload"] = {}) => {
      counters[type] = (counters[type] ?? 0) + 1;
      missions.push({ id: `${id}-${i}-${mid++}`, for_date: date, sort: missions.length, type, target_skill: skill, target_micro_skill: null, est_minutes: minutes, payload, status: "todo", completed_at: null, effort_minutes: null });
    };
    if (!rest && daysToExam !== i) {
      if (mockDays.has(i)) {
        add("mock", null, 90, { note: "full_or_output_mock" });
      } else {
        let left = dailyMinutes;
        // genome reviews: daily when cards are due (today), every other day otherwise
        if (available.has("genome_review") && (i === 0 ? input.genomeDue > 0 : input.genomeEntries > 0 && i % 2 === 0)) {
          add("genome_review", null, 4);
          left -= 4;
        }
        const skills = [...(Object.keys(allocation) as Skill[])];
        let guard = 0;
        while (left >= 8 && missions.length < 4 && skills.length && guard++ < 8) {
          // pick the skill furthest behind its share of minutes so far
          const totalUsed = Object.values(used).reduce((a, b) => a + (b ?? 0), 0) + 1;
          const s = skills.reduce((a, b) => (allocation[a]! - (used[a] ?? 0) / totalUsed >= allocation[b]! - (used[b] ?? 0) / totalUsed ? a : b));
          const countToday = (t: MissionType) => missions.filter((m) => m.type === t).length;
          let type: MissionType | null = skillMissionType(s, available)!;
          // argument drills: every third speaking/writing slot when available
          if ((s === "speaking" || s === "writing") && available.has("armour_drill") && ((counters.examiner_session ?? 0) + (counters.xray ?? 0)) % 3 === 2 && countToday("armour_drill") === 0) type = "armour_drill";
          // variety caps per day; fall back to the skill's other activity, else stop for today
          if (countToday(type) >= DAILY_CAP[type]) type = (s === "speaking" || s === "writing") && available.has("armour_drill") && countToday("armour_drill") === 0 ? "armour_drill" : null;
          if (!type) {
            skills.splice(skills.indexOf(s), 1);
            continue;
          }
          const [lo, hi] = TEMPLATES[type].minutes;
          const minutes = Math.min(hi, Math.max(lo, Math.min(left, Math.round((lo + hi) / 2))));
          if (minutes > left + 4) break;
          const payload: Mission["payload"] =
            type === "listening_set"
              ? { accent: input.listenAccent ?? "qc" }
              : type === "reading_set"
                ? { timed: daysToExam != null && daysToExam - i <= 21 } // timed mode in the final 3 weeks
                : { blueprint_id: blueprintFor(type, input.exam, counters[type] ?? 0) };
          add(type, s, minutes, payload);
          used[s] = (used[s] ?? 0) + minutes;
          left -= minutes;
        }
        // Pronunciation: a short pronunciation slot every other training day
        if (available.has("shadowing") && input.pronunciationFocus && i % 2 === 1 && missions.length < 5) add("shadowing", "speaking", 8, {});
      }
      // Canada Life: a reward slot twice a week, on top of the practice minutes
      trainingInBlock++;
      if (available.has("story_episode") && input.storyAvailable && (trainingInBlock === 2 || trainingInBlock === 4) && !mockDays.has(i)) add("story_episode", null, 15, {});
    }
    days.push({ date, rest, missions });
  }

  const forecast = {} as Record<Skill, SkillForecast>;
  const weeksLeft = daysToExam != null ? daysToExam / 7 : null;
  for (const s of SKILLS) {
    const lv = input.levels[s];
    const share = allocation[s] ?? 0;
    const wks = lv && share > 0 ? weeksToTarget(lv.mean, input.targets[s], input.hoursPerWeek, share, input.hoursSoFar?.[s] ?? 0) : lv && lv.mean >= input.targets[s] ? 0 : null;
    forecast[s] = { current: lv?.mean ?? null, target: input.targets[s], weeks_to_target: wks, on_track: wks == null || weeksLeft == null ? null : wks <= weeksLeft };
  }

  const wkName = weakest ? { en: weakest, fr: { listening: "l’écoute", reading: "la lecture", writing: "l’écrit", speaking: "l’oral" }[weakest] } : null;
  const pct = weakest && allocation[weakest] ? Math.round(allocation[weakest]! * 100) : null;
  const locked = SKILLS.filter((s) => !skillMissionType(s, available));
  return {
    id,
    generated_at: new Date().toISOString(),
    horizon_end: days.length ? days[days.length - 1].date : input.today,
    weakest,
    allocation,
    forecast,
    rationale_en: wkName && pct
      ? `${pct}% of your time goes to ${wkName.en}, your weakest link right now. ${input.hoursPerWeek} h a week with ${7 - trainingDays} rest days${locked.length ? `; ${locked.join(" and ")} join the plan when their practice opens` : ""}.`
      : `Your plan spreads ${input.hoursPerWeek} h a week across the skills you can train today. Take the level test so we can aim at your weakest link.`,
    rationale_fr: wkName && pct
      ? `${pct} % de votre temps va à ${wkName.fr}, votre maillon faible actuel. ${input.hoursPerWeek} h par semaine avec ${7 - trainingDays} jours de repos${locked.length ? ` ; d’autres activités s’ajouteront dès leur ouverture` : ""}.`
      : `Votre plan répartit ${input.hoursPerWeek} h par semaine entre les compétences disponibles. Passez le test de niveau pour viser votre maillon faible.`,
    days,
    version: 1,
  };
}

/** Re-plan: past days and today’s completed missions stay as they were (PRD: only future days change). */
export function mergePlans(old: Plan | null, fresh: Plan, today: string): Plan {
  if (!old) return fresh;
  const keep = old.days.filter((d) => d.date < today);
  const oldToday = old.days.find((d) => d.date === today);
  const days = fresh.days.map((d) => {
    if (d.date !== today || !oldToday) return d;
    const done = oldToday.missions.filter((m) => m.status !== "todo");
    const todo = d.missions.filter((m) => !done.some((x) => x.type === m.type && x.target_skill === m.target_skill)).slice(0, Math.max(0, 4 - done.length));
    return { ...d, missions: [...done, ...todo].map((m, i) => ({ ...m, sort: i })) };
  });
  return { ...fresh, days: [...keep, ...days], version: old.version + 1 };
}
