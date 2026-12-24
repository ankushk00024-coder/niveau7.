import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetCooldown } from "@/lib/ai/gemini";
import { feedbackFrom } from "@/lib/guided/feedback";
import { scoreAi } from "./score";

const wav = new Uint8Array(400);
wav.set(new TextEncoder().encode("RIFF"), 0);
wav.set(new TextEncoder().encode("WAVE"), 8);
const S = "Je voudrais un café.";

/** hear / score: [milliseconds, answer]; null = that model is down */
type Reply = [number, unknown] | null;
let asked: string[] = [];
function ai(hear: Reply, score: Reply, only?: string) {
  asked = [];
  vi.stubGlobal("fetch", (url: string, init: { body: string; signal: AbortSignal }) => {
    const model = /models\/([^:]+)/.exec(url)![1];
    const b = JSON.parse(init.body);
    const isScore = !!b.generationConfig.responseSchema.properties.scores;
    asked.push(`${isScore ? "score" : "hear"}:${model}`);
    const r = only && model === only ? null : isScore ? score : hear;
    if (!r) return Promise.resolve(new Response("{}", { status: 503 }));
    return new Promise((ok, no) => {
      init.signal.addEventListener("abort", () => no(Object.assign(new Error("x"), { name: "AbortError" })));
      setTimeout(() => ok(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(r[1]) }] } }] })), r[0]);
    });
  });
}
const run = async (quick: boolean) => {
  const t = Date.now();
  const p = scoreAi(wav, S, quick).then((r) => ({ r, ms: Date.now() - t }));
  await vi.advanceTimersByTimeAsync(30_000);
  return p;
};
const seen = (r: Awaited<ReturnType<typeof scoreAi>>) => feedbackFrom("score" in r ? { ok: true, score: r.score } : { ok: false, reason: "failed" });

describe("the guided lesson's fast check", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("GEMINI_API_KEY", "test");
    __resetCooldown();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("a wrong sentence is answered as soon as it is heard, without waiting for the sound score", async () => {
    ai([900, { text: "Hey, please, something good.", en: "Hey, please, something good." }], [6000, { scores: [95, 95, 95, 95] }]);
    const { r, ms } = await run(true);
    expect(ms).toBeLessThan(1000);
    expect(seen(r)).toMatchObject({ kind: "wrong", en: "Hey, please, something good." });
  });
  it("a slow sound score is left out after a moment", async () => {
    ai([900, { text: S, en: "I would like a coffee." }], [6000, { scores: [95, 20, 95, 95] }]);
    const { r, ms } = await run(true);
    expect(ms).toBeLessThan(2200);
    expect(seen(r)).toEqual({ kind: "clear" });
  });
  it("a sound score that is in time is used", async () => {
    ai([900, { text: S, en: "" }], [1300, { scores: [95, 40, 95, 95] }]);
    expect(seen((await run(true)).r)).toMatchObject({ kind: "tip", word: "voudrais" });
  });
  it("a score that praises every word can't hide a wrong word", async () => {
    ai([900, { text: "Je voudrais un thé.", en: "" }], [1000, { scores: [98, 98, 98, 98] }]);
    expect(seen((await run(true)).r)).toMatchObject({ kind: "tip", word: "café", status: "missed" });
  });
  it("silence is not a mistake", async () => {
    ai([900, { text: "", en: "" }], [1000, { scores: [0, 0, 0, 0] }]);
    expect(seen((await run(true)).r)).toEqual({ kind: "none", reason: "silent" });
  });
  it("a busy model costs a moment, and everything down is said as our problem", async () => {
    ai([900, { text: S, en: "" }], [1000, { scores: [95, 95, 95, 95] }], "gemini-3.5-flash-lite");
    const a = await run(true);
    expect(a.ms).toBeLessThan(2500);
    expect(seen(a.r)).toEqual({ kind: "clear" });
    ai(null, null);
    expect((await run(true)).r).toHaveProperty("error");
  });
  it("the Pronunciation page always waits for the sound score", async () => {
    ai([900, { text: S, en: "" }], [4000, { scores: [95, 20, 95, 95] }]);
    const { r } = await run(false);
    expect("score" in r && r.score.words.map((w) => w.accuracy)).toEqual([0.95, 0.2, 0.95, 0.95]);
  });
});
