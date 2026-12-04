import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Project rules from CLAUDE.md / PRD §16, enforced as tests. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|jsx?)$/.test(f) ? [p] : [];
  });
}
const ROOT = join(__dirname, "..", "..");
const screens = [...files(join(ROOT, "app")), ...files(join(ROOT, "components"))];

describe("architecture rules", () => {
  it("screens never call Supabase or the mock directly — only data.* from lib/data", () => {
    const bad = screens.filter((f) => /from\s+["'](@supabase\/|@\/lib\/data\/mock)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("no secrets or service keys in client code", () => {
    const bad = screens.filter((f) => /(service_role|SUPABASE_SERVICE|sk_live_|sk_test_|BEGIN PRIVATE KEY)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("page files only export their default component (Next.js page contract)", () => {
    const pages = screens.filter((f) => /[/\\]page\.tsx$/.test(f));
    // besides the default component, Next.js only accepts its own page exports (metadata + route segment config)
    const allowed = /^export (?:default|const (?:metadata|dynamic|dynamicParams|revalidate|generateStaticParams)\b|(?:async )?function generate(?:Metadata|StaticParams)\b)/;
    const bad = pages.filter((f) => readFileSync(f, "utf8").split("\n").some((l) => /^export /.test(l) && !allowed.test(l)));
    expect(bad).toEqual([]);
  });
  it("the server code uses Web-standard APIs only (Cloudflare-compatible)", () => {
    const routes = files(join(ROOT, "app")).filter((f) => /route\.tsx?$/.test(f));
    const bad = routes.filter((f) => /from\s+["'](node:|fs|path|child_process|crypto)["']/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
