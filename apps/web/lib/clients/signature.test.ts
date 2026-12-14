import { describe, expect, it } from "vitest";
import { generateSigner, signFor, verifySig } from "./signature";

describe("signed stats requests", () => {
  it("accepts our signature for the right host and time only", async () => {
    const k = await generateSigner();
    const now = Date.parse("2026-12-14T12:00:00Z");
    const h = await signFor("https://client-a.ca/api/platform/stats", k.privateJwk, now);
    expect(await verifySig(h, "client-a.ca", k.publicJwk, now)).toBe(true);
    expect(await verifySig(h, "CLIENT-A.ca", k.publicJwk, now + 60_000)).toBe(true);
    // replayed against another client
    expect(await verifySig(h, "client-b.ca", k.publicJwk, now)).toBe(false);
    // too old / from the future
    expect(await verifySig(h, "client-a.ca", k.publicJwk, now + 6 * 60_000)).toBe(false);
    expect(await verifySig(h, "client-a.ca", k.publicJwk, now - 6 * 60_000)).toBe(false);
    // someone else's key
    const other = await generateSigner();
    expect(await verifySig(h, "client-a.ca", other.publicJwk, now)).toBe(false);
    // tampered or junk
    expect(await verifySig(h.slice(0, -2) + "AA", "client-a.ca", k.publicJwk, now)).toBe(false);
    expect(await verifySig("hello", "client-a.ca", k.publicJwk, now)).toBe(false);
  });
});
