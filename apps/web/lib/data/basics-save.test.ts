import { beforeEach, describe, expect, it, vi } from "vitest";

/** A finished lesson must reach the server even when the connection drops at that moment. */
const calls: { fn: string; p?: { ref?: string } }[] = [];
let offline = false;
const saved: Record<string, { correct: number; total: number; at: string }> = {};
vi.mock("@/lib/supabase/client", () => ({
  supabaseConfigured: () => true,
  supabase: () => ({
    rpc: async (fn: string, args?: { p?: { ref: string; correct: number; total: number } }) => {
      calls.push({ fn, p: args?.p });
      if (offline) return { data: null, error: { code: "", message: "Failed to fetch" } };
      if (fn === "practice_record" && args?.p) saved[args.p.ref.split(":")[1]] = { correct: args.p.correct, total: args.p.total, at: "2026-12-24T10:00:00Z" };
      return { data: fn === "basics_progress" ? { ...saved } : null, error: null };
    },
    auth: { getSession: async () => ({ data: { session: null }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), upsert: async () => ({ error: null }) }),
  }),
}));

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; } });
});

describe("saving a lesson", () => {
  it("keeps it when offline, sends it once when the connection is back", async () => {
    const { supabaseSource } = await import("./supabase");
    offline = true;
    const r = await supabaseSource.completeLesson("u1l1", { correct: 20, total: 22, seconds: 200 });
    expect(r.progress.done.u1l1).toBeTruthy(); // the learner goes on
    expect(saved.u1l1).toBeUndefined();
    const pending = JSON.parse(store.get("n7.mock.basicsPending") ?? "[]");
    expect(pending).toHaveLength(1);
    offline = false;
    calls.length = 0;
    await supabaseSource.getCourseProgress();
    expect(saved.u1l1).toMatchObject({ correct: 20, total: 22 });
    expect(calls.filter((c) => c.fn === "practice_record").map((c) => c.p?.ref)).toEqual([pending[0].ref]);
    expect(JSON.parse(store.get("n7.mock.basicsPending")!)).toEqual([]);
    calls.length = 0;
    await supabaseSource.getCourseProgress();
    expect(calls.filter((c) => c.fn === "practice_record")).toHaveLength(0);
  }, 20000);
});
