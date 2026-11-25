/**
 * Mock of the M10 Examiner Duels + Theme Radar surface.
 * - Duels: weekly prompt per league; AI score (preview scorer on the transcript) + peer votes capped at 30%;
 *   4-week seasons with promotion/relegation; submissions screened by the Community Moderator rules.
 *   Preview opponents and their votes are SAMPLE learners (deterministic, labelled in the UI).
 * - Theme Radar: structured post-exam reports (themes and formats only), free text screened for verbatim
 *   questions, weekly decayed weights that bias Content Studio. Seeded SAMPLE reports are labelled.
 * TODO(supabase): duel_prompts, duel_submissions, duel_votes, theme_reports; weekly `theme_weights` job.
 */
import type { DuelPrompt, DuelSubmission, LevelEstimate, Profile, Skill, ThemeReport } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";
import { DUEL_PROMPTS, DUEL_SAMPLES } from "@/lib/duels/content";
import { duelPoints, leagueFor, nextPair, pairKey, seasonFor, standings } from "@/lib/duels/league";
import { moderate } from "@/lib/social/moderation";
import { screenNote, themeWeights, THEME_CATEGORIES, type ThemeCat } from "@/lib/themes/radar";
import { scoreWriting } from "@/lib/writing/scorer";
import { WRITING_BLUEPRINTS } from "@/lib/writing/content";
import { mulberry32 } from "@/lib/ml/irt";
import { logEffort } from "./mock-plan";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  levels: "n7.mock.levels",
  subs: "n7.mock.duelSubs",
  votes: "n7.mock.duelVotes",
  modHidden: "n7.mock.duelModeration",
  reports: "n7.mock.themeReports",
  themeBias: "n7.mock.themeBias",
};
const me = () => read<{ userId: string }>(K.session)?.userId ?? null;
const BP = () => WRITING_BLUEPRINTS.find((b) => b.id === "TCF_EE_T1")!;
/** Preview AI score: the transcript through the preview scorer (labelled in the UI). */
const aiNclc = (text: string) => scoreWriting({ text, blueprint: BP(), requiredElements: [], l1: null }).overall;

function myLeague() {
  const lv = read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
  return leagueFor(lv.speaking?.nclc_mean ?? null);
}
function promptFor(weekIndex: number): DuelPrompt {
  const p = DUEL_PROMPTS[((weekIndex % DUEL_PROMPTS.length) + DUEL_PROMPTS.length) % DUEL_PROMPTS.length];
  return { ...p, week_index: weekIndex };
}
function stored(): DuelSubmission[] {
  return read<DuelSubmission[]>(K.subs) ?? [];
}
const modOverrides = () => read<Record<string, boolean>>(K.modHidden) ?? {};

/** Sample opponents for this week's prompt in this league; their earlier votes are deterministic. */
function sampleSubs(weekIndex: number, league: string): DuelSubmission[] {
  const p = promptFor(weekIndex);
  const ov = modOverrides();
  return (DUEL_SAMPLES[p.id] ?? []).map((s, i) => {
    const r = mulberry32(weekIndex * 97 + i * 13 + league.length);
    const ai = aiNclc(s.text);
    const votes = 4 + Math.floor(r() * 5);
    const wins = Math.round(votes * Math.min(0.9, Math.max(0.1, (ai - 4.5) / 5 + (r() - 0.5) * 0.2)));
    const id = `ds-${weekIndex}-${league}-${i}`;
    return { id, prompt_id: p.id, week_index: weekIndex, league, author: `sample-${i}`, alias: s.alias, text: s.text, input: "voice" as const, ai_nclc: ai, votes, wins, points: duelPoints(ai, wins, votes), hidden: ov[id] ?? false, flags: [], reports: 0, sample: true, created_at: new Date(seasonFor().start).toISOString() };
  });
}
/** Apply the learner's own votes on top of the sample tallies. */
function withVotes(list: DuelSubmission[]): DuelSubmission[] {
  const votes = read<{ a: string; b: string; winner: string; voter: string }[]>(K.votes) ?? [];
  return list.map((s) => {
    const mine = votes.filter((v) => v.a === s.id || v.b === s.id);
    const v = s.votes + mine.length;
    const w = s.wins + mine.filter((x) => x.winner === s.id).length;
    return { ...s, votes: v, wins: w, points: duelPoints(s.ai_nclc, w, v) };
  });
}
/** The learner's submission gathers simulated sample votes over time (2 per hour, max 10). */
function aged(s: DuelSubmission, field: DuelSubmission[]): DuelSubmission {
  if (s.sample) return s;
  const hours = (Date.now() - new Date(s.created_at).getTime()) / 36e5;
  const votes = Math.min(10, Math.floor(hours * 2) + 1);
  const better = field.filter((f) => f.sample && f.ai_nclc < s.ai_nclc).length / Math.max(1, field.filter((f) => f.sample).length);
  const wins = Math.round(votes * Math.min(0.92, Math.max(0.08, better)));
  return { ...s, votes, wins, points: duelPoints(s.ai_nclc, wins, votes) };
}
function weekField(weekIndex: number, league: string) {
  const mine = stored().filter((s) => s.week_index === weekIndex && s.league === league);
  const base = [...sampleSubs(weekIndex, league), ...mine];
  return withVotes(base).map((s, _i, all) => aged(s, all));
}

function sampleReports(): ThemeReport[] {
  const r = mulberry32(42);
  const weightsTrue: Partial<Record<ThemeCat, number>> = { housing: 3, work: 3, environment: 2.5, health: 2, technology: 2, transport: 1.5, education: 1.5, community: 1.2, consumption: 1 };
  const pool = THEME_CATEGORIES.flatMap((t) => Array.from({ length: Math.round((weightsTrue[t] ?? 0.5) * 4) }, () => t));
  const tasks = ["TEF_EE_A", "TEF_EE_B", "TEF_EO_A", "TEF_EO_B", "TCF_EE_T1", "TCF_EE_T2", "TCF_EE_T3", "TCF_EO_T2", "TCF_EO_T3"];
  return Array.from({ length: 64 }, (_, i) => {
    const ageDays = Math.floor(r() * 56);
    const at = new Date(Date.now() - ageDays * 864e5 - r() * 864e5);
    return { id: `tr-sample-${i}`, user_id: "sample", exam: (r() < 0.6 ? "TEF_CANADA" : "TCF_CANADA") as ThemeReport["exam"], test_date: at.toISOString().slice(0, 10), task: tasks[Math.floor(r() * tasks.length)], theme: pool[Math.floor(r() * pool.length)], difficulty: 2 + Math.floor(r() * 3.5), note: null, status: "accepted" as const, reasons: [], sample: true, created_at: at.toISOString() };
  });
}
const allReports = () => [...(read<ThemeReport[]>(K.reports) ?? []), ...sampleReports()];

export const arenaMock: Pick<
  DataSource,
  "getDuelHome" | "submitDuel" | "getDuelPair" | "voteDuel" | "reportDuel" | "listDuelModeration" | "moderateDuel" | "submitThemeReport" | "listMyThemeReports" | "getThemeRadar" | "setThemeBias"
> = {
  async getDuelHome() {
    await wait(150);
    const uid = me();
    const s = seasonFor();
    const league = myLeague();
    const prompt = promptFor(s.week_index);
    const field = weekField(s.week_index, league.id);
    const mine = field.find((x) => x.author === uid) ?? null;
    // season table: sample players' earlier weeks + this week
    const weeks = Array.from({ length: s.week }, (_, k) => s.week_index - (s.week - 1) + k);
    const totals = new Map<string, { id: string; alias: string; points: number; sample: boolean; rounds: number }>();
    for (const w of weeks) {
      for (const sub of w === s.week_index ? field : weekField(w, league.id)) {
        if (sub.hidden) continue;
        const key = sub.sample ? sub.alias : sub.author;
        const t = totals.get(key) ?? { id: key, alias: sub.sample ? sub.alias : "You", points: 0, sample: sub.sample, rounds: 0 };
        totals.set(key, { ...t, points: t.points + sub.points, rounds: t.rounds + 1 });
      }
    }
    // rank by average points per round played, so joining mid-season isn't a penalty
    const table = standings([...totals.values()].map((t) => ({ id: t.id, points: Math.round(t.points / Math.max(1, t.rounds)) }))).map((st) => ({ ...totals.get(st.id)!, ...st, mine: st.id === uid }));
    const judged = new Set((read<{ a: string; b: string; voter: string }[]>(K.votes) ?? []).filter((v) => v.voter === uid).map((v) => pairKey(v.a, v.b)));
    return { season: s, league, prompt, mine, field: field.filter((x) => !x.hidden || x.author === uid), table, votes_cast: judged.size };
  },
  async submitDuel({ text, input, durationMs }) {
    await wait(700);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    const s = seasonFor();
    const league = myLeague();
    if (stored().some((x) => x.author === uid && x.week_index === s.week_index)) throw new Error("ALREADY_SUBMITTED");
    const clean = text.trim();
    if (clean.split(/\s+/).length < 25) throw new Error("TOO_SHORT");
    const m = moderate(clean);
    const ai = aiNclc(clean);
    const prof = read<Profile>(K.profile);
    const sub: DuelSubmission = { id: uuid(), prompt_id: promptFor(s.week_index).id, week_index: s.week_index, league: league.id, author: uid, alias: prof?.display_name?.split(" ")[0] ?? "You", text: clean, input, ai_nclc: ai, votes: 0, wins: 0, points: duelPoints(ai, 0, 0), hidden: m.reasons.length > 0, flags: m.reasons, reports: 0, sample: false, created_at: new Date().toISOString() };
    write(K.subs, [sub, ...stored()]);
    logEffort("speaking", Math.min(10, Math.max(2, durationMs / 60000 || 3)), null);
    return sub;
  },
  async getDuelPair() {
    await wait(100);
    const uid = me() ?? "";
    const s = seasonFor();
    const field = weekField(s.week_index, myLeague().id);
    const judged = new Set((read<{ a: string; b: string; voter: string }[]>(K.votes) ?? []).filter((v) => v.voter === uid).map((v) => pairKey(v.a, v.b)));
    const pair = nextPair(field, uid, judged);
    // voters see the answers only — no names, no AI scores, until they've voted
    return pair ? (pair.map((x) => ({ id: x.id, text: x.text, input: x.input })) as [{ id: string; text: string; input: "voice" | "typed" }, { id: string; text: string; input: "voice" | "typed" }]) : null;
  },
  async voteDuel(a, b, winner) {
    await wait(200);
    const uid = me();
    if (!uid || (winner !== a && winner !== b) || a === b) throw new Error("VALIDATION");
    const votes = read<{ id: string; a: string; b: string; winner: string; voter: string; at: string }[]>(K.votes) ?? [];
    if (votes.some((v) => v.voter === uid && pairKey(v.a, v.b) === pairKey(a, b))) throw new Error("ALREADY_VOTED");
    const field = weekField(seasonFor().week_index, myLeague().id);
    if ([a, b].some((id) => field.find((x) => x.id === id)?.author === uid)) throw new Error("OWN_ANSWER");
    write(K.votes, [...votes, { id: uuid(), a, b, winner, voter: uid, at: new Date().toISOString() }]);
  },
  async reportDuel(id, reason) {
    await wait(200);
    const list = stored();
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) {
      list[i] = { ...list[i], reports: list[i].reports + 1, flags: [...new Set([...list[i].flags, `report:${reason}`])] };
      write(K.subs, list);
    } else {
      // sample answers: record the report as a moderation flag
      const flags = read<Record<string, string[]>>("n7.mock.duelFlags") ?? {};
      write("n7.mock.duelFlags", { ...flags, [id]: [...new Set([...(flags[id] ?? []), `report:${reason}`])] });
    }
  },
  async listDuelModeration() {
    await wait(120);
    const s = seasonFor();
    const flags = read<Record<string, string[]>>("n7.mock.duelFlags") ?? {};
    const all = [...stored(), ...sampleSubs(s.week_index, myLeague().id).map((x) => ({ ...x, flags: flags[x.id] ?? [] }))];
    const ov = modOverrides();
    return all.filter((x) => x.flags.length > 0 || x.hidden || ov[x.id] != null).map((x) => ({ ...x, hidden: ov[x.id] ?? x.hidden }));
  },
  async moderateDuel(id, hidden) {
    await wait(150);
    write(K.modHidden, { ...modOverrides(), [id]: hidden });
    const list = stored();
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) {
      list[i] = { ...list[i], hidden };
      write(K.subs, list);
    }
  },

  // ── Theme Radar ──
  async submitThemeReport(input) {
    await wait(300);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    if (!THEME_CATEGORIES.includes(input.theme) || input.difficulty < 1 || input.difficulty > 5 || !/^\d{4}-\d{2}-\d{2}$/.test(input.test_date) || input.test_date > new Date().toISOString().slice(0, 10)) throw new Error("VALIDATION");
    const screen = screenNote(input.note);
    const rep: ThemeReport = { id: uuid(), user_id: uid, exam: input.exam, test_date: input.test_date, task: input.task, theme: input.theme, difficulty: input.difficulty, note: screen.ok ? input.note?.trim() || null : null, status: screen.ok ? "accepted" : "rejected", reasons: screen.reasons, sample: false, created_at: new Date().toISOString() };
    write(K.reports, [rep, ...(read<ThemeReport[]>(K.reports) ?? [])]);
    return rep;
  },
  async listMyThemeReports() {
    await wait(80);
    return (read<ThemeReport[]>(K.reports) ?? []).filter((r) => r.user_id === me());
  },
  async getThemeRadar() {
    await wait(150);
    const reps = allReports();
    const tasks = [...new Set(reps.filter((r) => r.status === "accepted").map((r) => r.task))].map((task) => ({ task, n: reps.filter((r) => r.task === task && r.status === "accepted").length })).sort((a, b) => b.n - a.n);
    return {
      weights: themeWeights(reps),
      tasks,
      n_reports: reps.filter((r) => r.status === "accepted").length,
      n_rejected: reps.filter((r) => r.status === "rejected").length,
      n_sample: reps.filter((r) => r.sample).length,
      recent_rejected: reps.filter((r) => r.status === "rejected").slice(0, 10),
      bias_on: read<boolean>(K.themeBias) ?? true,
    };
  },
  async setThemeBias(on) {
    write(K.themeBias, on);
  },
};
