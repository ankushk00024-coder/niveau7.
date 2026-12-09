"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Card, CardHead, ErrorBox, Skeleton, Stat } from "@/components/admin/control/ui";
import { fmtMoney, fmtNum } from "@/lib/admin/format";
import type { AdminProduct } from "@/lib/admin/types";
import { DECKS } from "@/lib/vocab/content";
import { FEATURE_LABEL } from "@/lib/billing/features";

export default function ProductPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Product />
    </RequirePerm>
  );
}

const AI_LABEL: Record<string, string> = { writing: "Writing feedback", speaking: "Speaking feedback", examiner: "Examiner turns", pronunciation: "Pronunciation checks", translate: "Translations", mock: "Mock-test batches", coach: "Coach", content: "Content Studio" };

function Product() {
  const [r, setR] = useState<AdminProduct | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "America/Toronto";
  const load = useCallback(() => {
    setErr(null);
    data.admin.product(tz).then(setR).catch((e: Error) => setErr(e.message));
  }, [tz]);
  useEffect(() => load(), [load]);

  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!r)
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );

  const p = r.plans;
  const learners = p.free + p.premium_paid + p.premium_comp + p.pro_paid + p.pro_comp;
  const freeToday = Object.entries(r.free_use.today).sort((a, b) => b[1] - a[1]);
  const deckTitle = (id: string) => DECKS.find((d) => d.id === id)?.title.en ?? id;

  return (
    <div className="space-y-6" data-testid="admin-product">
      <header>
        <h1 className="text-[1.7rem] font-bold text-navy">Product & plans</h1>
        <p className="mt-1 max-w-2xl text-[14.5px] text-slate-ink">
          The two plans, today&apos;s free uses, vocabulary, full mock tests, PDF packs and AI use — everything launched on 3–4 December, in one place. Times in {tz}.
        </p>
      </header>

      <Card>
        <CardHead title="Plans" sub={`${fmtNum(learners)} learners`} right={<Link href="/admin/users?filter=pro" className="text-[13.5px] font-semibold text-navy underline-offset-4 hover:underline">See Pro learners</Link>} />
        <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          <Stat label="Free" value={fmtNum(p.free)} tone="slate" />
          <Stat label="Premium · paying" value={fmtNum(p.premium_paid)} sub={r.subs.premium ? `${fmtMoney(r.subs.premium.mrr)} MRR` : r.subs.premium_test ? `test mode · ${fmtMoney(r.subs.premium_test.mrr)}` : "$29 / month"} />
          <Stat label="Premium · complimentary" value={fmtNum(p.premium_comp)} tone="gold" />
          <Stat label="Pro · paying" value={fmtNum(p.pro_paid)} tone="mint" sub={r.subs.pro ? `${fmtMoney(r.subs.pro.mrr)} MRR` : r.subs.pro_test ? `test mode · ${fmtMoney(r.subs.pro_test.mrr)}` : "$59 / month"} />
          <Stat label="Pro · complimentary" value={fmtNum(p.pro_comp)} tone="gold" />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHead title="Free daily uses" sub={`${fmtNum(r.free_use.week_learners)} learners used a free daily try in the last 7 days`} />
          {freeToday.length === 0 ? (
            <p className="p-5 text-[14px] text-slate-ink">No free uses started today yet.</p>
          ) : (
            <ul className="divide-y divide-navy/10">
              {freeToday.map(([f, n]) => (
                <li key={f} className="flex items-center justify-between px-5 py-2.5 text-[14px]">
                  <span className="text-navy">{FEATURE_LABEL[f as keyof typeof FEATURE_LABEL]?.en ?? f}</span>
                  <span className="font-semibold tabular-nums text-navy">{fmtNum(n)} today</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="AI use today" sub="Calls counted against learners' daily quotas" />
          {Object.keys(r.ai_today).length === 0 ? (
            <p className="p-5 text-[14px] text-slate-ink">No AI calls yet today.</p>
          ) : (
            <ul className="divide-y divide-navy/10">
              {Object.entries(r.ai_today)
                .sort((a, b) => b[1] - a[1])
                .map(([k, n]) => (
                  <li key={k} className="flex items-center justify-between px-5 py-2.5 text-[14px]">
                    <span className="text-navy">{AI_LABEL[k] ?? k}</span>
                    <span className="font-semibold tabular-nums text-navy">{fmtNum(n)}</span>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHead title="Vocabulary" sub="Picture decks · spaced review" />
        <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          <Stat label="Learners" value={fmtNum(r.vocab.learners)} />
          <Stat label="Words learned" value={fmtNum(r.vocab.words)} />
          <Stat label="Strong words" value={fmtNum(r.vocab.strong)} tone="mint" sub="next review ≥ 7 days" />
          <Stat label="Due for review now" value={fmtNum(r.vocab.due_now)} tone="maple" />
          <Stat label="Sessions · 7 days" value={fmtNum(r.vocab.sessions_7d)} />
        </div>
        {r.vocab.decks.length > 0 && (
          <div className="overflow-x-auto border-t border-navy/[0.06]">
            <table className="w-full text-left text-[14px]" data-keep-table>
              <thead className="text-[12.5px] text-slate-ink">
                <tr>
                  <th className="px-5 py-2 font-semibold">Theme</th>
                  <th className="px-5 py-2 font-semibold">Learners</th>
                  <th className="px-5 py-2 font-semibold">Words learned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy/10">
                {r.vocab.decks.map((d) => (
                  <tr key={d.deck}>
                    <td className="px-5 py-2 text-navy">{deckTitle(d.deck)}</td>
                    <td className="px-5 py-2 tabular-nums">{fmtNum(d.learners)}</td>
                    <td className="px-5 py-2 tabular-nums">{fmtNum(d.words)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHead title="Full mock tests (Pro)" sub="Last 30 days" />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Stat label="Mocks finished" value={fmtNum(r.mocks.finished_30d)} />
            <Stat label="Learners" value={fmtNum(r.mocks.learners_30d)} />
            <Stat label="Average result" value={r.mocks.avg_score_30d != null ? `NCLC ${r.mocks.avg_score_30d}` : "—"} />
            <Stat label="AI question batches" value={fmtNum(r.mocks.ai_batches_30d)} sub={`${fmtNum(r.mocks.ai_batches_today)} today · 10 questions each`} />
          </div>
        </Card>
        <Card>
          <CardHead title="PDF question packs (Pro)" sub={`${fmtNum(r.pdfs.published)} published · ${fmtNum(r.pdfs.drafts)} drafts · ${fmtNum(r.pdfs.opens)} opens`} right={<Link href="/admin/pdfs" className="text-[13.5px] font-semibold text-navy underline-offset-4 hover:underline">Manage packs</Link>} />
          {r.pdfs.top.length === 0 ? (
            <p className="p-5 text-[14px] text-slate-ink">No packs yet.</p>
          ) : (
            <ul className="divide-y divide-navy/10">
              {r.pdfs.top.map((x) => (
                <li key={x.title} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[14px]">
                  <span className="min-w-0 truncate text-navy">
                    {x.title}
                    {!x.published && <span className="ml-2 text-[12.5px] text-slate-ink">(draft)</span>}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-navy">{fmtNum(x.opens)} opens</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
