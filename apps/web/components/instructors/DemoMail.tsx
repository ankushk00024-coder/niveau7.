"use client";

/** Test site only: every e-mail the real site would have sent, drawn with the real template. Nothing is ever sent. */
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { render } from "@/lib/email/templates";
import { demoMail } from "@/lib/instructors/demo/account";
import type { DemoMail as Mail } from "@/lib/instructors/demo/seed";
import { onDemoChange } from "@/lib/instructors/demo/store";
import { fmtWhen } from "./bits";

export function DemoMail() {
  const [all, setAll] = useState<Mail[]>([]);
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const load = () => setAll([...demoMail()]);
    load();
    return onDemoChange(load);
  }, []);
  const m = all.find((x) => x.id === id) ?? all[0];
  const html = m && render("instructor_account", { locale: m.locale, appUrl: window.location.origin, name: m.name, block: m.block }).html.replace(/<head>/i, '<head><base target="_top">');
  return (
    <main className="min-h-dvh bg-light px-4 py-6 text-navy sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <a href="/instructor-test" className="text-[15px] font-semibold text-slate-ink hover:text-navy">Back to the start page</a>
        <h1 className="mt-3 text-[30px] font-bold leading-tight sm:text-[38px]">Test mailbox</h1>
        <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-slate-ink">Every e-mail the real site would send, to teachers and to the team. Nothing leaves this browser. The buttons inside the e-mails work.</p>
        {!m ? (
          <p className="mt-8 rounded-[24px] bg-white p-6 text-[16px]">No e-mail yet. Approve an application in the team’s page and the first one arrives here.</p>
        ) : (
          <div className="mt-6 grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
            <ul className="max-h-[40dvh] overflow-y-auto rounded-[24px] bg-white p-1.5 lg:max-h-[80dvh]" data-testid="mail-list">
              {all.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => setId(x.id)} aria-current={x.id === m.id ? "true" : undefined} className={cn("w-full rounded-[18px] px-4 py-3 text-left", x.id === m.id ? "bg-ink-900 text-white" : "hover:bg-light")} data-testid="mail-row">
                    <span className="block text-[15px] font-bold leading-snug">{x.block.subject}</span>
                    <span className="mt-0.5 block truncate text-[13px] opacity-80">To {x.to}, {fmtWhen(x.at, "en", false)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <iframe title={m.block.subject} srcDoc={html} sandbox="allow-top-navigation-by-user-activation" className="h-[70dvh] w-full rounded-[24px] bg-white lg:h-[80dvh]" data-testid="mail-body" />
          </div>
        )}
      </div>
    </main>
  );
}
