"use client";

/** Start page of the instructor test site (team only, English): pick who you are, then follow the journey step by step. */
import { ExternalLink, GraduationCap, ShieldCheck, UserRound } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { demoKey } from "@/lib/instructors/demo/store";

const CAMILLE = "00000000-0000-4000-8000-000000000001";
export const TEACH_LINK = `/teach/dashboard#k=${demoKey(CAMILLE)}`;

const ROLES = [
  { href: "/app/instructors", icon: UserRound, who: "I’m a learner", what: "Browse instructors, open a profile, chat, pay for a session, join it, leave a review.", tid: "role-learner" },
  { href: TEACH_LINK, icon: GraduationCap, who: "I’m an instructor", what: "Camille’s dashboard: answer learners, offer a session with a price and a Meet link, share notes, see earnings.", tid: "role-instructor" },
  { href: "/admin/instructors", icon: ShieldCheck, who: "I’m the Parlé 7 team", what: "Approve applications, publish profiles, set the commission, settle problems, pay instructors.", tid: "role-team" },
];
const STEPS: { who: string; title: string; what: string; href: string }[] = [
  { who: "Instructor", title: "Apply to teach", what: "Fill in the public form. Use an invented e-mail; nothing is sent.", href: "/teach#apply" },
  { who: "Team", title: "Approve and publish", what: "Applications, approve, create the profile, add a photo and a price, publish. Learners see it at once.", href: "/admin/instructors?tab=applications" },
  { who: "Learner", title: "Open Camille’s profile and book a demo", what: "Look at services, prices and reviews, ask a question, then pick a demo time. Or send a message: try slipping a phone number into it, in digits or in words. The other side only ever sees dots.", href: "/app/instructors/camille-sample" },
  { who: "Instructor", title: "Confirm the demo, then offer a session", what: "Open the conversation, paste a Google Meet link to confirm the demo, reply, schedule a session with a price and a Google Meet link, share a note.", href: TEACH_LINK },
  { who: "Learner", title: "Pay to confirm", what: "The Meet link stays hidden until it’s paid. Try a declined card too.", href: "/app/instructors/messages" },
  { who: "Learner", title: "Join, then say how it went", what: "Use the Test tab to jump to the start, then to the end. Confirm it, or report a problem, then leave a review.", href: "/app/instructors/messages" },
  { who: "Team", title: "Commission and payouts", what: "See what Parlé 7 kept, settle a problem, pay the instructor.", href: "/admin/instructors?tab=payments" },
];

export function DemoHub() {
  return (
    <main className="min-h-dvh bg-light px-5 py-8 text-navy sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Logo />
        <h1 className="mt-8 text-[32px] font-bold leading-tight sm:text-[42px]">Try the instructor feature from every side</h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-slate-ink">
          This is a separate test site. The people are invented, no card is charged, no e-mail goes out, and nothing here reaches the real Parlé 7. Everything you do stays in this browser.
        </p>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {ROLES.map((r, i) => (
            <a key={r.who} href={r.href} data-testid={r.tid} className={`group rounded-[24px] p-5 transition-transform hover:-translate-y-0.5 ${i === 0 ? "bg-ink-900 text-white" : "bg-white"}`}>
              <r.icon size={26} aria-hidden />
              <span className="mt-4 block text-[20px] font-bold">{r.who}</span>
              <span className={`mt-1.5 block text-[14px] leading-relaxed ${i === 0 ? "text-white/80" : "text-slate-ink"}`}>{r.what}</span>
            </a>
          ))}
        </div>
        <h2 className="mt-12 text-[24px] font-bold">The whole journey, in order</h2>
        <p className="mt-1.5 text-[14.5px] text-slate-ink">Open the learner and the instructor in two windows of the same browser and watch the messages arrive on both sides.</p>
        <ol className="mt-5 overflow-hidden rounded-[24px] bg-white">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t border-navy/[0.07] first:border-t-0">
              <a href={s.href} target="_blank" rel="noreferrer" className="flex items-start gap-4 px-5 py-4 transition hover:bg-navy/[0.03]">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-maple text-[14px] font-bold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold">
                    {s.title} <span className="font-semibold text-slate-ink">({s.who.toLowerCase()})</span>
                  </span>
                  <span className="mt-0.5 block text-[14px] leading-relaxed text-slate-ink">{s.what}</span>
                </span>
                <ExternalLink size={16} className="mt-1.5 shrink-0 text-slate-ink" aria-label="Opens in a new tab" />
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-5 pb-20 text-[14px] text-slate-ink">
          The red <b className="text-navy">Test</b> tab at the right edge of every screen switches person, moves a session in time and starts over. Only the instructor pages are here; other menu items bring you back to them.
        </p>
      </div>
    </main>
  );
}
