import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The real client code against each way the check can fail, and completion records. */
const refs: string[] = [];
let offline = false;
const session = { user: { id: "u1", email: "x@example.com" }, access_token: "t", expires_at: 9e9 };
vi.mock("@/lib/supabase/client", () => ({
  supabaseConfigured: () => true,
  supabase: () => ({
    rpc: async (fn: string, a?: { p?: { ref: string } }) => {
      if (offline) return { data: null, error: { code: "", message: "Failed to fetch" } };
      if (fn === "practice_record" && a?.p) refs.push(a.p.ref);
      return { data: null, error: null };
    },
    auth: { getSession: async () => ({ data: { session }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ like: () => ({ limit: async () => (offline ? { data: null, error: {} } : { data: refs.map((ref) => ({ ref })), error: null }) }) }) }) }) }),
  }),
}));

const store = new Map<string, string>();
let answer: (signal: AbortSignal) => Promise<Response>;
let sent: FormData[] = [];
beforeEach(() => {
  store.clear();
  sent = [];
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; } });
  vi.stubGlobal("fetch", async (url: string, o?: RequestInit) => {
    if (url === "/api/ai/status") return Response.json({ configured: true });
    sent.push(o!.body as FormData);
    return answer(o!.signal!);
  });
});
afterEach(() => void vi.useRealTimers());

const wav = new Blob([new Uint8Array(4000)], { type: "audio/wav" });
const ask = async (signal?: AbortSignal) => (await import("./supabase")).supabaseSource.checkPronunciation({ sentence: "Bonjour !", audio: wav, wav, signal });
const hang = (s: AbortSignal) => new Promise<Response>((_, no) => (s.aborted ? no(new Error("aborted")) : s.addEventListener("abort", () => no(new Error("aborted")))));

describe("checking a sentence", () => {
  it("sends the recording and the exact sentence", async () => {
    const score = { provider: "ai", words: [], text: "" };
    answer = async () => Response.json(score);
    expect(await ask()).toEqual({ ok: true, score });
    expect(sent[0].get("sentence")).toBe("Bonjour !");
    expect(sent[0].get("wav")).toBeTruthy();
  }, 20000);
  it.each([[429, "daily_limit"], [402, "no_access"], [503, "failed"], [401, "failed"], [413, "failed"]])("HTTP %i → %s", async (status, reason) => {
    answer = async () => Response.json({ error: "x" }, { status });
    expect(await ask()).toEqual({ ok: false, reason });
  });
  it("lost connection → offline; unusable answer → failed; tiny recording → never sent", async () => {
    answer = async () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await ask()).toEqual({ ok: false, reason: "offline" });
    answer = async () => Response.json({ nope: 1 });
    expect(await ask()).toEqual({ ok: false, reason: "failed" });
    sent = [];
    const { supabaseSource } = await import("./supabase");
    expect(await supabaseSource.checkPronunciation({ sentence: "Bonjour !", audio: new Blob(["x"]), wav: null })).toEqual({ ok: false, reason: "too_short" });
    expect(sent).toHaveLength(0);
  });
  it("no answer → timeout; the learner moving on cancels the request", async () => {
    answer = hang;
    vi.useFakeTimers();
    const p = ask();
    await vi.advanceTimersByTimeAsync(26_000);
    expect(await p).toEqual({ ok: false, reason: "timeout" });
    vi.useRealTimers();
    const c = new AbortController();
    const q = ask(c.signal);
    c.abort();
    expect((await q).ok).toBe(false);
  });
});

describe("completing a lesson", () => {
  it("is saved without a score, and kept for later when offline", async () => {
    const { supabaseSource: s } = await import("./supabase");
    offline = true;
    await s.completeGuided("introduction", 200);
    expect(await s.getGuidedDone()).toEqual(["introduction"]);
    expect(refs).toEqual([]);
    offline = false;
    store.delete("n7.mock.guided"); // another device: only the server knows
    expect(await s.getGuidedDone()).toEqual(["introduction"]);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatch(/^guided:introduction:/);
  });
});
