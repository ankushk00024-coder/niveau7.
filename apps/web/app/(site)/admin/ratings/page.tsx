"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Star } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Segmented, Skeleton, Stat, btnGhost } from "@/components/admin/control/ui";
import { FreeMonths, useSorryGifts } from "@/components/admin/FreeMonths";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { fmtAgo, fmtDate, fmtNum, pct } from "@/lib/admin/format";
import type { AdminReviews } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

const PAGE = 25;
const SOURCE: Record<string, string> = { home: "Card on Home", popup: "In-app pop-up", email: "From the e-mail", profile: "From the profile" };
const PLATFORM: Record<string, string> = { ios: "iPhone (browser)", ios_app: "iPhone (home-screen app)", android: "Android (browser)", android_app: "Android (app)", desktop: "Computer", desktop_app: "Computer (app)" };

export default function RatingsPage() {
  return (
    <RequirePerm perm="users.view">
      <Ratings />
    </RequirePerm>
  );
}

function Stars({ n, size = 15 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= n ? "fill-gold text-[#a87900]" : "fill-transparent text-[#b9c3d6]"} aria-hidden />
      ))}
    </span>
  );
}

function Ratings() {
  const [rating, setRating] = useState<"all" | "1" | "2" | "3" | "4" | "5">("all");
  const [page, setPage] = useState(0);
  const [r, setR] = useState<AdminReviews | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin
      .reviews(rating === "all" ? null : Number(rating), PAGE, page * PAGE)
      .then(setR)
      .catch((e: Error) => setErr(e.message));
  }, [rating, page]);
  useEffect(() => load(), [load]);
  const st = r?.stats;
  const gifts = useSorryGifts();

  async function exportCsv() {
    const all = await data.admin.reviews(rating === "all" ? null : Number(rating), 200, 0);
    downloadCsv(
      `parle7-reviews-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(all.rows.map((x) => ({ date: x.updated_at.slice(0, 10), name: x.name, email: x.email, rating: x.rating, suggestion: x.comment, source: x.source, platform: x.platform, active_days: x.active_days, streak: x.streak, started_from_zero: x.start_mode === "zero" ? "yes" : "" }))),
    );
  }

  return (
    <div className="space-y-6" data-testid="admin-ratings">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Reviews &amp; suggestions</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Ratings out of 5 and suggestions from learners. A card at the top of Home asks everyone from their second day of use until they send one; after 3 days of use they also get one e-mail.</p>
        </div>
        <button type="button" onClick={exportCsv} disabled={!r?.rows.length} className={btnGhost}>
          <Download size={16} /> Export CSV
        </button>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}

      {!st ? (
        !err && <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Average rating" value={st.avg == null ? "—" : `${Number(st.avg).toFixed(1)} / 5`} sub={`${fmtNum(st.count)} reviews`} tone="gold" testId="ratings-avg" />
            <Stat label="With a suggestion" value={fmtNum(st.with_comment)} sub={st.count ? pct(st.with_comment, st.count, 0) + " of reviews" : undefined} tone="navy" />
            <Stat label="Last 7 days" value={fmtNum(st.last_7d)} tone="mint" />
            <Stat label="Review e-mails sent" value={fmtNum(st.emailed)} sub={`${fmtNum(st.asked)} learners asked`} tone="slate" />
          </div>
          <Card>
            <CardHead title="How learners rate us" />
            <ul className="space-y-2.5 px-5 pb-5">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = st.dist?.[n - 1] ?? 0;
                return (
                  <li key={n} className="flex items-center gap-3 text-[13.5px]">
                    <button type="button" onClick={() => { setRating(String(n) as typeof rating); setPage(0); }} className="shrink-0 rounded-md hover:bg-light" aria-label={`Show ${n}-star reviews`}>
                      <Stars n={n} size={14} />
                    </button>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-mist">
                      <div className={cn("h-full rounded-full", n >= 4 ? "bg-[#3a7d0a]" : n === 3 ? "bg-gold" : "bg-maple")} style={{ width: st.count ? `${(c / st.count) * 100}%` : 0 }} />
                    </div>
                    <span className="w-10 text-right font-semibold text-navy">{c}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHead
          title="All reviews"
          sub="Newest first. Open a learner to see their activity, plan and progress."
          right={
            <Segmented
              label="Stars"
              value={rating}
              onChange={(v) => {
                setRating(v);
                setPage(0);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "5", label: "5★" },
                { value: "4", label: "4★" },
                { value: "3", label: "3★" },
                { value: "2", label: "2★" },
                { value: "1", label: "1★" },
              ]}
            />
          }
        />
        <ul className="divide-y divide-navy/[0.06]" data-testid="ratings-list">
          {!r ? (
            <li className="p-5"><Skeleton className="h-16" /></li>
          ) : (
            r.rows.map((x) => (
              <li key={x.id} className="px-5 py-4" data-testid="rating-row">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/admin/users/${x.user_id}`} className="font-semibold text-navy hover:underline">{x.name || x.email || "Learner"}</Link>
                    {x.name && x.email && <span className="ml-2 text-[13px] text-slate-ink">{x.email}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Stars n={x.rating} />
                    <span className="text-[12.5px] text-slate-ink" title={fmtDate(x.updated_at, true)}>{fmtAgo(x.updated_at)}</span>
                  </div>
                </div>
                {x.comment ? (
                  <p className="mt-2 whitespace-pre-wrap rounded-xl bg-light/70 px-3.5 py-2.5 text-[14px] leading-relaxed text-navy">{x.comment}</p>
                ) : (
                  <p className="mt-1.5 text-[13px] italic text-slate-ink">No suggestion, rating only.</p>
                )}
                {x.rating <= 2 && <FreeMonths user={x.user_id} name={x.name || x.email || "this learner"} gift={gifts.list?.[x.user_id]} ready={!!gifts.list} onDone={gifts.load} />}
                <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
                  <Badge tone="slate">{SOURCE[x.source] ?? x.source}</Badge>
                  {x.platform && <Badge tone="slate">{PLATFORM[x.platform] ?? x.platform}</Badge>}
                  {x.active_days != null && <Badge tone="navy">{x.active_days} active days</Badge>}
                  {x.streak ? <Badge tone="maple">{x.streak}-day streak</Badge> : null}
                  {x.start_mode === "zero" && <Badge tone="mint">Started from zero</Badge>}
                  {x.locale === "fr" && <Badge tone="slate">French</Badge>}
                  {x.updated_at !== x.created_at && <Badge tone="gold">Edited · first sent {fmtDate(x.created_at)}</Badge>}
                </div>
              </li>
            ))
          )}
        </ul>
        {r && !r.rows.length && <Empty title="No reviews yet" sub="Learners see a card on Home from their second day. New reviews also appear in Notifications." icon={<Star size={22} />} />}
        {r && (page > 0 || (page + 1) * PAGE < r.total) && (
          <div className="flex items-center justify-end gap-2 border-t border-navy/[0.06] px-4 py-3 text-[13px] text-slate-ink">
            {page * PAGE + 1}–{Math.min(r.total, (page + 1) * PAGE)} of {r.total}
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button type="button" disabled={(page + 1) * PAGE >= r.total} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}
      </Card>
    </div>
  );
}
