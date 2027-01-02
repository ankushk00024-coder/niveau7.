"use client";

/** Test site only: the "Test" tab at the right edge on every screen. Switch person, move a session in time, start over. */
import { useState } from "react";
import { usePathname } from "next/navigation";
import { FlaskConical, X } from "lucide-react";
import { demoTools, resetDemo } from "@/lib/instructors/demo/store";
import { TEACH_LINK } from "./DemoHub";

const LINKS = [
  { href: "/app/instructors", label: "Learner", on: "/app" },
  { href: TEACH_LINK, label: "Teacher (Camille)", on: "/teach/dashboard" },
  { href: "/teach/sign-in", label: "Teacher sign-in", on: "/teach/sign-in" },
  { href: "/admin/instructors", label: "Parlé 7 team", on: "/admin" },
  { href: "/teach", label: "Public page and form", on: "/teach" },
  { href: "/instructor-test/mail", label: "Mailbox (every e-mail)", on: "/instructor-test/mail" },
  { href: "/instructor-test", label: "Start page and steps", on: "/instructor-test" },
];

export default function DemoBar() {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const path = usePathname() ?? "";
  const here = LINKS.find((l) => path.startsWith(l.on))?.href;
  const tool = (fn: () => string | null, ok: (title: string) => string, none: string) => () => {
    const title = fn();
    if (!title) return setSaid(none);
    setSaid(ok(title));
    setTimeout(() => window.location.reload(), 900);
  };
  if (path.startsWith("/onboarding-test")) return null;
  const btn = "block w-full rounded-xl bg-light px-3 py-2.5 text-left text-[14px] font-semibold text-navy transition hover:bg-navy/[0.08]";
  return (
    <div className="fixed right-0 top-1/2 z-[60] -translate-y-1/2" lang="en">
      {open && (
        <div className="absolute right-10 top-1/2 max-h-[80dvh] -translate-y-1/2 w-[290px] overflow-y-auto rounded-[22px] border border-navy/10 bg-white p-4 shadow-[0_18px_50px_rgba(10,26,80,0.22)]" role="dialog" aria-label="Test tools" data-testid="demo-panel">
          <p className="text-[15px] font-bold text-navy">I am now</p>
          <div className="mt-2 grid gap-1.5">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={here === l.href ? "page" : undefined} className={here === l.href ? "block rounded-xl bg-ink-900 px-3 py-2.5 text-[14px] font-bold text-white" : btn}>
                {l.label}
              </a>
            ))}
          </div>
          <p className="mt-4 text-[15px] font-bold text-navy">Move a paid session in time</p>
          <div className="mt-2 grid gap-1.5">
            <button type="button" className={btn} data-testid="tool-start" onClick={tool(demoTools.start, (x) => `“${x}” now starts in 5 minutes`, "Pay for a session first")}>It starts in 5 minutes</button>
            <button type="button" className={btn} data-testid="tool-finish" onClick={tool(demoTools.finish, (x) => `“${x}” has just finished`, "Pay for a session first")}>It has just finished</button>
            <button type="button" className={btn} data-testid="tool-week" onClick={tool(demoTools.week, (x) => `A week passed since “${x}”: it can be paid out`, "Finish and confirm a session first")}>A week went by: ready to pay out</button>
            <button type="button" className={btn} data-testid="tool-48" onClick={tool(demoTools.skip48, (x) => `48 hours passed since “${x}”`, "Finish a session first")}>48 hours went by with no answer</button>
          </div>
          <p className="mt-4 text-[15px] font-bold text-navy">Reminders</p>
          <div className="mt-2 grid gap-1.5">
            <button type="button" className={btn} data-testid="tool-2d" onClick={tool(demoTools.twoDays, (x) => `Two days passed: ${x} gets a reminder`, "Approve a teacher first, and don’t send the profile")}>2 days, profile not finished</button>
            <button type="button" className={btn} data-testid="tool-hosting" onClick={tool(demoTools.hosting, (x) => `The monthly fee of ${x} moved on`, "Every published teacher is a founder. In the team’s page, untick Founder on one first")}>Monthly fee: soon due, then late</button>
          </div>
          {said && <p className="mt-2 text-[13px] font-semibold text-navy" role="status">{said}</p>}
          <button type="button" data-testid="tool-reset" onClick={() => { resetDemo(); window.location.reload(); }} className="mt-4 w-full rounded-xl px-3 py-2 text-[13.5px] font-bold text-maple underline underline-offset-4">
            Start over with fresh sample data
          </button>
        </div>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="demo-button" className="flex w-8 flex-col items-center gap-2 rounded-l-2xl bg-maple py-3.5 text-[13px] font-bold text-white shadow-[0_8px_24px_rgba(10,26,80,0.28)]">
        {open ? <X size={16} /> : <FlaskConical size={16} />} <span className="[writing-mode:vertical-rl]">Test</span>
      </button>
    </div>
  );
}
