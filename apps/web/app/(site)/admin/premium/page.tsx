"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Search, UserRoundX } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, errorText, inputCls, Skeleton, Spinner, UserAvatar } from "@/components/admin/control/ui";
import { GrantForm, ReasonDialog } from "@/components/admin/control/actions";
import { fmtDate, PLAN_LABEL } from "@/lib/admin/format";
import type { AdminSubscriptions, FoundUser } from "@/lib/admin/types";

export default function PremiumAccessPage() {
  return (
    <RequirePerm perm="premium.grant">
      <Premium />
    </RequirePerm>
  );
}

function Premium() {
  const { can } = useAdmin();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<FoundUser | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [list, setList] = useState<AdminSubscriptions | null>(null);
  const [revoke, setRevoke] = useState<string | null>(null);
  const loadList = useCallback(() => {
    data.admin.subscriptions("complimentary", 50, 0).then(setList).catch(() => {});
  }, []);
  useEffect(() => loadList(), [loadList]);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMatch(undefined);
    try {
      const rows = await data.admin.findUser(email.trim());
      // exact e-mail only: complimentary access must land on the person's own account (Google or e-mail sign-in)
      setMatch(rows.find((r) => r.email.toLowerCase() === email.trim().toLowerCase()) ?? null);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="admin-premium">
      <div>
        <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Give free access</h1>
        <p className="mt-1 text-[14px] text-slate-ink">Give complimentary Premium to an existing Parlé 7 account. No payment or invoice is created, and paid subscriptions are never changed.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHead title="1. Find the account" sub="Use the exact e-mail the person signs in with (for Google sign-in, their Google e-mail)." />
          <form onSubmit={find} className="flex flex-col gap-2 p-5 sm:flex-row">
            <label htmlFor="grant-email" className="sr-only">E-mail address</label>
            <input id="grant-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputCls + " flex-1"} data-testid="grant-email" />
            <button type="submit" disabled={busy} className={btnPrimary} data-testid="grant-find">
              {busy ? <Spinner /> : <Search size={16} />} Find account
            </button>
          </form>
          {err && <div className="px-5 pb-5"><ErrorBox code={err} /></div>}
          {match === null && (
            <div className="mx-5 mb-5 flex items-start gap-3 rounded-xl bg-light/80 p-4 text-[13.5px] text-navy" data-testid="grant-no-match">
              <UserRoundX size={18} className="mt-0.5 shrink-0 text-slate-ink" />
              <div>
                <p className="font-semibold">No Parlé 7 account uses {email.trim()}.</p>
                <p className="text-slate-ink">Ask the person to sign up first (with Google or e-mail), then grant access. Accounts are never created from here.</p>
              </div>
            </div>
          )}
          {match && (
            <div className="border-t border-navy/[0.06] p-5" data-testid="grant-match">
              <div className="mb-5 flex items-center gap-3 rounded-xl bg-light/70 p-3">
                <UserAvatar name={match.name} email={match.email} src={match.avatar} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold text-navy"><CheckCircle2 size={15} className="text-mint" /> {match.name || match.email}</p>
                  <p className="truncate text-[13px] text-slate-ink">{match.email} · <Link href={`/admin/users/${match.id}`} className="underline">open profile</Link></p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={/^(premium|pro)/.test(match.plan) ? "navy" : "slate"}>{PLAN_LABEL[match.plan]}</Badge>
                  {match.status !== "active" && <Badge tone="maple">{match.status}</Badge>}
                </div>
              </div>
              <h3 className="mb-3 text-[14.5px] font-semibold text-navy">2. Choose the access</h3>
              <GrantForm
                user={{ id: match.id, email: match.email, name: match.name }}
                canLifetime={can("users.delete")}
                onCancel={() => setMatch(undefined)}
                onDone={() => {
                  setMatch(undefined);
                  setEmail("");
                  loadList();
                }}
              />
            </div>
          )}
        </Card>
        <Card>
          <CardHead title="Complimentary access" sub="Latest grants" />
          {!list ? (
            <div className="p-5"><Skeleton className="h-40" /></div>
          ) : list.rows.length ? (
            <ul className="divide-y divide-navy/[0.06] text-[13.5px]" data-testid="comp-list">
              {list.rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-navy">{r.user_id ? <Link href={`/admin/users/${r.user_id}`} className="hover:underline">{r.email}</Link> : "(deleted account)"}</p>
                    <p className="text-[12.5px] text-slate-ink">{fmtDate(r.created_at)} → {r.ends_at ? fmtDate(r.ends_at) : "no end"}{r.reason ? ` · “${r.reason}”` : ""}</p>
                  </div>
                  <Badge tone={r.status === "active" ? "mint" : r.status === "scheduled" ? "gold" : "slate"}>{r.status}</Badge>
                  {(r.status === "active" || r.status === "scheduled") && can("premium.revoke") && (
                    <button type="button" onClick={() => setRevoke(r.id)} className={btnGhost + " h-8 px-3 text-[12.5px]"}>Revoke</button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No complimentary grants yet" />
          )}
        </Card>
      </div>
      <ReasonDialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title="Revoke complimentary Premium"
        body="Ends this complimentary grant now. A paid Stripe subscription on the same account keeps running."
        action="Revoke"
        danger
        done="Complimentary Premium revoked."
        run={async (reason) => {
          if (revoke) await data.admin.revokeGrant(revoke, reason);
          loadList();
        }}
      />
      {err && <span className="sr-only">{errorText(err)}</span>}
    </div>
  );
}
