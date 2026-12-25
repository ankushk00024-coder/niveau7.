import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/billing/server/user", () => ({ json: (b: unknown, status = 200) => Response.json(b, { status }), requireUser: async () => ({ id: "u", token: "t" }) }));
vi.mock("@/lib/billing/server/db", () => ({ userRpc: async () => true }));
const files = new Set<string>();
vi.mock("@/lib/ai/tts-store", () => ({ clipStoreConfigured: () => true, clipUrl: (p: string) => `https://files/${p}`, clipExists: async (p: string) => files.has(p), clipsThere: async (ps: string[]) => new Set(ps.filter((p) => files.has(p))), saveClip: async (p: string) => void files.add(p) }));

const post = async (body: unknown) => {
  const { POST } = await import("./route");
  const r = await POST(new Request("https://x/api/tts/clip", { method: "POST", body: JSON.stringify(body) }));
  return { status: r.status, body: await r.json() };
};
const line = { lines: [{ speaker: "", gender: "m", text: "Pourquoi tu veux y aller ?" }], delivery: "examiner", cast: "jp" };
let asked: string[] = [];
let answer: () => Response;
beforeEach(() => {
  vi.resetModules();
  files.clear();
  asked = [];
  answer = () => new Response(new Int16Array(24000).map((_, i) => Math.round(6000 * Math.sin(i / 20))).buffer);
  vi.stubGlobal("fetch", async (u: string) => (asked.push(String(u)), answer()));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the speaking characters' voices on the server", () => {
  it("without a key the earlier recordings are used", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "");
    expect((await post({ ready: ["Salut !"], gender: "m", cast: "jp" })).body).toEqual({ urls: [null], set: "shared" });
  });
  it("with a key a new sentence is made once in that character's voice, then found by everyone", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "k-test");
    // a key alone isn't enough (24 Dec: a free account's key is refused): the character must have been recorded at least once
    expect((await post({ ready: ["Salut !"], gender: "m", cast: "jp" })).body.set).toBe("shared");
    const { castPath } = await import("@/lib/ai/eleven");
    const { castClips } = await import("@/lib/ai/tts-clips");
    files.add(await castPath("jp", castClips().find((c) => c.cast === "jp")!.text));
    expect((await post({ ready: ["Salut !"], gender: "m", cast: "jp" })).body.set).toBe("cast");
    const first = await post({ ...line, set: "cast" });
    const again = await post({ ...line, set: "cast" });
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("api.elevenlabs.io");
    expect([first.body.cached, again.body.cached, first.body.url === again.body.url]).toEqual([false, true, true]);
    expect((await post({ ready: [line.lines[0].text], gender: "m", cast: "jp" })).body.urls[0]).toBe(first.body.url);
  });
  it("used-up credits: no other voice slips into the session, and new sessions go back to the earlier recordings", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "k-test");
    answer = () => Response.json({ detail: { status: "quota_exceeded" } }, { status: 401 });
    const r = await post({ ...line, set: "cast" });
    expect(r).toEqual({ status: 503, body: { error: "tts_unavailable" } });
    expect(asked.every((u) => u.includes("elevenlabs"))).toBe(true);
    expect((await post({ ready: ["Salut !"], gender: "m", cast: "jp" })).body.set).toBe("shared");
    expect((await post({ ready: ["Salut !"], gender: "m", cast: "jp", set: "cast" })).body.set).toBe("cast");
  });
  it("a whole session switches to the character's voice only once its sentences are recorded", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "k-test");
    const { castPath } = await import("@/lib/ai/eleven");
    const list = Array.from({ length: 10 }, (_, i) => `Phrase numéro ${i}.`);
    expect((await post({ ready: list, gender: "m", cast: "jp" })).body.set).toBe("shared");
    for (const t of list.slice(1)) files.add(await castPath("jp", t));
    expect((await post({ ready: list, gender: "m", cast: "jp" })).body.set).toBe("cast");
  });
});
