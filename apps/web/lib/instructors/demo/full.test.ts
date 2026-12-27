import { beforeEach, expect, it, vi } from "vitest";

/** A browser that runs out of space must say so and keep the last saved version. */
beforeEach(() => vi.resetModules());
it("reports a full browser instead of losing the change", async () => {
  const box = new Map<string, string>();
  let full = false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => box.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      box.set(k, v);
    },
    removeItem: (k: string) => box.delete(k),
  });
  const { change, get } = await import("./store");
  change((s) => void (s.instructors[0].city = "Laval"));
  full = true;
  expect(() => change((s) => void (s.instructors[0].city = "Gatineau"))).toThrow("storage_full");
  expect(get().instructors[0].city).toBe("Laval");
  vi.unstubAllGlobals();
});
