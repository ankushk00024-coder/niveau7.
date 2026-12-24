/** Every listening clip that ships with the app (item bank + story), as natural-voice requests. Shared by the warm job and admin. */
import { LISTENING_STIMULI } from "@/lib/mcq/bank";
import { SEASON_1 } from "@/lib/story/season1";
import type { ListenAccent, Stimulus } from "@/lib/types";
import type { TtsLine } from "./tts";
import { EXAMINER_STOCK } from "@/lib/speaking/examiner";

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
 * The examiner's stock sentences (acknowledgements, follow-ups, pushbacks, closings) for every speaking accent and both
 * voices — the same requests the speaking screen makes (speaker "" so every examiner of a voice shares them). Recorded
 * first by the warm job so a learner's first conversation already starts instantly. Québec first (the default accent).
 */
export function examinerClips(): { id: string; title: string; accent: ListenAccent; lines: TtsLine[]; delivery: "examiner" }[] {
  const out: { id: string; title: string; accent: ListenAccent; lines: TtsLine[]; delivery: "examiner" }[] = [];
  for (const accent of ["qc", "fr_eu", "acadian"] as const)
    for (const gender of ["f", "m"] as const)
      for (const [i, text] of [...new Set(EXAMINER_STOCK)].entries()) out.push({ id: `examiner-${accent}-${gender}-${i}`, title: text, accent, lines: [{ speaker: "", gender, text }], delivery: "examiner" });
  return out;
}
