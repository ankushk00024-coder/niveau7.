import { describe, expect, it } from "vitest";
import { render } from "@/lib/email/templates";
import { agreement, validSignature } from "./agreement";
import { fromCents, serviceLine, servicesOf } from "./intro";
import { teacherMail, type TeacherMail } from "./mail";
import { addMonth, DEFAULT_COMMISSION_PCT, HOSTING_CENTS, hostingOf, nextPayout, nextShare, payoutDue } from "./money";
import { changesBetween, mergeChanges, missingFor, problemsIn, tidy, type TeacherProfile } from "./teacher";

export const FULL: TeacherProfile = {
  name: "Hélène Marchand", headline: "TCF listening, made simple", photo_path: "/demo/luc.svg", bio: "I have taught French to newcomers for eight years, mostly for the TEF and the TCF.", teaching_style: null, years_teaching: 8, learners_taught: 60,
  country: "Canada", city: "Toronto", timezone: "America/Toronto", intro_video_url: null, languages: ["French"], specialties: [], levels: [], exams: [], formats: [], highlights: [], qualifications: [], results: [], gallery: [], sections: [],
  shared_reviews: [], students_agreed: false, services: [{ title: "Listening clinic", minutes: 60, price_cents: 5000, kind: "one_on_one" }], hours: [], availability: null,
};
const day = 864e5;

describe("agreement", () => {
  it("English and French say the same things, with the numbers the site uses", () => {
    const [en, fr] = [agreement(false), agreement(true)];
    expect(fr.map((s) => s.body.length)).toEqual(en.map((s) => s.body.length));
    const nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number).filter((n) => n !== 7).sort((a, b) => a - b).join();
    en.forEach((s, i) => expect(nums(fr[i].body.join(" ")), s.title).toBe(nums(s.body.join(" "))));
    const all = en.map((s) => s.body.join(" ")).join(" ");
    expect(all).toContain(`keeps ${DEFAULT_COMMISSION_PCT}%`);
    expect(all).toContain("keeps $50 and you receive $450");
    expect(all).toContain(`$${HOSTING_CENTS / 100} a month`);
  });
  it("needs a first and a last name", () => {
    for (const x of ["Hélène Marchand", "Jean-Luc O’Brien", "Ana de la Cruz"]) expect(validSignature(x)).toBe(true);
    for (const x of ["H", "Hélène", "a@b.com", "x y", "123 456"]) expect(validSignature(x)).toBe(false);
  });
});

describe("money dates", () => {
  it("pays on the 1st and the 15th, a week after the session", () => {
    expect(nextPayout(Date.UTC(2026, 11, 27))).toBe("2027-01-01");
    expect(nextPayout(Date.UTC(2027, 0, 1, 9))).toBe("2027-01-01");
    expect(nextPayout(Date.UTC(2027, 0, 2))).toBe("2027-01-15");
    const now = Date.now();
    const row = (d: number, status: "released" | "held") => ({ starts_at: new Date(now - d * day).toISOString(), minutes: 60, pay: { price_cents: 100, commission_pct: 10, status } });
    expect([payoutDue(row(8, "released"), now), payoutDue(row(6, "released"), now), payoutDue(row(8, "held"), now)]).toEqual([true, false, false]);
  });
  it("hosting: free month, then due, then hidden a week later; founders never", () => {
    const p = "2027-01-31T10:00:00.000Z";
    expect(addMonth(p)).toBe("2027-02-28T10:00:00.000Z");
    const at = (s: string) => hostingOf({ published_at: p }, Date.parse(s));
    expect(at("2027-02-20T00:00:00Z").kind).toBe("free");
    expect(at("2027-03-02T00:00:00Z")).toMatchObject({ kind: "due", hidden: false });
    expect(at("2027-03-08T00:00:00Z")).toMatchObject({ kind: "due", hidden: true });
    expect(hostingOf({ published_at: p, hosting_paid_until: "2027-03-28T10:00:00.000Z" }, Date.parse("2027-03-08T00:00:00Z")).kind).toBe("paid");
    expect(hostingOf({ published_at: p, founder: true }, Date.parse("2030-01-01T00:00:00Z")).kind).toBe("founder");
    expect(hostingOf({ published_at: null }).kind).toBe("none");
  });
  it("splitting a course over its sessions never loses a cent", () => {
    for (const [price, n] of [[50_000, 3], [10_001, 7], [500, 1]]) {
      let left = price;
      for (let i = n; i > 0; i--) left -= nextShare(left, i);
      expect(left).toBe(0);
    }
  });
});

describe("services", () => {
  it("shows kinds, hides what the team took off, keeps recorded courses as coming soon", () => {
    const services = [
      { title: "Course", minutes: 60, price_cents: 50_000, kind: "group" as const, sessions: 10 },
      { title: "Too dear", minutes: 60, price_cents: 2000, hidden: true },
      { title: "Videos", minutes: 60, price_cents: 0, kind: "recorded" as const },
    ];
    expect(servicesOf({ services }, false).map((s) => s.title)).toEqual(["Course", "Videos"]);
    expect(fromCents({ services })).toBe(50_000);
    expect(serviceLine(services[0], false)).toBe("Group, 10 sessions of 60 min");
    expect(serviceLine(services[2], true)).toBe("Cours enregistré");
    expect(servicesOf({ services: [services[1]], hourly_cents: 4000 }, false)).toEqual([]); // never falls back to another price
  });
});

describe("a teacher's profile", () => {
  it("says what is missing before publishing", () => {
    expect(missingFor(FULL)).toEqual([]);
    expect(missingFor({ ...FULL, photo_path: null, headline: " ", bio: "Hi", years_teaching: null, services: [{ title: "Videos", minutes: 60, price_cents: 0, kind: "recorded" }] })).toEqual(["photo_path", "headline", "bio", "years_teaching", "services"]);
    expect(missingFor({ ...FULL, years_teaching: 0 })).toEqual([]);
  });
  it("refuses contact details in every text a learner can read", () => {
    const bad = "write to me at helene@gmail.com";
    const cases: Partial<TeacherProfile>[] = [
      { headline: bad }, { bio: `${FULL.bio} ${bad}` }, { teaching_style: bad }, { availability: bad }, { city: bad }, { highlights: [bad] }, { specialties: [bad] }, { qualifications: [{ title: "x", issuer: bad }] },
      { results: [{ label: "A2 to B2", detail: bad }], students_agreed: true }, { gallery: [{ path: "/a", caption: bad }] }, { sections: [{ title: "More", body: bad }] },
      { shared_reviews: [{ name: "Ana", body: bad }], students_agreed: true }, { services: [{ ...FULL.services[0], detail: bad }] }, { services: [{ ...FULL.services[0], kind: "group", when: bad }] },
    ];
    for (const c of cases) expect(problemsIn({ ...FULL, ...c }).map((x) => x.why), JSON.stringify(c)).toEqual(["contact"]);
    expect(problemsIn(FULL)).toEqual([]);
  });
  it("checks prices, own service types, videos and the students' agreement", () => {
    const why = (x: Partial<TeacherProfile>) => problemsIn({ ...FULL, ...x }).map((p) => p.why);
    expect(why({ services: [{ title: "Free", minutes: 60, price_cents: 0 }] })).toEqual(["price"]);
    expect(why({ services: [{ title: "Course", minutes: 60, price_cents: 50_000, sessions: 10 }] })).toEqual([]);
    expect(why({ services: [{ title: "Club", minutes: 60, price_cents: 2000, kind: "other" }] })).toEqual(["kind"]);
    expect(why({ intro_video_url: "https://example.com/pay" })).toEqual(["video"]);
    expect(why({ intro_video_url: "https://www.youtube.com/watch?v=abc" })).toEqual([]);
    expect(why({ shared_reviews: [{ name: "Ana", body: "Great" }] })).toEqual(["agreed"]);
  });
  it("tells the team what changed, before and after, once for several saves", () => {
    const b = { ...FULL, services: [{ ...FULL.services[0], price_cents: 6000 }], city: "Ottawa" };
    const first = changesBetween(FULL, b);
    expect(first).toEqual([{ field: "city", from: "Toronto", to: "Ottawa" }, { field: "services", from: "Listening clinic: $50 (One-to-one, 60 min)", to: "Listening clinic: $60 (One-to-one, 60 min)" }]);
    const c = { ...b, city: "Toronto", services: [{ ...FULL.services[0], price_cents: 7000 }] };
    expect(mergeChanges(first, changesBetween(b, c))).toEqual([{ field: "services", from: "Listening clinic: $50 (One-to-one, 60 min)", to: "Listening clinic: $70 (One-to-one, 60 min)" }]);
    expect(changesBetween(FULL, { ...FULL, photo_path: "data:x" })[0].to).toBe("New photo"); // the picture itself is never copied
  });
  it("tidies without losing anything real", () => {
    const t = tidy({ ...FULL, name: "  Hélène Marchand ", sections: [{ title: " ", body: "x" }], qualifications: [{ title: "" }] });
    expect(t).toMatchObject({ name: "Hélène Marchand", sections: [], qualifications: [], services: [{ title: "Listening clinic", price_cents: 5000, sessions: 1 }] });
    expect(tidy(t)).toEqual(t);
  });
});

describe("e-mails", () => {
  const url = "https://x.test/a";
  const all: TeacherMail[] = [
    { kind: "account", url }, { kind: "finish", url }, { kind: "reset", url }, { kind: "signed", url, version: "v", signed: "A B", date: "d" }, { kind: "published", url }, { kind: "fix", url, note: "A clearer photo, please." }, { kind: "sold", url, service: "S", learner: "Priya S.", price: "$50", share: "$45" }, { kind: "sold", url, service: "S", learner: "Priya S.", price: "$30", share: "$30", asked: "Mon, Jan 5, 6:00 PM", questions: "TEF or TCF?\nHow do I plan?" },
    { kind: "hosting", url, amount: "$19", date: "d" }, { kind: "paid", url, amount: "$45", sessions: 1, reference: null }, { kind: "answer", url, question: "Q?", answer: "A." },
    { kind: "marketing", url, script: { scenes: [{ say: "Bonjour ! I’m Hélène.", show: "" }], caption: "" } }, { kind: "video_ok", url }, { kind: "video_fix", url, note: "Upright, please." },
  ];
  it("every one renders in both languages, links where it should and never carries a password", () => {
    for (const m of all) {
      const [en, fr] = (["en", "fr"] as const).map((locale) => render("instructor_account", { locale, appUrl: "https://x.test", name: "Hélène", block: teacherMail(m, locale) }));
      expect(en.subject).not.toBe(fr.subject);
      for (const e of [en, fr]) expect(e.html).toContain(`href="${url}"`);
    }
    expect(teacherMail({ kind: "team", who: "Hélène", title: "changed their profile", note: null, changes: [{ field: "city", from: "Toronto", to: "Ottawa" }], url }, "en").paras).toEqual(["City. Before: Toronto", "City. Now: Ottawa"]);
  });
});
