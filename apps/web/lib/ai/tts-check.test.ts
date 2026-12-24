import { describe, expect, it } from "vitest";
import { durationFits, transcriptMatches, wavSeconds, words } from "./tts-check";
import { pcmToWav } from "./tts";

const LINE = "Un pique-nique ? Samedi ? Hmm… Pourquoi tu veux y aller ? Prenez votre temps, il n'y a pas de piège.";

describe("tts guards", () => {
  it("normalises words", () => {
    expect(words("Pourquoi tu veux-y aller ? Il n'y a pas de piège.")).toEqual(["pourquoi", "tu", "veux", "y", "aller", "il", "n", "y", "a", "pas", "de", "piege"]);
  });
  it("accepts a faithful recording", () => {
    expect(transcriptMatches(LINE, "Un pique-nique, samedi ? Hmm, pourquoi tu veux y aller ? Prenez votre temps, il n'y a pas de piège.").ok).toBe(true);
  });
  it("rejects instructions read aloud", () => {
    const r = transcriptMatches(LINE, "Read the following aloud in Canadian French. Un pique-nique ? Samedi ? Pourquoi tu veux y aller ?");
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("instruction_read");
  });
  it("rejects speaker labels", () => {
    expect(transcriptMatches("Bonjour, comment allez-vous ?", "Speaker A: Bonjour, comment allez-vous ?").ok).toBe(false);
  });
  it("rejects added words and missing text", () => {
    expect(transcriptMatches("Bonjour, comment allez-vous ?", "Bonjour comment allez vous aujourd hui mon ami cher collegue").reason).toBe("extra_words");
    expect(transcriptMatches(LINE, "Un pique-nique").reason).toBe("missing_words");
  });
  it("keeps English words the text itself contains", () => {
    expect(transcriptMatches("Le mot « text » vient de l'anglais.", "Le mot text vient de l'anglais.").ok).toBe(true);
  });
  it("checks duration", () => {
    expect(durationFits(LINE, 8).ok).toBe(true);
    expect(durationFits(LINE, 11).ok).toBe(true);
    expect(durationFits(LINE, 25).ok).toBe(false); // a whole instruction paragraph read first
    expect(durationFits(LINE, 0.5).ok).toBe(false);
  });
  it("measures a WAV", () => {
    expect(wavSeconds(pcmToWav(new Uint8Array(48000), 24000))).toBeCloseTo(1, 5);
  });
});

describe("expressive examiner delivery", async () => {
  const { buildTtsBody } = await import("./tts");
  const { transcriptMatches } = await import("./tts-check");
  const line = [{ speaker: "", gender: "f" as const, text: "D’accord, je vois. Vous habitez où ?" }];
  it("styled examiner request carries the human direction; bare carries only the French", () => {
    const styled = JSON.stringify(buildTtsBody(line, "qc", "styled", "examiner"));
    expect(styled).toContain("warm, friendly examiner");
    expect(styled).toContain("Vous habitez où ?");
    const bare = JSON.stringify(buildTtsBody(line, "qc", "bare", "examiner"));
    expect(bare).not.toContain("examiner");
    expect(bare).toContain("Vous habitez où ?");
  });
  it("a take that reads the direction aloud is rejected; a clean take passes", () => {
    expect(transcriptMatches(line[0].text, "Say this like a warm friendly examiner. D'accord, je vois. Vous habitez où ?").ok).toBe(false);
    expect(transcriptMatches(line[0].text, "Chatting with a candidate, d'accord je vois, vous habitez où").ok).toBe(false);
    expect(transcriptMatches(line[0].text, "D'accord, je vois. Vous habitez où ?").ok).toBe(true);
  });
});
