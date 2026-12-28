"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Megaphone, Plus, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Card, CardHead, Dialog, Empty, ErrorBox, Segmented, Skeleton, Stat, btnGhost, btnPrimary } from "@/components/admin/control/ui";
import { CreatorForm } from "@/components/admin/creators/CreatorForm";
import { CopyButton, LinkCard } from "@/components/admin/creators/LinkCard";
import { Avatar, StateBadge, offerLine } from "@/components/admin/creators/bits";
import { fmtAgo, fmtMoney, fmtNum } from "@/lib/admin/format";
import type { AdminCreators, AdminNetRevenue } from "@/lib/admin/types";
import { linkFor, pct } from "@/lib/referral/shared";
import { cn } from "@/lib/cn";

export default function CreatorsPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Creators />
    </RequirePerm>
  );
}

type Sort = "revenue" | "paid" | "signups" | "clicks" | "newest";

function Creators() {
  const { can } = useAdmin();
  const manage = can("premium.grant");
  const [list, setList] = useState<AdminCreators | null>(null);
  const [net, setNet] = useState<AdminNetRevenue | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("revenue");
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState<string | null>(null);

  const load = useCallback(() => {
    setErr(null);
    data.admin
      .creators()
      .then(setList)
      .catch((e: Error) => setErr(e.message));
    data.admin.netRevenue(null, null, "").then(setNet).catch(() => setNet(null)); // the bonus shows "—" if it can't load
  }, []);
  useEffect(() => load(), [load]);

  const rows = useMemo(() => {
    const r = [...(list?.creators ?? [])];
    const key = (c: AdminCreators["creators"][number]) =>
      sort === "newest" ? Date.parse(c.created_at) : sort === "revenue" ? c.stats.revenue * 1000 + c.stats.paid : (c.stats[sort] as number);
    return r.sort((a, b) => (a.status === "archived" ? 1 : 0) - (b.status === "archived" ? 1 : 0) || key(b) - key(a));
  }, [list, sort]);
  const newOne = list?.creators.find((c) => c.id === made) ?? null;
  const t = list?.totals;
  const bonusOf = (id: string) => {
    const b = net?.creators.find((c) => c.id === id)?.bonus;
    return b == null ? "—" : fmtMoney(b);
  };

  const close = () => {
    setOpen(false);
    setTimeout(() => setMade(null), 250);
  };

  return (
    <div className="space-y-6" data-testid="admin-creators">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Creators</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Tracking links and promo codes for the people who promote Parlé 7.</p>
        </div>
        {manage && (
          <button type="button" className={cn(btnPrimary, "pl-4")} onClick={() => setOpen(true)} data-testid="new-creator">
            <Plus size={18} strokeWidth={2.4} /> New creator
          </button>
        )}
      </div>

      {err && <ErrorBox code={err} onRetry={load} />}

      {!t ? (
        !err && <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Creators" value={fmtNum(t.creators)} tone="navy" />
          <Stat label="Link clicks" value={fmtNum(t.clicks)} tone="slate" />
          <Stat label="Sign-ups" value={fmtNum(t.signups)} sub={pct(t.signups, t.clicks) + " of clicks"} tone="navy" />
          <Stat label="Paying" value={fmtNum(t.paid)} sub={pct(t.paid, t.signups) + " of sign-ups"} tone="mint" />
          <Stat label="Revenue" value={fmtMoney(t.revenue)} sub="after refunds" tone="mint" testId="creators-revenue" />
          <Stat label="Referral bonus" value={net ? fmtMoney(net.all_time.bonus) : "—"} sub="promised to creators" tone="maple" testId="creators-bonus" />
          <Stat label="Left for Parlé 7" value={net ? fmtMoney(t.revenue - net.all_time.bonus) : "—"} sub="revenue minus bonus" tone="mint" testId="creators-net" />
          <Stat label="Discount given" value={fmtMoney(t.discount_given)} tone="gold" />
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHead
          title="Leaderboard"
          sub="Every creator with their live code. Open one to see who joined and what they bought."
          right={
            <Segmented
              label="Rank by"
              value={sort}
              onChange={setSort}
              options={[
                { value: "revenue", label: "Revenue" },
                { value: "paid", label: "Paying" },
                { value: "signups", label: "Sign-ups" },
                { value: "clicks", label: "Clicks" },
                { value: "newest", label: "Newest" },
              ]}
            />
          }
        />
        {!list ? (
          <div className="space-y-2 p-5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : rows.length === 0 ? (
          <Empty
            icon={<Megaphone size={20} />}
            title="No creators yet"
            sub={manage ? "Press “New creator” to make the first tracking link and promo code." : "Creators added by an admin will appear here."}
          />
        ) : (
          <>
          <div className="hidden grid-cols-[2rem_minmax(0,1.6fr)_repeat(5,minmax(0,0.7fr))_auto] gap-x-4 border-b border-navy/[0.06] bg-light/50 px-5 py-2 text-[12px] font-semibold text-slate-ink lg:grid" aria-hidden>
            <span className="text-center">#</span>
            <span>Creator and code</span>
            <span className="text-right">Clicks</span>
            <span className="text-right">Sign-ups</span>
            <span className="text-right">Paying</span>
            <span className="text-right">Revenue</span>
            <span className="text-right">Bonus</span>
            <span />
          </div>
          <ul className="divide-y divide-navy/[0.06]" data-testid="creator-rows">
            {rows.map((c, i) => {
              const rank = sort !== "newest" && c.status !== "archived" ? i + 1 : null;
              return (
                <li key={c.id} className={cn("group relative flex flex-col gap-3 px-5 py-4 transition hover:bg-light/60 lg:grid lg:grid-cols-[2rem_minmax(0,1.6fr)_repeat(5,minmax(0,0.7fr))_10rem] xl:grid-cols-[2rem_minmax(0,1.6fr)_repeat(5,minmax(0,0.7fr))_14.5rem] lg:items-center lg:gap-x-4", c.status === "archived" && "opacity-55")}>
                  <span className={cn("hidden text-center text-[13px] font-semibold tabular-nums lg:block", rank === 1 ? "text-[#a87900]" : "text-slate-ink")}>
                    {rank === 1 && c.stats.revenue + c.stats.paid > 0 ? <Trophy size={16} className="mx-auto" aria-label="First" /> : rank ?? "–"}
                  </span>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={c.name} size={40} />
                    <div className="min-w-0">
                      <Link href={`/admin/creators/${c.id}`} className="block truncate text-[14.5px] font-semibold text-navy after:absolute after:inset-0 hover:underline" data-testid="creator-name">
                        {c.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-ink">
                        {c.code ? (
                          <>
                            <span className="rounded-md bg-navy/[0.06] px-1.5 py-px font-mono font-semibold text-navy">{c.code.code}</span>
                            <StateBadge state={c.code.state} />
                            <span className="hidden truncate sm:inline">{offerLine(c.code)}</span>
                          </>
                        ) : (
                          <span>No code yet</span>
                        )}
                        {c.status !== "active" && <span className="font-semibold">· {c.status === "paused" ? "Creator paused" : "Archived"}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 lg:contents">
                  <Metric label="Clicks" value={fmtNum(c.stats.clicks)} />
                  <Metric label="Sign-ups" value={fmtNum(c.stats.signups)} sub={pct(c.stats.signups, c.stats.visitors)} />
                  <Metric label="Paying" value={fmtNum(c.stats.paid)} sub={pct(c.stats.paid, c.stats.joined)} />
                  <Metric label="Revenue" value={fmtMoney(c.stats.revenue)} strong />
                  <Metric label="Bonus" value={bonusOf(c.id)} />
                  </div>
                  <div className="relative z-10 flex items-center justify-between gap-2 lg:justify-end">
                    <span className="mr-1 hidden text-[12px] text-slate-ink xl:inline">{c.stats.last_activity ? fmtAgo(c.stats.last_activity) : "No activity yet"}</span>
                    <CopyButton text={linkFor(c.slug)} label="Copy link" className="!h-8 border border-navy/15 bg-white !text-navy hover:!bg-light" />
                    <ChevronRight size={18} className="text-slate-ink transition group-hover:translate-x-0.5" aria-hidden />
                  </div>
                </li>
              );
            })}
          </ul>
          </>
        )}
      </Card>

      <p className="text-[12.5px] leading-relaxed text-slate-ink">
        Sign-ups count new accounts made within 2 days of the first visit through the link (existing learners who click are listed as “already a learner”).
        Paying = learners credited to the creator with a successful payment after they arrived. Revenue is after refunds, in CAD. Bonus = everything promised to the creator so far, paid out or not. Set it with Edit on the creator’s page.
      </p>

      <Dialog open={open} onClose={close} title={newOne ? `${newOne.name} is ready` : "New creator"} wide>
        {newOne ? (
          <div className="space-y-5" data-testid="creator-ready">
            <div className="flex items-center gap-3">
              <Avatar name={newOne.name} size={44} />
              <div>
                <p className="text-[15px] font-semibold text-navy">The link and code are live.</p>
                <p className="text-[13px] text-slate-ink">{newOne.code ? `${newOne.code.code} · ${offerLine(newOne.code)}` : "Code is being set up."}</p>
              </div>
            </div>
            <LinkCard slug={newOne.slug} code={newOne.code?.code} compact />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className={btnGhost} onClick={close}>
                Done
              </button>
              <Link href={`/admin/creators/${newOne.id}`} className={btnPrimary}>
                Open creator page
              </Link>
            </div>
          </div>
        ) : (
          open && (
            <CreatorForm
              mode="create"
              onCancel={close}
              onDone={(id) => {
                data.admin
                  .creators()
                  .then((l) => {
                    setList(l);
                    setMade(id);
                  })
                  .catch(() => setMade(id));
              }}
            />
          )
        )}
      </Dialog>
    </div>
  );
}

function Metric({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className="min-w-0 text-left lg:text-right">
      <p className="text-[11.5px] font-medium text-slate-ink lg:hidden">{label}</p>
      <p className={cn("tabular-nums text-navy", strong ? "text-[15px] font-semibold" : "text-[14px] font-medium")}>{value}</p>
      {sub && sub !== "—" && <p className="text-[11.5px] tabular-nums text-slate-ink">{sub}</p>}
    </div>
  );
}
