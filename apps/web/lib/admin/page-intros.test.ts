import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { introFor, PAGE_INTROS } from "./page-intros";

const ADMIN = join(__dirname, "..", "..", "app", "(site)", "admin");

describe("admin page intros", () => {
  it("every admin page has a plain-English intro", () => {
    // route folders only; a dynamic segment like [...missing] (redirect to the overview) isn't a page of its own
    const pages = readdirSync(ADMIN).filter((d) => statSync(join(ADMIN, d)).isDirectory() && !d.startsWith("["));
    const missing = ["/admin", ...pages.map((d) => `/admin/${d}`)].filter((p) => !PAGE_INTROS[p]);
    expect(missing).toEqual([]);
  });
  it("each intro has a sentence and at most four points, in English", () => {
    for (const [k, v] of Object.entries(PAGE_INTROS)) {
      expect(v.about.length, k).toBeGreaterThan(40);
      expect(v.points.length, k).toBeLessThanOrEqual(4);
      expect(v.about + v.points.join(" "), k).not.toMatch(/\b(le|la|les|des|vous|est)\b/);
    }
  });
  it("sub-pages use their parent's intro", () => {
    expect(introFor("/admin/users/123")?.title).toBe("Users");
    expect(introFor("/admin/")?.title).toBe("Overview");
  });
});
