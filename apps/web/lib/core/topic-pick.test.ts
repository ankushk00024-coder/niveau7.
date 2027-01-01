import { describe, expect, it } from "vitest";
import { pickFreshTopic } from "./topic-pick";
import { SEED_ITEMS } from "@/lib/writing/content";
import { SPEAKING_SCENARIOS } from "@/lib/speaking/content";

const full = (bp: string) => SEED_ITEMS.filter((i) => i.blueprint_id === bp && i.content.min_words == null && i.status === "live");

describe("topics don't come back while there are new ones", () => {
  for (const bp of ["TEF_EE_A", "TEF_EE_B", "TCF_EE_T1", "TCF_EE_T2", "TCF_EE_T3"])
    for (const level of [3, 5, 7, 9])
      it(`${bp} at NCLC ${level}: every suitable topic once before a repeat`, () => {
        const list = full(bp);
        const fits = list.filter((i) => i.level_target <= level + 1);
        const ok = fits.length ? fits : [list[0]]; // a learner below every topic gets the easiest one
        const done: string[] = [];
        for (let k = 0; k < ok.length; k++) {
          const id = list[pickFreshTopic(list, level, done, { widen: true })].id;
          expect(done).not.toContain(id);
          done.unshift(id);
        }
        // all done: the one written longest ago comes back first
        expect(list[pickFreshTopic(list, level, done, { widen: true })].id).toBe(done[done.length - 1]);
      });

  it("opening the page never serves a much easier topic just because it is new", () => {
    const list = full("TEF_EE_B");
    const near = list.filter((i) => i.level_target >= 5 && i.level_target <= 8).map((i) => i.id);
    expect(near).toContain(list[pickFreshTopic(list, 7, near)].id);
  });

  it("starts close to the learner's level", () => {
    const list = full("TEF_EE_B");
    for (let k = 0; k < 30; k++) expect(Math.abs(list[pickFreshTopic(list, 7, [])].level_target - 7)).toBeLessThanOrEqual(2);
  });

  it("a practice exam keeps the level that was chosen, and still prefers a new topic", () => {
    const list = full("TCF_EE_T3");
    expect(list[pickFreshTopic(list, 11.5, [], { nearest: true })].level_target).toBe(11.5);
    const first = list[pickFreshTopic(list, 7.5, [], { nearest: true })].id;
    const second = list[pickFreshTopic(list, 7.5, [first], { nearest: true })];
    expect(second.id).not.toBe(first);
    expect(Math.abs(second.level_target - 7.5)).toBeLessThanOrEqual(1);
  });

  it("never above the usual stretch, unless nothing easier exists", () => {
    const list = SPEAKING_SCENARIOS.filter((s) => s.blueprint_id === "TCF_EO_T3");
    const done = list.filter((s) => s.level_target <= 6).map((s) => s.id);
    expect(list[pickFreshTopic(list, 5, done)].level_target).toBeLessThanOrEqual(6);
    expect(pickFreshTopic([list[list.length - 1]], 2, [])).toBe(0);
    expect(pickFreshTopic([], 5, [])).toBe(0);
  });
});

it("still serves a topic when the level can't be read", () => {
  const list = [{ id: "a", level_target: 3 }, { id: "b", level_target: 6 }];
  for (const o of [{}, { nearest: true }, { widen: true }]) expect(pickFreshTopic(list, NaN, ["a"], o)).toBe(1);
});
