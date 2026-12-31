"use client";

import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnDanger, btnGhost, btnPrimary, Card, CardHead, Dialog, ErrorBox, Field, inputCls, Segmented, Skeleton } from "@/components/admin/control/ui";
import { fmtMoney, fmtNum } from "@/lib/admin/format";
import type { AdminCampaigns } from "@/lib/admin/types";
import type { RenderedEmail } from "@/lib/email/templates";
import { photoUrl } from "@/lib/instructors/shared";

type Which = "new_year" | "remind" | "checkout" | "teachers";
const day = (d: string) => new Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const people = (n: number) => `${fmtNum(n)} ${n === 1 ? "learner" : "learners"}`;

/** Messages staff switch on: the New Year price, one reminder of the $11 price, one of an unfinished payment, and one teacher a day. */
export function Campaigns() {
  const { can } = useAdmin();
  const manage = can("premium.grant");
  const [d, setD] = useState<AdminCampaigns | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Which | null>(null);
  const [see, setSee] = useState<string | null>(null);
  const [mails, setMails] = useState("");
  const load = useCallback(() => {
    setErr(null);
    data.admin.campaigns().then((x) => { setD(x); setMails(String(x.teachers.emails)); }).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  const close = useCallback(() => { setAsk(null); setSee(null); }, []);
  async function save(p: Parameters<typeof data.admin.campaignsSet>[0]) {
    setBusy(true);
    setSaveErr(false);
    try {
      await data.admin.campaignsSet(p);
      setAsk(null);
      load();
    } catch {
      setSaveErr(true);
    } finally {
      setBusy(false);
    }
  }
  if (err) return <Card><CardHead title="Campaigns" /><div className="p-5"><ErrorBox code={err} onRetry={load} /></div></Card>;
  if (!d) return <Skeleton className="h-64" />;
  const m = (c: number) => fmtMoney(c, "cad");
  const { new_year: ny, remind: re, checkout: ch, teachers: te } = d;
  const mailOk = /^\d{1,4}$/.test(mails) && Number(mails) <= 5000;
  const rows: { k: Which; on: boolean; title: string; what: string; so: string; first: string | null }[] = [
    {
      k: "new_year", on: ny.on, title: `New Year price: ${m(ny.price)} a month`, first: "new_year_offer",
      what: `Every free learner who has never paid can take Premium for ${m(ny.price)} a month for ${ny.months} months, then ${m(d.full)}. Open ${day(ny.starts)} to ${day(ny.ends)}. New ${m(re.price)} offers wait until it is over.`,
      so: `${people(ny.waiting)} still to tell. ${fmtNum(ny.told)} told, ${fmtNum(ny.seen)} saw it in the app, ${fmtNum(ny.paid)} bought.`,
    },
    {
      k: "remind", on: re.on, title: `One reminder of the ${m(re.price)} price`, first: "thank_you_again",
      what: `Only for learners who got the ${m(re.price)} offer and haven’t used it. Their own end date stays the same.`,
      so: `${people(re.waiting)} still to remind. ${fmtNum(re.sent)} reminded, ${fmtNum(re.paid)} bought after it.`,
    },
    ...(ch
      ? [{
          k: "checkout" as const, on: ch.on, title: "One reminder of an unfinished payment", first: "checkout_left",
          what: "For free learners who opened the payment page in the last 30 days and didn’t pay. It says nothing was charged, asks if something stopped them and shows the plans, or their own $11 or New Year price. Once per person, ever, at least 2 hours after they left.",
          so: `${people(ch.waiting)} to remind now. ${fmtNum(ch.sent)} reminded, ${fmtNum(ch.paid)} bought after it.`,
        }]
      : []),
    {
      k: "teachers", on: te.on, title: "Meet a teacher, one a day", first: te.list[0] ? `t:${te.list[0].id}` : null,
      what: `From ${day(te.starts)}, one live teacher a day in the order below. New teachers join by themselves, from the day after they go live. Every learner gets it in the app and as a phone notification; e-mails go to the most active learners first. No prices are shown.`,
      so: te.list.length ? "" : "No live teacher yet.",
    },
  ];
  const cur = rows.find((r) => r.k === ask);
  return (
    <Card data-testid="campaigns">
      <CardHead title="Campaigns" sub="Nothing is sent until you switch it on. Messages go out between 10 am and 8 pm in each learner’s own time, once per person." />
      <ul className="divide-y divide-navy/[0.08]">
        {rows.map((r) => (
          <li key={r.k} className="p-4 sm:p-5" data-testid={`campaign-${r.k}`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-[16px] font-semibold text-navy">{r.title}</h3>
              <Badge tone={r.on ? "mint" : "slate"}>{r.on ? "On" : "Off"}</Badge>
            </div>
            <p className="mt-1.5 max-w-3xl text-[14px] leading-relaxed text-slate-ink">{r.what}</p>
            {r.so && <p className="mt-1.5 text-[14px] text-navy">{r.so}</p>}
            {r.k === "teachers" && te.list.length > 0 && (
              <>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {te.list.map((x) => (
                    <li key={x.id} className="flex items-center gap-3 rounded-xl bg-light px-3 py-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {photoUrl(x.photo_path) && <img src={photoUrl(x.photo_path)!} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" style={{ objectPosition: "50% 25%" }} />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-navy">{x.name}</p>
                        <p className="text-[12.5px] text-slate-ink">{x.day ? `${day(x.day)}: ${people(x.app)}, ${fmtNum(x.mailed)} by e-mail, ${fmtNum(x.opened)} opened in the app` : "Not announced yet"}</p>
                      </div>
                      <button type="button" className="inline-flex h-11 shrink-0 items-center rounded-lg px-2 text-[13px] font-semibold text-navy underline underline-offset-2" onClick={() => setSee(`t:${x.id}`)}>See e-mail</button>
                    </li>
                  ))}
                </ul>
                {manage && (
                  <form className="mt-3 flex max-w-lg items-start gap-2" onSubmit={(e) => { e.preventDefault(); void save({ teacher_emails: Number(mails) }); }}>
                    <div className="min-w-0 flex-1">
                      <Field label="E-mails for each teacher" htmlFor="teacher-emails" hint={`There are ${people(te.learners)}. Write 5000 for everyone.`}>
                        <input id="teacher-emails" inputMode="numeric" className={inputCls + " w-full"} value={mails} onChange={(e) => setMails(e.target.value.trim())} />
                      </Field>
                    </div>
                    <button className={btnGhost + " mt-7 !h-11"} disabled={busy || !mailOk || Number(mails) === te.emails}>Save</button>
                  </form>
                )}
              </>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {manage && (r.on
                ? <button type="button" className={btnDanger} disabled={busy} onClick={() => save({ [r.k]: false })} data-testid={`off-${r.k}`}>Switch off</button>
                : <button type="button" className={btnPrimary} onClick={() => setAsk(r.k)} data-testid={`on-${r.k}`}>Switch on</button>)}
              {r.first && r.k !== "teachers" && <button type="button" className={btnGhost + " !h-11"} onClick={() => setSee(r.first)}>See the message</button>}
            </div>
          </li>
        ))}
      </ul>
      {!d.address && <p className="m-4 rounded-xl bg-light px-4 py-3 text-[13.5px] text-navy">No postal address yet, so no e-mail goes out. Add it below, under the thank-you price.</p>}
      {saveErr && !ask && <p role="alert" className="px-5 pb-5 text-[14px] font-semibold text-maple">That didn’t save. Please try again.</p>}
      <Dialog open={!!cur} onClose={close} title={cur ? `Switch on: ${cur.title}?` : ""}>
        {cur && (
          <>
            <p className="text-[14.5px] leading-relaxed text-navy">
              {cur.k === "new_year" ? `About ${people(ny.waiting)} get the message from ${day(ny.starts)}: by e-mail, as a phone notification and in the app. The price shows on Home and Plans until the end of ${day(ny.ends)}.`
                : cur.k === "remind" ? `${people(re.waiting)} get one reminder of their ${m(re.price)} price over the next day.`
                : cur.k === "checkout" ? `${people(ch?.waiting ?? 0)} get one reminder over the next day, by e-mail, as a phone notification and in the app. After that, anyone who leaves the payment page gets it once.`
                : `From ${day(te.starts)}, one teacher a day goes to ${people(te.learners)} in the app and on their phone, and to ${fmtNum(Math.min(te.emails, te.learners))} of them by e-mail.`}
            </p>
            {saveErr && <p role="alert" className="mt-3 text-[14px] font-semibold text-maple">That didn’t save. Please try again.</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={btnGhost + " !h-11"} onClick={close}>Not now</button>
              <button type="button" className={btnPrimary} disabled={busy} onClick={() => save({ [cur.k]: true })} data-testid="campaign-confirm">Switch on</button>
            </div>
          </>
        )}
      </Dialog>
      <Dialog open={!!see} onClose={close} title="What learners get by e-mail" wide>{see && <Mail d={d} which={see} />}</Dialog>
    </Card>
  );
}

function Mail({ d, which }: { d: AdminCampaigns; which: string }) {
  const [l, setL] = useState<"en" | "fr">("en");
  const [mail, setMail] = useState<RenderedEmail | null>(null);
  useEffect(() => {
    let live = true;
    import("@/lib/email/templates").then(({ render }) => {
      if (!live) return;
      const base = { locale: l, appUrl: location.origin, address: d.address ?? "[postal address]", stopUrl: `${location.origin}/app/me` };
      const t = which.startsWith("t:") ? d.teachers.list.find((x) => `t:${x.id}` === which) : null;
      if (t) return setMail(render("teacher_news", { ...base, teacher: { ...t, photo: photoUrl(t.photo_path) } }));
      if (which === "checkout_left") return setMail(render("checkout_left", { ...base, planId: "premium_monthly" }));
      const o = which === "new_year_offer" ? d.new_year : d.remind;
      setMail(render(which as "new_year_offer" | "thank_you_again", { ...base, date: which === "new_year_offer" ? `${d.new_year.ends}T23:00:00-05:00` : new Date(Date.now() + 5 * 864e5).toISOString(), offer: { price: o.price, full: d.full, months: o.months } }));
    });
    return () => { live = false; };
  }, [l, d, which]);
  return (
    <div className="space-y-4">
      <Segmented label="Language" value={l} onChange={setL} options={[{ value: "en", label: "English" }, { value: "fr", label: "French" }]} />
      {mail ? (
        <div>
          <p className="mb-2 text-[14px] font-semibold text-navy">{mail.subject}</p>
          <iframe title="The e-mail" sandbox="" srcDoc={mail.html} className="h-[560px] w-full rounded-xl border border-navy/10" />
        </div>
      ) : <Skeleton className="h-64" />}
    </div>
  );
}
