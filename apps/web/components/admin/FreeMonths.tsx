"use client";

/** Two free months for a 1 or 2 star rating: once per person, with a check first. */
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Dialog } from "@/components/admin/control/ui";
import { fmtDate } from "@/lib/admin/format";

type Gifts = Awaited<ReturnType<typeof data.admin.sorryGifts>>;
export function useSorryGifts() {
  const [list, setList] = useState<Gifts | null>(null);
  const load = useCallback(() => void data.admin.sorryGifts().then(setList).catch(() => {}), []);
  useEffect(() => load(), [load]);
  return { list, load };
}
const ERR: Record<string, string> = {
  already_given: "This learner already has their 2 free months.",
  not_low_rating: "They changed their rating, so this no longer applies.",
  not_a_monthly_plan: "Their plan isn’t an active monthly one, so this has to be done by hand in Stripe.",
};

export function FreeMonths({ user, name, gift, ready, onDone }: { user: string; name: string; gift?: Gifts[string]; ready: boolean; onDone: () => void }) {
  const { can } = useAdmin();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);
  if (gift) return <p className="mt-2"><Badge tone="mint">2 free months given {fmtDate(gift.at)}, until {fmtDate(gift.until)}</Badge></p>;
  if (!ready || !can("premium.grant")) return null;
  async function give() {
    setBusy(true);
    setErr(null);
    try {
      await data.admin.sorryGive(user);
      setOpen(false);
      onDone();
    } catch (e) {
      setErr(ERR[(e as Error).message] ?? "That didn’t work. Nothing was sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={btnGhost + " mt-2.5 !h-11"} onClick={() => setOpen(true)} data-testid="free-months">Give 2 free months</button>
      <Dialog open={open} onClose={close} title="Give 2 free months?">
        <p className="text-[14.5px] leading-relaxed text-navy">
          {name} gets 2 months free and a message that says sorry and asks what went wrong: by e-mail, as a phone notification and in the app.
        </p>
        <p className="mt-3 text-[14.5px] leading-relaxed text-navy">If they pay every month, their next 2 payments are $0 and normal payments start again after that. If they don’t pay, everything opens for 60 days.</p>
        {err && <p role="alert" className="mt-3 text-[14px] font-semibold text-maple">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost + " !h-11"} onClick={close}>Not now</button>
          <button type="button" className={btnPrimary} disabled={busy} onClick={give} data-testid="free-months-confirm">Give and send</button>
        </div>
      </Dialog>
    </>
  );
}
