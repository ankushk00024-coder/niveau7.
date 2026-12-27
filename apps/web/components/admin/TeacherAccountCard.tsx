"use client";

/** On an instructor's admin page: their own account, the signed agreement, the monthly fee and how they are paid. */
import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, UserRound } from "lucide-react";
import { data } from "@/lib/data";
import { btnGhost, btnPrimary, Card, errorText, Skeleton, useToast } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate } from "@/lib/admin/format";
import type { AdminInstructorDetail } from "@/lib/admin/types";
import type { TeacherAdminInfo } from "@/lib/instructors/teacher";
import { PAYOUT_METHOD } from "@/lib/instructors/teacher";

export function TeacherAccountCard({ d, edit, onInfo }: { d: AdminInstructorDetail; edit: boolean; onInfo: (i: TeacherAdminInfo) => void }) {
  const api = data.admin.teachers!;
  const toast = useToast();
  const [i, setI] = useState<TeacherAdminInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await api.info(d.id).catch(() => null);
    setI(r);
    if (r) onInfo(r);
  }, [api, d, onInfo]);
  useEffect(() => void load(), [load]);
  if (!i) return <Skeleton className="h-52" />;
  const h = i.hosting;
  const fee = h.kind === "founder" ? "Never pays (founder)" : h.kind === "none" ? "Starts when they go live" : h.kind === "due" ? (h.hidden ? "Unpaid: profile hidden" : `Due since ${fmtDate(h.since)}`) : `${h.kind === "free" ? "Free" : "Paid"} until ${fmtDate(h.until)}`;
  const rows: [string, string][] = [
    ["Account", i.has_account ? `Active${i.last_sign_in ? `, last sign-in ${fmtAgo(i.last_sign_in)}` : ""}` : i.invited_at ? `Invited ${fmtAgo(i.invited_at)}, not opened yet` : "Not invited yet"],
    ["Agreement", i.signature ? `Signed by ${i.signature.name}, ${fmtDate(i.signature.at)}, version ${i.signature.version}${i.must_sign ? " (must sign the new version)" : ""}` : "Not signed yet"],
    ["Monthly fee", fee],
    ["Paid by", i.payout ? `${PAYOUT_METHOD[i.payout.method].en}: ${i.payout.details}` : "They haven’t told us yet"],
  ];
  return (
    <Card className="p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-navy"><UserRound size={16} /> Their account</p>
      <dl className="mt-3 space-y-2 text-[13.5px]" data-testid="account-card">
        {rows.map(([k, v]) => <div key={k}><dt className="text-slate-ink">{k}</dt><dd className="break-words font-medium text-navy">{v}</dd></div>)}
      </dl>
      {edit && (
        <>
          {!i.has_account && d.status !== "archived" && (
            <button
              type="button"
              disabled={busy || !d.email}
              onClick={async () => {
                setBusy(true);
                try {
                  toast(`Account e-mail sent to ${(await api.invite(d.id)).sent_to}`);
                  await load();
                } catch (e) {
                  toast((e as Error).message === "email_taken" ? "Another instructor already uses this e-mail." : errorText((e as Error).message) ?? "Not sent", "error");
                } finally {
                  setBusy(false);
                }
              }}
              className={`${i.invited_at ? btnGhost : btnPrimary} mt-3`}
              data-testid="invite"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} {i.invited_at ? "Send the account e-mail again" : "Send the account e-mail"}
            </button>
          )}
          {!d.email && <p className="mt-2 text-[12.5px] text-maple">Add their e-mail address and save first.</p>}
          <label className="mt-3 flex items-center gap-2.5 text-[13.5px] font-medium text-navy">
            <input type="checkbox" checked={i.founder} onChange={async (e) => { await api.setFounder(d.id, e.target.checked).catch(() => {}); await load(); }} className="h-4 w-4 accent-[#002654]" data-testid="founder" /> Founder: never pays the monthly fee
          </label>
        </>
      )}
    </Card>
  );
}
