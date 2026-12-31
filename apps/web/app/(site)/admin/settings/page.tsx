"use client";

import { useEffect, useState } from "react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { btnPrimary, Card, CardHead, ErrorBox, Skeleton, Spinner, useToast } from "@/components/admin/control/ui";
import { NOTIF_LABEL } from "@/lib/admin/format";
import type { AdminNotificationKind } from "@/lib/admin/types";

const KINDS = Object.keys(NOTIF_LABEL) as AdminNotificationKind[];

export default function SettingsPage() {
  return (
    <RequirePerm perm="notifications.view">
      <Settings />
    </RequirePerm>
  );
}

function Settings() {
  const { me } = useAdmin();
  const toast = useToast();
  const [kinds, setKinds] = useState<Set<AdminNotificationKind> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    data.admin.notifications(1).then((n) => setKinds(new Set(n.kinds))).catch((e: Error) => setErr(e.message));
  }, []);
  return (
    <div className="space-y-6" data-testid="admin-settings">
      <div>
        <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Settings</h1>
        <p className="mt-1 text-[14px] text-slate-ink">Your notification choices and how the platform is configured.</p>
      </div>
      {err && <ErrorBox code={err} />}
      <Card>
        <CardHead title="Notifications you receive" sub="Applies to your account only." />
        {!kinds ? (
          <div className="p-5"><Skeleton className="h-48" /></div>
        ) : (
          <form
            className="p-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await data.admin.setNotificationPrefs([...kinds]);
                window.dispatchEvent(new Event("n7:admin-notifications"));
                toast("Notification settings saved.");
              } catch (x) {
                setErr((x as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">Notification kinds</legend>
              {KINDS.map((k) => (
                <label key={k} className="flex items-center gap-3 rounded-xl border border-navy/[0.08] px-4 py-3 text-[14px] text-navy">
                  <input
                    type="checkbox"
                    checked={kinds.has(k)}
                    onChange={(e) => {
                      const n = new Set(kinds);
                      if (e.target.checked) n.add(k);
                      else n.delete(k);
                      setKinds(n);
                    }}
                    className="h-4 w-4 accent-[#002654]"
                  />
                  {NOTIF_LABEL[k]}
                </label>
              ))}
            </fieldset>
            <button type="submit" disabled={busy} className={btnPrimary + " mt-4"} data-testid="save-prefs">{busy && <Spinner />} Save</button>
          </form>
        )}
      </Card>
      <Card>
        <CardHead title="Platform policies" sub={me?.role === "super_admin" ? "Changes to these need a code or database change, reviewed like any release." : undefined} />
        <dl className="divide-y divide-navy/[0.06] text-[13.5px]">
          {[
            ["Premium price", "$29 CAD a month, $69 for 3 months, $99 for a year (Stripe)"],
            ["Pro price", "$59 CAD a month, $177 for 3 months, $708 for a year (Stripe): + full mock tests, PDF packs, early access"],
            ["Free plan", "Writing, listening, vocabulary, score tools; every other feature 5 minutes a day"],
            ["Free try per feature", "5 minutes a day"],
            ["Free English translations", "5 per account, unlimited with Premium"],
            ["Complimentary durations", "7, 15 days · 1, 3, 6, 12 months · lifetime (super admin)"],
            ["Suspension", "Ends sessions at once, blocks sign-in (Supabase Auth ban) and app access; temporary ones lift on their own"],
            ["Deletion", "Super admin, typed e-mail + reason; refused while a paid subscription is live; payment records kept unlinked"],
            ["Learning time", "15-second activity ticks while the tab is visible and used; server clamps each tick"],
            ["Audit log", "Append-only; e-mails are redacted when an account is deleted"],
          ].map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(160px,35%)_1fr] gap-3 px-5 py-2.5">
              <dt className="text-slate-ink">{k}</dt>
              <dd className="font-medium text-navy">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
