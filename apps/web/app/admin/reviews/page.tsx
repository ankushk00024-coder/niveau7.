"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { GraduationCap, Settings2 } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { EXAM_NAME, REVIEW_STATUS_STYLE, reviewStatusLabel, Toggle } from "@/components/trust/bits";
import type { Examiner, HumanReview, TrustSettings } from "@/lib/types";
import { cn } from "@/lib/cn";

const en = (b: { en: string; fr: string }) => b.en;

export default function ReviewsAdminPage() {
  const [list, setList] = useState<HumanReview[] | null>(null);
  const [examiners, setExaminers] = useState<Examiner[]>([]);
  const [settings, setSettings] = useState<TrustSettings | null>(null);
  const [saved, setSaved] = useState(false);

  async function load() {
    const [l, e, s] = await Promise.all([data.listAllReviews(), data.listExaminers(), data.getTrustSettings()]);
    setList(l);
    setExaminers(e);
    setSettings(s);
  }
  useEffect(() => {
    void load();
  }, []);

  async function save(p: Partial<TrustSettings>) {
    setSettings(await data.saveTrustSettings(p));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }
  async function assign(id: string, ex: string) {
    await data.assignReview(id, ex);
    await load();
  }

  const done = list?.filter((r) => r.status === "done") ?? [];
  const marked = done.flatMap((r) => r.items.filter((x) => x.mark));
  const agree = marked.length ? marked.filter((x) => Math.abs(x.mark!.overall - x.ai_overall) <= 1).length / marked.length : null;
  const open = list?.filter((r) => r.status === "assigned" || r.status === "requested") ?? [];
  const late = open.filter((r) => new Date(r.due_at).getTime() < Date.now());

  return (
    <div>
      <PageHead title="Human reviews" sub="Examiner review marketplace: learners book a review of a Boss Mock, an assigned examiner marks it blind in /examiner, and the result appears beside the AI score." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open" value={list ? open.length : "—"} tone="gold" i={0} />
        <Kpi label="Overdue" value={list ? late.length : "—"} tone="maple" i={1} />
        <Kpi label="Marked" value={list ? done.length : "—"} tone="mint" i={2} />
        <Kpi label="AI within ±1 of examiner" value={agree == null ? "—" : `${Math.round(agree * 100)}%`} hint={`${marked.length} sections`} tone="teal" i={3} />
      </div>

      {settings && (
        <section className="mb-5 rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="review-settings">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
            <Settings2 size={16} /> Marketplace {saved && <span className="text-[12px] font-normal text-emerald-800">saved</span>}
          </h3>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            <label className="text-[12.5px] text-slate-ink">
              Price per mock (CAD)
              <input type="number" min={0} max={1000} step={1} defaultValue={settings.review_price_cents / 100} onBlur={(e) => Number(e.target.value) >= 0 && save({ review_price_cents: Math.round(Number(e.target.value) * 100) })} aria-label="review price" className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2.5 text-[13.5px] text-navy" />
            </label>
            <label className="text-[12.5px] text-slate-ink">
              Turnaround (days)
              <input type="number" min={1} max={30} defaultValue={settings.review_turnaround_days} onBlur={(e) => Number(e.target.value) >= 1 && save({ review_turnaround_days: Math.round(Number(e.target.value)) })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2.5 text-[13.5px] text-navy" />
            </label>
            <Toggle on={settings.reviews_enabled} onChange={(v) => save({ reviews_enabled: v })} label="Bookings open" hint="Learners can book new reviews." />
          </div>
          <p className="mt-2 text-[11.5px] text-slate-ink">Placeholder price until the Stripe product exists. Preview checkout takes no payment.</p>
        </section>
      )}

      <section className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white" data-testid="review-queue">
        {!list && <div className="h-40 animate-pulse bg-light" />}
        {list?.length === 0 && (
          <div className="px-6 py-12 text-center text-[13.5px] text-slate-ink">
            <GraduationCap className="mx-auto text-teal" />
            <p className="mt-2">No bookings yet. Learners book from a finished Boss Mock.</p>
          </div>
        )}
        {list && list.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="bg-light/60">
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                  <th className="px-4 py-2.5 font-medium">Booked</th>
                  <th className="px-4 py-2.5 font-medium">Exam</th>
                  <th className="px-4 py-2.5 font-medium">Sections</th>
                  <th className="px-4 py-2.5 font-medium">Price</th>
                  <th className="px-4 py-2.5 font-medium">Due</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Examiner</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r, i) => (
                  <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-t border-navy/[0.05]">
                    <td className="px-4 py-3 text-slate-ink">{r.created_at.slice(0, 10)}</td>
                    <td className="px-4 py-3 text-navy">{EXAM_NAME[r.exam]}</td>
                    <td className="px-4 py-3 text-slate-ink">
                      {r.items.map((x) => `${x.skill}${x.mark ? " ✓" : ""}`).join(" · ")}
                      {r.consent_gold && <span className="ml-1.5 rounded bg-gold/20 px-1 text-[10.5px] text-[#7a5300]">gold</span>}
                    </td>
                    <td className="px-4 py-3 font-mono">${(r.price_cents / 100).toFixed(0)}</td>
                    <td className={cn("px-4 py-3", r.status !== "done" && new Date(r.due_at).getTime() < Date.now() ? "text-maple" : "text-slate-ink")}>{r.due_at.slice(0, 10)}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", REVIEW_STATUS_STYLE[r.status])}>{reviewStatusLabel(r.status, en)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {r.status === "done" || r.status === "cancelled" ? (
                        <span className="text-slate-ink">{examiners.find((e) => e.id === r.examiner_id)?.name ?? "—"}</span>
                      ) : (
                        <select value={r.examiner_id ?? ""} onChange={(e) => e.target.value && assign(r.id, e.target.value)} aria-label="assign examiner" className="h-9 rounded-lg border border-navy/10 bg-white px-2 text-[12.5px] text-navy">
                          <option value="">Assign…</option>
                          {examiners.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
