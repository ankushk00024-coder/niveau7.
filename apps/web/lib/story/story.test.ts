import { describe, expect, it } from "vitest";
import { SEASON_1, STORY_CHARACTERS, STORY_PERSONAS, STORY_SCENARIOS, STORY_WRITING_ITEMS, storyLinesFor } from "./season1";
import { allPaths, applyChoice, EMPTY_MEMORY, episodeStatuses, MISSIONS_TO_UNLOCK, renderText, taskNodes, validateEpisode, visibleLines } from "./director";
import { alignWords, modelMs, scoreShadow, soundsIn, STUDIO_SENTENCES, words, PHONEME_TIP } from "@/lib/shadow/phonemes";
import { COACH_L1, ERROR_TERMS, glossaryKeys, isCoachL1, PHONEME_TIPS_L1, RTL, TERMS, TERM_EN } from "@/lib/coach/glossaries";
import { ERROR_LABEL } from "@/lib/core/microskills";
import { RealtimeProvider, TurnBasedProvider } from "@/lib/speaking/voice-provider";
import { FLAG_DEFAULTS } from "@/lib/flags";
import { mulberry32 } from "@/lib/ml/irt";
import type { EpisodeProgress, StoryEpisode } from "@/lib/types";

const refs = { scenarioIds: STORY_SCENARIOS.map((s) => s.id), writingItemIds: STORY_WRITING_ITEMS.map((i) => i.id), characterIds: STORY_CHARACTERS.map((c) => c.id) };

describe("Canada Life season 1 content", () => {
  it("has 8 episodes across Moncton, Montréal, Ottawa and Sudbury; 1–4 live", () => {
    expect(SEASON_1).toHaveLength(8);
    expect(new Set(SEASON_1.map((e) => e.city))).toEqual(new Set(["moncton", "montreal", "ottawa", "sudbury"]));
    expect(SEASON_1.filter((e) => e.live).map((e) => e.number)).toEqual([1, 2, 3, 4]);
  });
  it("every live episode passes the validator (refs, reachability, 2–3 tasks per path, teaser)", () => {
    for (const ep of SEASON_1.filter((e) => e.live)) expect(validateEpisode(ep, refs), ep.id).toEqual([]);
  });
  it("every live episode embeds at least two kinds of exam task and ends with a cliffhanger + teaser", () => {
    for (const ep of SEASON_1.filter((e) => e.live)) {
      const kinds = new Set(taskNodes(ep).map((n) => n.task.type));
      expect(kinds.size, ep.id).toBeGreaterThanOrEqual(2);
      const end = Object.values(ep.nodes).find((n) => n.kind === "end");
      expect(end && end.kind === "end" && end.teaser_en.length > 10).toBe(true);
    }
  });
  it("story scenarios use story personas and real blueprints", () => {
    for (const s of STORY_SCENARIOS) {
      expect(STORY_PERSONAS.some((p) => p.id === s.persona_id)).toBe(true);
      expect(["TEF_EO_A", "TEF_EO_B", "TCF_EO_T1", "TCF_EO_T2", "TCF_EO_T3"]).toContain(s.blueprint_id);
    }
  });
  it("story lines feed Shadow Studio (no template placeholders)", () => {
    const lines = storyLinesFor(SEASON_1[0]);
    expect(lines.length).toBeGreaterThan(2);
    for (const l of lines) expect(l.fr).not.toMatch(/\{\{/);
  });
});

describe("Story Director runtime", () => {
  it("renders the learner name and remembered facts", () => {
    const m = applyChoice(EMPTY_MEMORY, { remember: { key: "room", value: "rivière" }, bond: { who: "gabrielle", delta: 1 } });
    expect(renderText("Salut {{name}}, ta chambre : {{mem.room}}", m, "Lina")).toBe("Salut Lina, ta chambre : rivière");
    expect(m.bonds.gabrielle).toBe(1);
    expect(renderText("{{mem.unknown}}", m, "")).toBe("…");
  });
  it("conditional lines follow character memory", () => {
    const box = SEASON_1[0].nodes.box;
    if (box.kind !== "scene") throw new Error("expected scene");
    const river = visibleLines(box.lines, { facts: { room: "rivière" }, bonds: {} }).map((l) => l.en).join(" ");
    const kitchen = visibleLines(box.lines, { facts: { room: "cuisine" }, bonds: {} }).map((l) => l.en).join(" ");
    expect(river).toContain("river shines");
    expect(kitchen).toContain("blueberry jam");
    expect(river).not.toContain("blueberry jam");
  });
  it("validator catches broken graphs", () => {
    const ep: StoryEpisode = JSON.parse(JSON.stringify(SEASON_1[0]));
    (ep.nodes.rooms as { next: string }).next = "nowhere";
    ep.nodes.orphan = { id: "orphan", kind: "scene", place_fr: "x", place_en: "x", lines: [{ who: "ghost", fr: "Bonjour {{oops}}", en: "Hi" }], next: "end" };
    const errs = validateEpisode(ep, refs);
    expect(errs.some((e) => e.includes("missing node “nowhere”"))).toBe(true);
    expect(errs.some((e) => e.includes("can’t be reached"))).toBe(true);
    expect(errs.some((e) => e.includes("Unknown character “ghost”"))).toBe(true);
    expect(errs.some((e) => e.includes("{{oops}}"))).toBe(true);
  });
  it("validator rejects loops and paths with too few tasks", () => {
    const loop: StoryEpisode = JSON.parse(JSON.stringify(SEASON_1[1]));
    (loop.nodes.reveal as { next: string }).next = "market";
    expect(allPaths(loop)).toBeNull();
    expect(validateEpisode(loop, refs).some((e) => e.includes("loop"))).toBe(true);
    const thin: StoryEpisode = JSON.parse(JSON.stringify(SEASON_1[1]));
    (thin.nodes.market as { next: string }).next = "odette";
    (thin.nodes.reveal as { next: string }).next = "end";
    expect(validateEpisode(thin, refs).some((e) => e.includes("0 exam tasks") || e.includes("1 exam tasks") || e.includes("can’t be reached"))).toBe(true);
  });
  it("unlocks are tied to completed missions, never payment", () => {
    const done = (id: string, at: string): EpisodeProgress => ({ episode_id: id, status: "completed", node: null, history: [], tasks: {}, started_at: at, completed_at: at, missions_needed: 0 });
    const st0 = episodeStatuses(SEASON_1, {}, () => 0);
    expect(st0.s1e1.status).toBe("unlocked");
    expect(st0.s1e2).toEqual({ status: "locked", missions_needed: MISSIONS_TO_UNLOCK });
    expect(st0.s1e5.status).toBe("coming");
    const st1 = episodeStatuses(SEASON_1, { s1e1: done("s1e1", "2026-11-20T10:00:00Z") }, () => 1);
    expect(st1.s1e2).toEqual({ status: "locked", missions_needed: 1 });
    const st2 = episodeStatuses(SEASON_1, { s1e1: done("s1e1", "2026-11-20T10:00:00Z") }, () => 2);
    expect(st2.s1e2.status).toBe("unlocked");
    expect(st2.s1e3.status).toBe("locked");
  });
});

describe("Shadow Studio scoring", () => {
  it("tags the sounds learners struggle with", () => {
    expect(soundsIn("enfants")).toContain("nasal");
    expect(soundsIn("bonjour")).toEqual(expect.arrayContaining(["nasal", "r", "u_ou"]));
    expect(soundsIn("les", "amis")).toContain("liaison");
    expect(soundsIn("les", "parcs")).not.toContain("liaison");
    expect(soundsIn("tu")).toContain("u_ou");
    expect(soundsIn("un")).not.toContain("u_ou");
    expect(soundsIn("réservé")).toContain("e_closed");
  });
  it("aligns words: ok, changed, missed", () => {
    const a = alignWords(words("Les enfants sont allés au parc"), words("les enfants son au parc"));
    expect(a.map((w) => w.status)).toEqual(["ok", "ok", "changed", "missed", "ok", "ok"]);
  });
  it("a perfect repeat scores 100 everywhere", () => {
    const s = STUDIO_SENTENCES[1];
    const r = scoreShadow({ sentence: s, heard: s.fr, durationMs: modelMs(s.fr), input: "typed", id: "x", at: "" });
    expect(r.accuracy).toBe(100);
    expect(r.phonemes.every((p) => p.score === 100)).toBe(true);
    expect(r.pace).toBeCloseTo(1, 1);
  });
  it("misses show up as the worst sounds first, with the words to practise", () => {
    const s = STUDIO_SENTENCES.find((x) => x.id === "sh-02")!; // Les enfants sont allés au parc avec leurs amis.
    const r = scoreShadow({ sentence: s, heard: "les enfant sont aller au parc avec leur ami", durationMs: 4200, input: "voice", id: "y", at: "" });
    expect(r.accuracy).toBeLessThan(100);
    expect(r.phonemes.length).toBeGreaterThanOrEqual(2);
    expect(r.phonemes[0].score).toBeLessThanOrEqual(r.phonemes[1].score);
    expect(r.phonemes.find((p) => p.key === "liaison")!.score).toBeLessThan(100);
    expect(r.wpm).toBeGreaterThan(0);
  });
  it("has tips for every sound", () => {
    for (const k of ["nasal", "r", "liaison", "u_ou", "e_closed"] as const) expect(PHONEME_TIP[k].en.length).toBeGreaterThan(20);
  });
});

describe("L1 Coach glossaries", () => {
  it("cover 9 first languages with every term and every sound tip, none empty", () => {
    expect(COACH_L1).toHaveLength(9);
    for (const l1 of COACH_L1) {
      for (const k of Object.keys(TERM_EN)) expect(TERMS[l1][k as keyof typeof TERM_EN]?.trim().length, `${l1}:${k}`).toBeGreaterThan(0);
      for (const k of ["nasal", "r", "liaison", "u_ou", "e_closed"] as const) expect(PHONEME_TIPS_L1[l1][k].trim().length, `${l1}:${k}`).toBeGreaterThan(10);
    }
    expect(glossaryKeys()).toHaveLength(9 * (14 + 5));
  });
  it("RTL languages are marked; scripts look right", () => {
    expect(RTL).toEqual(["ur", "ar", "fa"]);
    expect(/[؀-ۿ]/.test(TERMS.ar.verb)).toBe(true);
    expect(/[ऀ-ॿ]/.test(TERMS.hi.verb)).toBe(true);
    expect(/[਀-੿]/.test(TERMS.pa.verb)).toBe(true);
    expect(/[一-鿿]/.test(TERMS.zh.verb)).toBe(true);
  });
  it("maps Error Genome types to known terms", () => {
    for (const [type, keys] of Object.entries(ERROR_TERMS)) {
      expect(ERROR_LABEL[type], type).toBeDefined();
      for (const k of keys) expect(TERM_EN[k]).toBeDefined();
    }
    expect(isCoachL1("pa")).toBe(true);
    expect(isCoachL1("en")).toBe(false);
  });
});

describe("voice providers + flags", () => {
  it("the realtime provider is faster than turn-based on average", () => {
    const r = mulberry32(5);
    let a = 0;
    let b = 0;
    for (let i = 0; i < 500; i++) {
      const u: [number, number, number] = [r(), r(), r()];
      a += TurnBasedProvider.latency(u, false).total_ms;
      b += RealtimeProvider.latency(u, false).total_ms;
    }
    expect(b / 500).toBeLessThan((a / 500) * 0.6);
  });
  it("story is on by default; realtime voice is off by default", () => {
    expect(FLAG_DEFAULTS.find((f) => f.key === "story_s1")!.on).toBe(true);
    expect(FLAG_DEFAULTS.find((f) => f.key === "realtime_voice")!.on).toBe(false);
  });
});
