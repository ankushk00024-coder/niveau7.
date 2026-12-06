import { describe, expect, it } from "vitest";
import { EXAM_TASKS, MOCK_LEVELS } from "./full";
import { SEED_ITEMS } from "@/lib/writing/content";
import { SPEAKING_SCENARIOS } from "@/lib/speaking/content";

// every task of every paper has something within reach of the easiest (A1) and the hardest (C2) level
describe("practice exam tasks cover A1 → C2", () => {
  const pool = (bp: string) => [...SEED_ITEMS.filter((i) => i.blueprint_id === bp && i.status === "live"), ...SPEAKING_SCENARIOS.filter((s) => s.blueprint_id === bp)].map((x) => x.level_target);
  for (const exam of ["TEF_CANADA", "TCF_CANADA"] as const)
    for (const t of EXAM_TASKS[exam])
      it(`${t.blueprint} has easy and hard topics`, () => {
        const lv = pool(t.blueprint);
        expect(lv.length).toBeGreaterThan(2);
        expect(Math.min(...lv)).toBeLessThanOrEqual(MOCK_LEVELS[1].nclc); // A2 or easier
        expect(Math.max(...lv)).toBeGreaterThanOrEqual(MOCK_LEVELS[4].nclc); // C1 or harder
      });
});
