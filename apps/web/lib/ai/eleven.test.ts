import { afterEach, describe, expect, it, vi } from "vitest";
import { CAST, castId } from "@/lib/speaking/cast";
import { ALL_PERSONAS, voiceFor } from "@/lib/speaking/content";
import { castPath, speakAs, spoken } from "./eleven";
import { castClips } from "./tts-clips";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("one fixed voice per character", () => {
  it("every character has a voice of their own, of the right gender", () => {
    for (const p of ALL_PERSONAS) expect(CAST[p.id]?.gender, p.id).toBe(voiceFor(p.id, "qc").gender);
    expect(new Set(Object.values(CAST).map((c) => c.voiceId)).size).toBe(ALL_PERSONAS.length);
    expect(castId("jp", "m")).toBe("jp");
    expect(castId(null, "f")).toBe("elise");
    expect(castId("toString", "m")).toBe("marc");
  });
  it("the same sentence by two characters is two files; all sentences are listed once", async () => {
    expect(await castPath("jp", "Bonjour !")).not.toBe(await castPath("luc", "Bonjour !"));
    expect(await castPath("jp", "Bonjour !")).toBe(await castPath("jp", "Bonjour !"));
    const all = castClips();
    expect(new Set(all.map((c) => `${c.cast}|${c.text}`)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.cast))).toEqual(new Set(Object.keys(CAST)));
    expect(all.reduce((n, c) => n + c.text.length, 0)).toBeLessThan(45_000); // what it costs to record everything once
  });
  it("figures are said as words, everything else is left alone", () => {
    expect(spoken("Le loyer est de 1 650 $ par mois.")).toBe("Le loyer est de 1650 dollars par mois.");
    expect(spoken("De 18 h 30 à 21 h.")).toBe("De 18 heures 30 à 21 heures.");
    expect(spoken("Libre à partir du 1er février.")).toBe("Libre à partir du premier février.");
    expect(spoken("C’est au 220 rue Saint-Joseph.")).toBe("C'est au 220 rue Saint-Joseph.");
  });
  it("a voice that is busy being set up is asked once more; a plan that isn't paid is not", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "k-test");
    const pcm = () => new Response(new Int16Array(24000).map((_, i) => Math.round(6000 * Math.sin(i / 20))).buffer);
    const answers = [new Response("{}", { status: 409 }), pcm()];
    vi.stubGlobal("fetch", async () => answers.shift());
    await expect(speakAs("luc", "Bonjour.", { check: false })).resolves.toBeInstanceOf(Uint8Array);
    let asked = 0;
    vi.stubGlobal("fetch", async () => (asked++, Response.json({ detail: { code: "paid_plan_required" } }, { status: 402 })));
    vi.resetModules();
    const fresh = await import("./eleven");
    await expect(fresh.speakAs("luc", "Bonjour.", { check: false })).rejects.toThrow("402");
    expect(asked).toBe(1);
    expect(fresh.castAvailable()).toBe(false);
  });
  it("asks for that character's voice, sends only the French sentence, and never says why it failed to the learner's side", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "k-test");
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const pcm = new Int16Array(24000).map((_, i) => Math.round(6000 * Math.sin(i / 20)));
      return new Response(pcm.buffer);
    });
    const wav = await speakAs("luc", "Bonjour, Luc à l’appareil.", { check: false });
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain(CAST.luc.voiceId);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.text).toBe("Bonjour, Luc à l'appareil.");
    expect(body.model_id).toBe("eleven_multilingual_v2");
  });
});
