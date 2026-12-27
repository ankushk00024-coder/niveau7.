import { describe, expect, it } from "vitest";
import { homeCard } from "./home-card";
import type { InstructorCard } from "./shared";

const teacher = (preview = false) => ({ id: "1", name: "A", preview }) as InstructorCard;
const now = 1_800_000_000_000;
const DAY = 86_400_000;

describe("teachers card on Home", () => {
  it("says coming soon, also to people on the list until they close it", () => {
    expect(homeCard({ live: [], interested: false, unread: 0 }, null, now)).toEqual({ kind: "soon", asked: false });
    expect(homeCard({ live: [], interested: true, unread: 0 }, null, now)).toEqual({ kind: "soon", asked: true });
    expect(homeCard({ live: [], interested: true, unread: 0 }, `soon:${now - 30 * DAY}`, now)).toBeNull();
  });
  it("shows the teachers once one is live, also to people on the list, never a draft", () => {
    expect(homeCard({ live: [teacher()], interested: true, unread: 0 }, null, now)?.kind).toBe("live");
    expect(homeCard({ live: [teacher(true)], interested: false, unread: 0 }, null, now)?.kind).toBe("soon");
  });
  it("stays closed for a week, but closing coming soon never hides the launch", () => {
    const soon = { live: [], interested: false, unread: 0 };
    expect(homeCard(soon, `soon:${now - 6 * DAY}`, now)).toBeNull();
    expect(homeCard(soon, `soon:${now - 8 * DAY}`, now)?.kind).toBe("soon");
    expect(homeCard({ ...soon, live: [teacher()] }, `soon:${now - DAY}`, now)?.kind).toBe("live");
    expect(homeCard(soon, "rubbish", now)?.kind).toBe("soon");
  });
});
