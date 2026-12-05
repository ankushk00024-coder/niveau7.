import { describe, expect, it } from "vitest";
import { buildTtsBody, cleanLines, clipKey, pcmToWav, rateOf, TTS_VOICES } from "./tts";

type Body = { contents: { parts: { text: string }[] }[]; generationConfig: { speechConfig: { voiceConfig?: { prebuiltVoiceConfig: { voiceName: string } }; multiSpeakerVoiceConfig?: { speakerVoiceConfigs: { speaker: string; voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } }[] } } } };

describe("natural voice requests", () => {
  it("one speaker → one warm voice, the French text kept as written", () => {
    const b = buildTtsBody([{ speaker: "", gender: "f", text: "Bonjour, bienvenue à Montréal." }], "qc") as Body;
    expect(b.generationConfig.speechConfig.voiceConfig?.prebuiltVoiceConfig.voiceName).toBe(TTS_VOICES.f[0]);
    expect(b.contents[0].parts[0].text).toContain("Bonjour, bienvenue à Montréal.");
    expect(b.contents[0].parts[0].text).toMatch(/Québec/);
  });
  it("a dialogue → two voices, a man and a woman when both are present", () => {
    const b = buildTtsBody(
      [
        { speaker: "Marie", gender: "f", text: "Salut Paul !" },
        { speaker: "Paul", gender: "m", text: "Allô Marie." },
        { speaker: "Marie", gender: "f", text: "Ça va ?" },
      ],
      "acadian",
    ) as Body;
    const cfg = b.generationConfig.speechConfig.multiSpeakerVoiceConfig!.speakerVoiceConfigs;
    expect(cfg.map((c) => c.voiceConfig.prebuiltVoiceConfig.voiceName)).toEqual([TTS_VOICES.f[0], TTS_VOICES.m[0]]);
    expect(b.contents[0].parts[0].text).toContain("Speaker A: Salut Paul !");
    expect(b.contents[0].parts[0].text).toContain("Speaker B: Allô Marie.");
  });
  it("two women → two different voices", () => {
    const b = buildTtsBody([{ speaker: "Léa", gender: "f", text: "Oui." }, { speaker: "Anne", gender: "f", text: "Non." }], "fr_eu") as Body;
    const names = b.generationConfig.speechConfig.multiSpeakerVoiceConfig!.speakerVoiceConfigs.map((c) => c.voiceConfig.prebuiltVoiceConfig.voiceName);
    expect(new Set(names).size).toBe(2);
  });
  it("rejects empty, huge or malformed input", () => {
    expect(cleanLines([])).toBeNull();
    expect(cleanLines("x")).toBeNull();
    expect(cleanLines([{ text: "a".repeat(3001) }])).toBeNull();
    expect(cleanLines([{ text: "  Bonjour   tout le monde ", speaker: "<b>Marc</b>", gender: "m" }])).toEqual([{ text: "Bonjour tout le monde", speaker: "bMarcb", gender: "m" }]);
  });
  it("wraps PCM in a playable WAV header", () => {
    const wav = pcmToWav(new Uint8Array(4800), rateOf("audio/L16;codec=pcm;rate=24000"));
    const v = new DataView(wav.buffer);
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(wav.slice(8, 12))).toBe("WAVE");
    expect(v.getUint32(24, true)).toBe(24000);
    expect(v.getUint32(40, true)).toBe(4800);
    expect(wav.length).toBe(4844);
  });
  it("same clip → same file name; different accent → different file", async () => {
    const l = [{ speaker: "", gender: "f" as const, text: "Bonjour" }];
    expect(await clipKey(l, "qc")).toBe(await clipKey(l, "qc"));
    expect(await clipKey(l, "qc")).not.toBe(await clipKey(l, "fr_eu"));
    expect(await clipKey(l, "qc")).toMatch(/^[0-9a-f]{64}$/);
  });
});
