/** Every listening clip that ships with the app (item bank + story), as natural-voice requests. Shared by the warm job and admin. */
import { LISTENING_STIMULI } from "@/lib/mcq/bank";
import { SEASON_1, STORY_SCENARIOS } from "@/lib/story/season1";
import type { ListenAccent, SpeakingScenario, Stimulus } from "@/lib/types";
import { EXAMINER_ACCENT, type TtsLine } from "./tts";
import { GUIDED_LESSONS, type GuidedLevel } from "@/lib/guided/lessons";
import { examinerSentences, ownSentences, stockFor } from "@/lib/speaking/examiner";
import { castId } from "@/lib/speaking/cast";
import { SPEAKING_SCENARIOS, voiceFor } from "@/lib/speaking/content";

export function clipLines(stim: Pick<Stimulus, "lines" | "text">): TtsLine[] {
  const lines = stim.lines?.length ? stim.lines : [{ speaker: "", gender: "f" as const, text: stim.text }];
  return lines.map((l) => ({ speaker: l.speaker ?? "", gender: l.gender === "m" ? "m" : "f", text: l.text }));
}

function storyStimuli(): Stimulus[] {
  const out: Stimulus[] = [];
  const walk = (x: unknown) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) return x.forEach(walk);
    const o = x as Record<string, unknown>;
    if (o.stimulus && typeof o.stimulus === "object" && (o.stimulus as Stimulus).id && (o.stimulus as Stimulus).text) out.push(o.stimulus as Stimulus);
    Object.values(o).forEach(walk);
  };
  walk(SEASON_1);
  return out;
}

/** All shipped listening clips, de-duplicated by id. */
export function shippedClips(): { id: string; title: string; accent: ListenAccent; lines: TtsLine[] }[] {
  const seen = new Set<string>();
  return [...LISTENING_STIMULI, ...storyStimuli()]
    .filter((s) => !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ id: s.id, title: s.title, accent: (s.accent ?? "qc") as ListenAccent, lines: clipLines(s) }));
}

/**
 * The examiner's sentences, in the voice (woman / man) of the scenario they belong to — the same requests the speaking
 * screen makes (speaker "", so every examiner with that voice shares them). One set for every accent choice: the voices are
 * neutral, so recording the same line three times would only use up the daily speech allowance. TCF first (its
 * scenarios, then its shared reactions), then TEF, then the Canada Life story.
 */
export function examinerClips(): { id: string; title: string; accent: ListenAccent; lines: TtsLine[]; delivery: "examiner" }[] {
  const seen = new Map<string, { id: string; title: string; accent: ListenAccent; lines: TtsLine[]; delivery: "examiner" }>();
  const add = (text: string, gender: "f" | "m") => {
    const k = `${gender}|${text}`;
    if (!seen.has(k)) seen.set(k, { id: `examiner-${gender}-${seen.size}`, title: text, accent: EXAMINER_ACCENT, lines: [{ speaker: "", gender, text }], delivery: "examiner" });
  };
  const order = ["TCF_EO_T1", "TCF_EO_T2", "TCF_EO_T3", "TEF_EO_A", "TEF_EO_B"];
  const all = [...SPEAKING_SCENARIOS].sort((a, b) => order.indexOf(a.blueprint_id) - order.indexOf(b.blueprint_id));
  const g = (sc: SpeakingScenario) => voiceFor(sc.persona_id, "qc").gender;
  // every scenario's own lines before the small reactions: a missing reaction is simply left out, a missing question is noticed
  for (const sc of all) ownSentences(sc).forEach((t) => add(t, g(sc)));
  for (const sc of all) stockFor(sc).forEach((t) => add(t, g(sc)));
  for (const sc of STORY_SCENARIOS) stockFor(sc).forEach((t) => add(t, g(sc)));
  for (const sc of STORY_SCENARIOS) ownSentences(sc).forEach((t) => add(t, g(sc)));
  return [...seen.values()];
}

/**
 * Every sentence each character says, in that character's own voice: the exam characters first, then the lessons, then the story.
 * About 36,000 characters of text in all (24 Dec), paid for once.
 */
export function castClips(): { cast: string; text: string }[] {
  const seen = new Set<string>();
  const out: { cast: string; text: string }[] = [];
  const add = (cast: string, text: string) => {
    if (seen.has(`${cast}|${text}`)) return;
    seen.add(`${cast}|${text}`);
    out.push({ cast, text });
  };
  const of = (sc: SpeakingScenario, list: string[]) => list.forEach((t) => add(castId(sc.persona_id, voiceFor(sc.persona_id, "qc").gender), t));
  for (const sc of SPEAKING_SCENARIOS) of(sc, ownSentences(sc));
  for (const sc of SPEAKING_SCENARIOS) of(sc, stockFor(sc));
  for (const l of GUIDED_LESSONS) for (const t of l.steps.flatMap((s) => examinerSentences(s.fr))) add(castId(null, l.voice), t);
  for (const sc of STORY_SCENARIOS) of(sc, [...ownSentences(sc), ...stockFor(sc)]);
  return out;
}

/** The Guided Speaking model sentences of some levels, as the lesson player asks for them (the paragraph is played from the same ones). */
export function guidedClips(levels: GuidedLevel[]): ReturnType<typeof examinerClips> {
  const seen = new Map<string, ReturnType<typeof examinerClips>[number]>();
  for (const l of GUIDED_LESSONS.filter((x) => levels.includes(x.level)))
    for (const text of l.steps.flatMap((s) => examinerSentences(s.fr))) {
      const k = `${l.voice}|${text}`;
      if (!seen.has(k)) seen.set(k, { id: `examiner-guided-${l.id}-${seen.size}`, title: text, accent: EXAMINER_ACCENT, lines: [{ speaker: "", gender: l.voice, text }], delivery: "examiner" });
    }
  return [...seen.values()];
}
