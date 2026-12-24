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
    expect(styled).toContain("Say curiously:");
    expect(styled).toContain("Vous habitez où ?");
    const bare = JSON.stringify(buildTtsBody(line, "qc", "bare", "examiner"));
    expect(bare).not.toContain("examiner");
    expect(bare).toContain("Vous habitez où ?");
  });
  it("a take that reads the direction aloud is rejected; a clean take passes", () => {
    expect(transcriptMatches(line[0].text, "Say warmly. D'accord, je vois. Vous habitez où ?").ok).toBe(false);
    expect(transcriptMatches(line[0].text, "Chatting with a candidate, d'accord je vois, vous habitez où").ok).toBe(false);
    expect(transcriptMatches(line[0].text, "D'accord, je vois. Vous habitez où ?").ok).toBe(true);
  });
});

describe("one voice from sentence to sentence", async () => {
  const { polishSpeech } = await import("./tts-polish");
  const { examinerCue } = await import("./tts");
  const { REACT, FRIEND } = await import("@/lib/speaking/examiner-lines");
  /** silence, then a tone, then silence */
  const take = (amp: number, lead: number, talk: number, tail: number) => {
    const rate = 24000;
    const n = Math.round((lead + talk + tail) * rate);
    const pcm = new Uint8Array(n * 2);
    const v = new DataView(pcm.buffer);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      v.setInt16(i * 2, t > lead && t < lead + talk ? Math.round(Math.sin(t * 2 * Math.PI * 200) * amp * 32767) : 0, true);
    }
    return pcmToWav(pcm, rate);
  };
  const loudness = (w: Uint8Array) => {
    const v = new DataView(w.buffer);
    let e = 0;
    let peak = 0;
    const n = (w.length - 44) / 2;
    for (let i = 0; i < n; i++) {
      const s = v.getInt16(44 + i * 2, true) / 32768;
      e += s * s;
      peak = Math.max(peak, Math.abs(s));
    }
    return { rms: Math.sqrt(e / n), peak };
  };
  it("quiet and loud takes end up equally loud, with the same short pause, never clipped", () => {
    const a = polishSpeech(take(0.05, 0.34, 2, 0.6));
    const b = polishSpeech(take(0.9, 0, 2, 0.05));
    expect(20 * Math.log10(loudness(a).rms / loudness(b).rms)).toBeCloseTo(0, 0);
    expect(Math.max(loudness(a).peak, loudness(b).peak)).toBeLessThan(0.9);
    expect(wavSeconds(a)).toBeCloseTo(2.23, 1);
    expect(new DataView(a.buffer).getUint32(40, true)).toBe(a.length - 44);
  });
  it("leaves silence and unknown files alone", () => {
    const silent = take(0, 0, 1, 0);
    expect(polishSpeech(silent)).toBe(silent);
    const other = new Uint8Array(9000);
    expect(polishSpeech(other)).toBe(other);
  });
  it("the feeling fits the line, and every cue is caught if it is read aloud", () => {
    expect(examinerCue(REACT.positive[0])).toBe("Say cheerfully:");
    expect(examinerCue(REACT.empathy[0])).toBe("Say gently:");
    expect(examinerCue(FRIEND.weak[0])).toBe("Say playfully:");
    expect(examinerCue("Qu’est-ce que vous faites dans la vie ?")).toBe("Say curiously:");
    expect(examinerCue("Le loyer est de 1 650 $ par mois.")).toBe("Say warmly:");
    for (const t of [REACT.positive[0], REACT.empathy[0], FRIEND.weak[0], "Vous habitez où ?"]) expect(transcriptMatches(t, `${examinerCue(t)} ${t}`).ok, t).toBe(false);
  });
});
