import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** 24 Dec: asking storage for 1,134 files one by one every 15 minutes overloaded the database; now the list is read in pages. */
describe("which recordings exist", () => {
  const names = Array.from({ length: 2300 }, (_, i) => `f${String(i).padStart(4, "0")}.wav`);
  let calls: { method: string; url: string }[] = [];
  let listWorks = true;
  beforeEach(() => {
    calls = [];
    listWorks = true;
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test");
    vi.stubEnv("SUPABASE_SECRET_KEY", "k");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ method: init.method ?? "GET", url });
      if (init.method === "HEAD") return new Response(null, { status: names.includes(url.split("/").pop()!) ? 200 : 400 });
      if (url.includes("/object/list/")) {
        if (!listWorks) return new Response("no", { status: 500 });
        const b = JSON.parse(String(init.body));
        return Response.json(names.slice(b.offset, b.offset + b.limit).map((name) => ({ name })));
      }
      return new Response("{}", { status: 200 });
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const all = names.map((n) => `clips/${n}`);

  it("reads the list in pages instead of one request per file", async () => {
    const { clipsThere } = await import("./tts-store");
    const there = await clipsThere([...all, "clips/new.wav"]);
    expect(there.size).toBe(2300);
    expect(there.has("clips/new.wav")).toBe(false);
    expect(calls.length).toBe(3);
  });
  it("shares one reading between requests at the same moment and remembers it", async () => {
    const { clipsThere } = await import("./tts-store");
    await Promise.all([clipsThere(all), clipsThere(all), clipsThere(["clips/new.wav"])]);
    await clipsThere(all);
    await clipsThere(["clips/new.wav"]);
    expect(calls.length).toBe(3);
  });
  it("looks again for a missing file later, and at once when asked for a fresh list", async () => {
    const { clipsThere } = await import("./tts-store");
    await clipsThere(["clips/new.wav"]);
    names.push("new.wav");
    try {
      expect((await clipsThere(["clips/new.wav"])).size).toBe(0);
      expect((await clipsThere(["clips/new.wav"], true)).size).toBe(1);
      vi.advanceTimersByTime(3 * 60_000);
      expect((await clipsThere(["clips/new.wav"])).size).toBe(1);
    } finally {
      names.pop();
    }
  });
  it("knows a file it has just saved", async () => {
    const { clipsThere, saveClip } = await import("./tts-store");
    await clipsThere(["clips/mine.wav"]);
    await saveClip("clips/mine.wav", new Uint8Array(4));
    expect((await clipsThere(["clips/mine.wav"])).has("clips/mine.wav")).toBe(true);
  });
  it("falls back to asking for each file, a few at a time, when the list can't be read", async () => {
    listWorks = false;
    const { clipsThere } = await import("./tts-store");
    expect((await clipsThere([all[0], all[1], "clips/new.wav"])).size).toBe(2);
  });
});
