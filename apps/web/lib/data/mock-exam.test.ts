import { beforeAll, describe, expect, it, vi } from "vitest";

// a tiny localStorage for the in-browser data layer
beforeAll(() => {
  const m = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  localStorage.setItem("n7.mock.session", JSON.stringify({ userId: "u1", email: "t@example.test" }));
});

vi.mock("@/lib/data/store", async (orig) => ({ ...(await orig<typeof import("@/lib/data/store")>()), wait: () => Promise.resolve() }));

describe("practice exam data flow", () => {
  it("a progressive section opens with a few questions, grows with AI batches and tops up from the bank", async () => {
    const { mcqMock, attachMockAi } = await import("./mock-mcq");
    const m = await mcqMock.createMock({ exam: "TCF_CANADA", kind: "full", level: 7.5 });
    expect(m.sections.map((s) => s.blueprint_id ?? s.skill)).toEqual(["listening", "reading", "TCF_EE_T1", "TCF_EE_T2", "TCF_EE_T3", "TCF_EO_T1", "TCF_EO_T2", "TCF_EO_T3"]);
    const started = await mcqMock.startMockSection(m.id, 1, { progressive: true });
    const setId = started.sections[1].ref_id!;
    let set = (await mcqMock.getMcqSet(setId))!;
    expect(set.size).toBe(39);
    expect(set.fixed_items!.length).toBeGreaterThan(0);
    expect(set.fixed_items!.length).toBeLessThanOrEqual(6);
    // an AI batch lands while the learner works: it joins the running set
    const stim = { id: "ai-s1", skill: "reading" as const, kind: "article" as const, title: "T", theme: "work", accent: null, level: 7.5, text: "x".repeat(200), glossary: [] };
    const items = [0, 1, 2].map((k) => ({ id: `ai-i${k}`, stimulus_id: "ai-s1", skill: "reading" as const, level_target: 7.5, qtype: "detail" as const, micro_skills: [], stem: "Q?", options: ["a", "b", "c", "d"], answer: 0, evidence: "x", status: "live" as const, source: "ai_generated" as const, irt_b: null, irt_n: 0, reviewed_by: null, reviewed_at: null, created_at: new Date().toISOString() }));
    const before = set.fixed_items!.length;
    attachMockAi(m.id, "reading", { stimuli: [stim], items });
    set = (await mcqMock.getMcqSet(setId))!;
    expect(set.fixed_items!.length).toBe(before + 3);
    // answer everything: the bank keeps the section going to the exam length (never stuck waiting for the AI)
    let guard = 0;
    while (!set.finished_at && guard++ < 60) set = (await mcqMock.answerMcq(setId, { itemId: set.current_item_id!, selected: 0, ms: 1000, plays: 1 })).set;
    expect(set.finished_at).toBeTruthy();
    expect(set.responses.length).toBeGreaterThan(before + 3);
  });

  it("writing/speaking attempts submitted in a mock are scored without opening the attempt page", async () => {
    const { mcqMock } = await import("./mock-mcq");
    const { writingMock } = await import("./mock-writing");
    const m = await mcqMock.createMock({ exam: "TEF_CANADA", kind: "output", level: 5.5 });
    await mcqMock.startMockSection(m.id, 0);
    const item = (await writingMock.listItems({ blueprintId: "TEF_EE_A", status: "live" }))[0];
    const realNow = Date.now;
    await writingMock.submitWriting({ itemId: item.id, blueprintId: "TEF_EE_A", text: "Le matin, les bénévoles ont trouvé un vieux coffre. ".repeat(10), durationMs: 600_000, context: "mock", mockId: m.id });
    let got = (await mcqMock.getMock(m.id))!;
    expect(got.sections[0].status).toBe("submitted");
    // 70 s later (past the scoring window, AI included) the section is scored just by reading the mock
    Date.now = () => realNow() + 70_000;
    try {
      got = (await mcqMock.getMock(m.id))!;
    } finally {
      Date.now = realNow;
    }
    expect(got.sections[0].status).toBe("done");
    expect(got.sections[0].nclc).not.toBeNull();
  });
});
