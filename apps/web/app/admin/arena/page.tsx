"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowUpRight, Eye, EyeOff, Radar, ShieldAlert, Swords, TrendingDown, TrendingUp } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { Toggle } from "@/components/trust/bits";
import { data } from "@/lib/data";
import { THEME_NAME } from "@/lib/themes/radar";
import type { DuelSubmission } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "duels" | "themes";
type RadarData = Awaited<ReturnType<typeof data.getThemeRadar>>;

export default function ArenaAdminPage() {
  const [tab, setTab] = useState<Tab>("themes");
  const [mod, setMod] = useState<DuelSubmission[] | null>(null);
  const [radar, setRadar] = useState<RadarData | null>(null);
  const load = async () => {
    const [m, r] = await Promise.all([data.listDuelModeration(), data.getThemeRadar()]);
    setMod(m);
    setRadar(r);
  };
  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageHead title="Arena" sub="Examiner Duels moderation and the Theme Radar that biases Content Studio generation." />
      <div className="mb-5 inline-grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]" role="tablist">
        {(
          [
            ["themes", "Theme Radar", Radar],
            ["duels", "Duels moderation", Swords],
          ] as const
        ).map(([k, l, I]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13.5px] font-medium transition", tab === k ? "bg-navy text-white" : "text-slate-ink")}>
            <I size={14} /> {l}
          </button>
        ))}
      </div>

      {tab === "themes" && radar && (
        <div className="space-y-5" data-testid="admin-radar">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Accepted reports" value={radar.n_reports} hint={`${radar.n_sample} are preview samples`} i={0} />
            <Kpi label="Set aside" value={radar.n_rejected} hint="looked like verbatim questions" tone="maple" i={1} />
            <Kpi label="Top theme" value={THEME_NAME[radar.weights[0].theme].en} tone="teal" i={2} />
            <Kpi label="Generation bias" value={radar.bias_on ? "on" : "off"} hint="80% radar · 20% uniform floor" tone="gold" i={3} />
          </div>
          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold text-navy">Weekly theme weights</h3>
              <Toggle
                on={radar.bias_on}
                onChange={async (v) => {
                  await data.setThemeBias(v);
                  void load();
                }}
                label="Bias Content Studio by these weights"
                testId="bias-toggle"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                    <th className="pb-2 font-medium">Theme</th>
                    <th className="pb-2 font-medium">Weight</th>
                    <th className="pb-2 font-medium">Reports</th>
                    <th className="pb-2 font-medium">This vs last week</th>
                    <th className="pb-2 font-medium">Difficulty</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {radar.weights.map((w, i) => (
                    <motion.tr key={w.theme} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.025 }} className="border-t border-navy/[0.05]">
                      <td className="py-2 text-navy">
                        <span aria-hidden>{THEME_NAME[w.theme].emoji}</span> {THEME_NAME[w.theme].en}
                      </td>
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-32 overflow-hidden rounded-full bg-light">
                            <motion.span className="block h-full rounded-full bg-teal" initial={{ width: 0 }} animate={{ width: `${(w.weight / radar.weights[0].weight) * 100}%` }} />
                          </span>
                          <span className="font-mono text-[12px]">{(w.weight * 100).toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="py-2 font-mono">{w.count}</td>
                      <td className="py-2 font-mono">
                        {w.this_week} / {w.last_week} {w.this_week > w.last_week ? <TrendingUp size={13} className="inline text-mint" /> : w.this_week < w.last_week ? <TrendingDown size={13} className="inline text-maple" /> : null}
                      </td>
                      <td className="py-2 font-mono">{w.difficulty ?? "—"}</td>
                      <td className="py-2 text-right">
                        <Link href={`/admin/content?theme=${w.theme}`} className="inline-flex items-center gap-0.5 text-[12px] text-teal hover:underline">
                          Generate <ArrowUpRight size={12} />
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[12px] text-slate-ink">Weights = Σ 0.5^(age/4 weeks) + 1 per theme, normalised. Learners report themes and task types only; free text that looks like a verbatim question rejects the whole report and is not stored.</p>
          </section>
          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <h3 className="mb-2 font-semibold text-navy">Most-reported task types</h3>
            <div className="flex flex-wrap gap-1.5">
              {radar.tasks.map((x) => (
                <span key={x.task} className="rounded-full bg-light px-3 py-1 text-[12.5px] text-navy">
                  {x.task.replace(/_/g, " ")} <b className="font-mono">{x.n}</b>
                </span>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "duels" && (
        <section className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white" data-testid="duel-mod">
          {!mod && <div className="h-32 animate-pulse bg-light" />}
          {mod?.length === 0 && (
            <div className="px-6 py-12 text-center text-[13.5px] text-slate-ink">
              <ShieldAlert className="mx-auto text-mint" />
              <p className="mt-2">Nothing flagged. Duel answers that trip the moderator rules or get reported land here.</p>
            </div>
          )}
          {mod?.map((s) => (
            <div key={s.id} className="flex flex-wrap items-start gap-3 border-b border-navy/[0.05] px-5 py-4 last:border-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-ink">
                  <span className="font-semibold text-navy">{s.alias}</span>
                  {s.sample && <span className="rounded bg-navy/[0.06] px-1.5 text-[10px] uppercase">sample</span>}
                  {s.flags.map((f) => (
                    <span key={f} className="rounded-full bg-maple/10 px-2 py-0.5 text-[11px] text-maple">
                      {f}
                    </span>
                  ))}
                </div>
                <p className="mt-1 line-clamp-3 text-[13.5px] text-navy">{s.text}</p>
              </div>
              <button
                onClick={async () => {
                  await data.moderateDuel(s.id, !s.hidden);
                  void load();
                }}
                className={cn("inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold", s.hidden ? "bg-mint/15 text-emerald-700" : "bg-maple/10 text-maple")}
                data-testid="mod-toggle"
              >
                {s.hidden ? <Eye size={13} /> : <EyeOff size={13} />} {s.hidden ? "Restore" : "Hide"}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
