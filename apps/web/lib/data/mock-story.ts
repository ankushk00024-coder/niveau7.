/**
 * Mock of the M8 surface: Canada Life episodes (graph + progress + character memory, unlocks tied to
 * completed missions), the /admin/story editor (validated saves, go-live), Pronunciation results,
 * L1 glossary reviews and feature flags.
 * TODO(supabase): story_episodes, story_progress, story_memory, shadow_attempts, glossary_reviews;
 * Story Director agent (A9) for in-character replies; speech provider for phoneme scoring.
 */
import type { EpisodeProgress, FeatureFlag, GlossaryReview, Plan, Profile, ShadowResult, ShadowSentence, StoryEpisode, StoryMemory } from "@/lib/types";
import type { DataSource } from "./source";
import { mergeAcoustic } from "@/lib/speech/acoustic";
import { read, uuid, wait, write } from "./store";
import { SEASON_1, STORY_CHARACTERS, STORY_SCENARIOS, STORY_WRITING_ITEMS, storyLinesFor } from "@/lib/story/season1";
import { applyChoice, EMPTY_MEMORY, episodeStatuses, validateEpisode } from "@/lib/story/director";
import { scoreShadow, STUDIO_SENTENCES, words } from "@/lib/shadow/phonemes";
import { glossaryKeys } from "@/lib/coach/glossaries";
import { SEED_STIMULI } from "@/lib/mcq/bank";
import { flagOn, listFlags, setFlag } from "@/lib/flags";
import { logEffort } from "./mock-plan";

const K = {
  profile: "n7.mock.profile",
  plan: "n7.mock.plan",
  edits: "n7.mock.storyEdits",
  progress: "n7.mock.storyProgress",
  memory: "n7.mock.storyMemory",
  shadow: "n7.mock.shadowResults",
  reviews: "n7.mock.glossaryReviews",
};

const REFS = { scenarioIds: STORY_SCENARIOS.map((s) => s.id), writingItemIds: STORY_WRITING_ITEMS.map((i) => i.id), characterIds: STORY_CHARACTERS.map((c) => c.id) };

function episodes(): StoryEpisode[] {
  const edits = read<Record<string, StoryEpisode>>(K.edits) ?? {};
  return SEASON_1.map((e) => edits[e.id] ?? e);
}
function progress(): Record<string, EpisodeProgress> {
  return read<Record<string, EpisodeProgress>>(K.progress) ?? {};
}
function memory(): StoryMemory {
  return read<StoryMemory>(K.memory) ?? EMPTY_MEMORY;
}
function missionsDoneSince(iso: string) {
  const p = read<Plan>(K.plan);
  return p ? p.days.flatMap((d) => d.missions).filter((m) => m.status === "done" && m.completed_at && m.completed_at > iso).length : 0;
}
function statuses() {
  return episodeStatuses(episodes(), progress(), missionsDoneSince);
}
function saveProgress(p: EpisodeProgress) {
  write(K.progress, { ...progress(), [p.episode_id]: p });
}

function shadowSentences(): ShadowSentence[] {
  const done = new Set(Object.values(progress()).filter((p) => p.status === "completed").map((p) => p.episode_id));
  const story: ShadowSentence[] = episodes()
    .filter((e) => done.has(e.id))
    .flatMap((e) => storyLinesFor(e).map((l, i) => ({ id: `st-${e.id}-${i}`, fr: l.fr, en: l.en, source: "story" as const, level: 6 })))
    .filter((s) => words(s.fr).length <= 16);
  // short sentences from approved listening scripts
  const items: ShadowSentence[] = SEED_STIMULI.filter((s) => s.skill === "listening")
    .flatMap((s) => (s.lines ?? []).flatMap((l) => l.text.split(/(?<=[.!?])\s+/)).map((t) => ({ t, lvl: s.level, id: s.id })))
    .filter((x) => words(x.t).length >= 6 && words(x.t).length <= 14)
    .slice(0, 12)
    .map((x, i) => ({ id: `it-${x.id}-${i}`, fr: x.t, en: "", source: "items" as const, level: x.lvl }));
  return [...STUDIO_SENTENCES, ...story, ...items];
}

export const storyMock: Pick<
  DataSource,
  | "listEpisodes"
  | "getEpisodeState"
  | "startEpisode"
  | "advanceEpisode"
  | "completeStoryTask"
  | "restartEpisode"
  | "saveEpisode"
  | "setEpisodeLive"
  | "validateStoryEpisode"
  | "listShadowSentences"
  | "submitShadow"
  | "listShadowResults"
  | "listGlossaryReviews"
  | "reviewGlossary"
  | "listFeatureFlags"
  | "setFeatureFlag"
> = {
  async listEpisodes() {
    await wait(100);
    const st = statuses();
    const pr = progress();
    return episodes().map((e) => ({ episode: e, status: st[e.id].status, missions_needed: st[e.id].missions_needed, progress: pr[e.id] ?? null, enabled: flagOn("story_s1") }));
  },
  async getEpisodeState(id) {
    await wait(80);
    const e = episodes().find((x) => x.id === id);
    if (!e) return null;
    const st = statuses()[id];
    return { episode: e, status: st.status, missions_needed: st.missions_needed, progress: progress()[id] ?? null, memory: memory(), characters: STORY_CHARACTERS };
  },
  async startEpisode(id) {
    await wait(150);
    if (!flagOn("story_s1")) throw new Error("FLAG_OFF");
    const e = episodes().find((x) => x.id === id);
    const st = statuses()[id];
    if (!e || !e.live) throw new Error("NOT_FOUND");
    if (st.status === "locked" || st.status === "coming") throw new Error("LOCKED");
    const cur = progress()[id];
    if (cur?.status === "in_progress") return cur;
    const p: EpisodeProgress = { episode_id: id, status: "in_progress", node: e.start, history: [e.start], tasks: {}, started_at: new Date().toISOString(), completed_at: cur?.completed_at ?? null, missions_needed: 0 };
    saveProgress(p);
    return p;
  },
  async advanceEpisode(id, input) {
    await wait(120);
    const e = episodes().find((x) => x.id === id);
    const p = progress()[id];
    if (!e || !p || !p.node) throw new Error("NOT_STARTED");
    const node = e.nodes[p.node];
    let next: string | null = null;
    if (node.kind === "scene") next = node.next;
    else if (node.kind === "choice") {
      const opt = node.options[input?.choice ?? -1];
      if (!opt) throw new Error("VALIDATION");
      write(K.memory, applyChoice(memory(), opt));
      next = opt.next;
    } else if (node.kind === "task") {
      if (!p.tasks[node.id]) throw new Error("TASK_PENDING");
      next = node.next;
    } else if (node.kind === "end") {
      // finishing the episode: effort minutes + the story mission, if any
      const done: EpisodeProgress = { ...p, status: "completed", node: null, completed_at: new Date().toISOString() };
      saveProgress(done);
      const minutes = (Date.now() - new Date(p.started_at ?? Date.now()).getTime()) / 60000;
      logEffort(null, Math.min(20, Math.max(2, minutes)), input?.missionId ?? null);
      return done;
    }
    const np: EpisodeProgress = { ...p, node: next, history: [...p.history, next!] };
    saveProgress(np);
    return np;
  },
  async completeStoryTask(id, nodeId, result) {
    await wait(120);
    const p = progress()[id];
    if (!p) throw new Error("NOT_STARTED");
    const np: EpisodeProgress = { ...p, tasks: { ...p.tasks, [nodeId]: result } };
    saveProgress(np);
    if (result.status === "done" && result.ref === null) logEffort("listening", 2, null);
    return np;
  },
  async restartEpisode(id) {
    await wait(120);
    const e = episodes().find((x) => x.id === id);
    const cur = progress()[id];
    if (!e) throw new Error("NOT_FOUND");
    const p: EpisodeProgress = { episode_id: id, status: "in_progress", node: e.start, history: [e.start], tasks: {}, started_at: new Date().toISOString(), completed_at: cur?.completed_at ?? null, missions_needed: 0 };
    saveProgress(p);
    return p;
  },
  async saveEpisode(ep) {
    await wait(250);
    const errors = validateEpisode(ep, REFS);
    // drafts may be saved with errors; going live requires a clean validation
    const live = errors.length ? false : ep.live;
    const next = { ...ep, live, version: ep.version + 1 };
    write(K.edits, { ...(read<Record<string, StoryEpisode>>(K.edits) ?? {}), [ep.id]: next });
    return { episode: next, errors };
  },
  async setEpisodeLive(id, live) {
    await wait(200);
    const e = episodes().find((x) => x.id === id);
    if (!e) throw new Error("NOT_FOUND");
    if (live) {
      const errors = validateEpisode(e, REFS);
      if (errors.length) return { episode: e, errors };
    }
    const next = { ...e, live };
    write(K.edits, { ...(read<Record<string, StoryEpisode>>(K.edits) ?? {}), [id]: next });
    return { episode: next, errors: [] };
  },
  async validateStoryEpisode(ep) {
    return validateEpisode(ep, REFS);
  },
  async listShadowSentences() {
    await wait(80);
    return shadowSentences();
  },
  async submitShadow({ sentenceId, heard, durationMs, input, missionId, acoustic }) {
    await wait(acoustic ? 0 : 350);
    const s = shadowSentences().find((x) => x.id === sentenceId);
    if (!s) throw new Error("NOT_FOUND");
    const base: ShadowResult = scoreShadow({ sentence: s, heard, durationMs, input, id: uuid(), at: new Date().toISOString() });
    // sound-based scores (speech provider) replace the transcript-based estimate when we have them
    const r: ShadowResult = acoustic ? mergeAcoustic(base, s.fr, acoustic) : base;
    write(K.shadow, [r, ...(read<ShadowResult[]>(K.shadow) ?? [])].slice(0, 300));
    // each repetition is a short burst of focused speaking practice
    logEffort("speaking", Math.min(3, Math.max(0.5, (durationMs / 60000) * 4)), missionId ?? null);
    return r;
  },
  async listShadowResults() {
    await wait(60);
    return read<ShadowResult[]>(K.shadow) ?? [];
  },
  async listGlossaryReviews() {
    await wait(80);
    const stored = read<Record<string, GlossaryReview>>(K.reviews) ?? {};
    return glossaryKeys().map((g) => stored[`${g.l1}:${g.kind}:${g.key}`] ?? { l1: g.l1, key: `${g.kind}:${g.key}`, status: "draft" as const, note: null, reviewer: null, at: null });
  },
  async reviewGlossary(l1, key, status, note) {
    await wait(150);
    const stored = read<Record<string, GlossaryReview>>(K.reviews) ?? {};
    const prof = read<Profile>(K.profile);
    const r: GlossaryReview = { l1, key, status, note: note || null, reviewer: prof?.display_name ?? "reviewer", at: new Date().toISOString() };
    stored[`${l1}:${key}`] = r;
    write(K.reviews, stored);
    return r;
  },
  async listFeatureFlags() {
    return listFlags();
  },
  async setFeatureFlag(key: FeatureFlag["key"], on: boolean) {
    setFlag(key, on);
    return listFlags();
  },
};
