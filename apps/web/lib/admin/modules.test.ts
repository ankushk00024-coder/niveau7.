import { describe, expect, it } from "vitest";
import { moduleForPath, MODULES } from "./modules";

describe("module map", () => {
  it("maps learner routes to modules", () => {
    expect(moduleForPath("/app")).toBe("home");
    expect(moduleForPath("/app/write/TEF_EE_A")).toBe("writing");
    expect(moduleForPath("/app/attempts/x")).toBe("writing");
    expect(moduleForPath("/app/diagnostic/writing")).toBe("diagnostic");
    expect(moduleForPath("/app/speak/session/1")).toBe("speaking");
    expect(moduleForPath("/app/armour")).toBe("opinion");
    expect(moduleForPath("/app/shadow")).toBe("pronunciation");
    expect(moduleForPath("/app/sets/abc", "reading")).toBe("reading");
    expect(moduleForPath("/app/billing")).toBe("profile");
    expect(moduleForPath("/somewhere")).toBe("other");
  });
  it("only uses keys the database accepts", () => {
    for (const m of MODULES) expect(m).toMatch(/^[a-z_]{2,24}$/);
  });
});
