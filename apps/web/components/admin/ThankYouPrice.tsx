"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnDanger, btnGhost, btnPrimary, Card, CardHead, Dialog, Empty, ErrorBox, Field, inputCls, Segmented, Skeleton, Stat } from "@/components/admin/control/ui";
import { channelText } from "@/lib/admin/engage";
import { fmtAgo, fmtDate, fmtMoney, fmtNum } from "@/lib/admin/format";
import type { AdminLoyalty } from "@/lib/admin/types";
import type { RenderedEmail } from "@/lib/email/templates";
import { engagePush } from "@/lib/engage/messages";

const status = (p: AdminLoyalty["people"][number]) =>
  p.paid_at ? <Badge tone="mint">Bought {fmtDate(p.paid_at)}</Badge>
  : Date.parse(p.expires_at) < Date.now() ? <Badge tone="slate">Ended, not used</Badge>
  : p.seen_at ? <Badge tone="navy">Seen {fmtAgo(p.seen_at)}</Badge>
  : <Badge tone="slate">Not seen yet</Badge>;

/** The $11 thank-you price: switch it on or off, see the message, and who got it and bought. */
export function ThankYouPrice() {
  const { can } = useAdmin();
  const manage = can("premium.grant");
  const [d, setD] = useState<AdminLoyalty | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<"on" | "message" | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.loyalty().then((x) => { setD(x); setAddress(x.address ?? ""); }).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  const close = useCallback(() => setOpen(null), []);

  async function save(enabled: boolean) {
    setBusy(true);
    setSaveErr(null);
    try {
      await data.admin.loyaltySet(enabled, address);
      setOpen(null);
      load();
    } catch (e) {
      setSaveErr((e as Error).message === "validation" ? "Write the street or PO box address (10 to 200 characters). An e-mail address isn’t enough." : "That didn’t save. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (err) return <Card><CardHead title="Thank-you price" /><div className="p-5"><ErrorBox code={err} onRetry={load} /></div></Card>;
  if (!d) return <Skeleton className="h-64" />;
  const m = (c: number) => fmtMoney(c, "cad");
  const due = d.hot + d.warm;
  return (
    <Card data-testid="thank-you-price">
      <CardHead
        title={`Thank-you price: Premium for ${m(d.price)}`}
        sub={`${m(d.price)} a month for the first ${d.months} months, then ${m(d.full)}. Every hot or warm free learner who has never paid gets it once, by itself, and has ${d.days} days to use it.`}
        right={<Badge tone={d.enabled ? "mint" : "slate"}>{d.enabled ? "On" : "Off"}</Badge>}
      />
      <div className="space-y-5 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label={d.enabled ? "Waiting for their offer" : "Would get it now"} value={fmtNum(due)} sub={`${d.hot} hot, ${d.warm} warm`} testId="offer-due" />
          <Stat label="Offers sent" value={fmtNum(d.offered)} sub={`${d.seen} seen in the app, ${d.open} still open`} />
          <Stat label={`Bought at ${m(d.price)}`} value={fmtNum(d.paid)} sub={d.offered ? `${Math.round((100 * d.paid) / d.offered)}% of offers` : undefined} />
          {d.revenue != null && <Stat label="Paid by them so far" value={m(d.revenue)} sub="after refunds" />}
        </div>
        {!d.address && <p className="rounded-xl bg-light px-4 py-3 text-[13.5px] text-navy">No postal address yet, so the offer goes out in the app and as a phone notification, but not by e-mail. Canada’s anti-spam law asks for one in every promotional e-mail.</p>}
        <div className="flex flex-wrap gap-2">
          {manage && (d.enabled
            ? <button type="button" className={btnDanger} disabled={busy} onClick={() => save(false)} data-testid="offer-off">Switch off</button>
            : <button type="button" className={btnPrimary} onClick={() => setOpen("on")} data-testid="offer-on">Switch on</button>)}
          <button type="button" className={btnGhost + " !h-11"} onClick={() => setOpen("message")}>See the message</button>
        </div>
        {d.enabled && <p className="text-[13px] text-slate-ink">Switching off stops new offers. People who already have one keep it until their date.</p>}
        {manage && (
          <form className="flex flex-col gap-2 sm:flex-row sm:items-start" onSubmit={(e) => { e.preventDefault(); void save(d.enabled); }}>
            <div className="min-w-0 flex-1">
              <Field label="Business postal address" htmlFor="offer-address" hint="Street or PO box. Shown in small print at the bottom of the e-mail.">
                <input id="offer-address" className={inputCls + " w-full"} value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} />
              </Field>
            </div>
            <button className={btnGhost + " !h-11 sm:mt-7"} disabled={busy || address.trim() === (d.address ?? "")}>Save address</button>
          </form>
        )}
        {saveErr && !open && <p role="alert" className="text-[14px] font-semibold text-maple">{saveErr}</p>}
        {d.people.length ? (
          <ul className="divide-y divide-navy/[0.06]" data-testid="offer-people">
            {d.people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <Link href={`/admin/users/${p.id}`} className="block truncate text-[14px] font-semibold text-navy hover:underline">{p.name || p.email.split("@")[0]}</Link>
                  <p className="truncate text-[12.5px] text-slate-ink">Score {p.score}. Sent {fmtDate(p.at)}, open until {fmtDate(p.expires_at)}. {p.result ? channelText(p.result) : ""}</p>
                </div>
                {status(p)}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No offers sent yet" sub={d.enabled ? "They go out between 10 am and 8 pm in each learner’s own time." : "Nothing goes out while this is off."} />
        )}
      </div>
      <Dialog open={open === "on"} onClose={close} title="Switch on the thank-you price?">
        <p className="text-[14.5px] leading-relaxed text-navy">
          {due === 1 ? "1 learner gets" : `${due} learners get`} the {m(d.price)} offer over the next day, between 10 am and 8 pm in their own time: in the app, as a phone notification{d.address ? " and by e-mail" : ""}. After that, anyone who becomes warm or hot gets it by themselves, once.
        </p>
        {saveErr && <p role="alert" className="mt-3 text-[14px] font-semibold text-maple">{saveErr}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost + " !h-11"} onClick={close}>Not now</button>
          <button type="button" className={btnPrimary} disabled={busy} onClick={() => save(true)} data-testid="offer-confirm">Switch on</button>
        </div>
      </Dialog>
      <Dialog open={open === "message"} onClose={close} title="What learners get" wide>
        {open === "message" && <Message d={d} />}
      </Dialog>
    </Card>
  );
}

function Message({ d }: { d: AdminLoyalty }) {
  const [l, setL] = useState<"en" | "fr">("en");
  const [mail, setMail] = useState<RenderedEmail | null>(null);
  const offer = { price: d.price, full: d.full, months: d.months };
  const push = engagePush("msg_offer", l, offer);
  useEffect(() => {
    let live = true;
    import("@/lib/email/templates").then(({ render }) => {
      if (live) setMail(render("thank_you_offer", { locale: l, appUrl: location.origin, date: new Date(Date.now() + d.days * 864e5).toISOString(), offer: { price: d.price, full: d.full, months: d.months }, address: d.address ?? "[postal address]", stopUrl: `${location.origin}/app/me` }));
    });
    return () => { live = false; };
  }, [l, d]);
  return (
    <div className="space-y-4">
      <Segmented label="Language" value={l} onChange={setL} options={[{ value: "en", label: "English" }, { value: "fr", label: "French" }]} />
      <div className="rounded-xl bg-light px-4 py-3 text-[14px] text-navy">
        <p className="text-[12.5px] text-slate-ink">Phone notification</p>
        <p className="mt-1 font-semibold">{push.title}</p>
        <p>{push.body}</p>
      </div>
      {mail ? (
        <div>
          <p className="text-[12.5px] text-slate-ink">E-mail</p>
          <p className="mb-2 text-[14px] font-semibold text-navy">{mail.subject}</p>
          <iframe title="The e-mail" sandbox="" srcDoc={mail.html} className="h-[520px] w-full rounded-xl border border-navy/10" />
        </div>
      ) : <Skeleton className="h-64" />}
    </div>
  );
}
