"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bug, HelpCircle, Inbox, Lightbulb, MessageCircleHeart } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import type { Feedback } from "@/lib/types";
import { cn } from "@/lib/cn";

const ICON = { bug: Bug, question: HelpCircle, idea: Lightbulb, praise: MessageCircleHeart };
const NEXT: Record<Feedback["status"], Feedback["status"]> = { new: "triaged", triaged: "closed", closed: "new" };

export default function FeedbackAdminPage() {
  const [list, setList] = useState<Feedback[] | null>(null);
  const [filter, setFilter] = useState<Feedback["status"] | "all">("new");
  const load = () => data.listFeedback().then(setList);
  useEffect(() => {
    void load();
  }, []);
  const shown = (list ?? []).filter((f) => filter === "all" || f.status === filter);
  return (
    <div>
      <PageHead title="Support inbox" sub="Messages from “Help & feedback” in the learner app, with the page they were on." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="New" value={list ? list.filter((f) => f.status === "new").length : "—"} tone="gold" i={0} />
        <Kpi label="Triaged" value={list ? list.filter((f) => f.status === "triaged").length : "—"} tone="teal" i={1} />
        <Kpi label="Bugs" value={list ? list.filter((f) => f.kind === "bug").length : "—"} tone="maple" i={2} />
        <Kpi label="Praise" value={list ? list.filter((f) => f.kind === "praise").length : "—"} tone="mint" i={3} />
      </div>
      <div className="mb-3 inline-grid grid-cols-4 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]" role="tablist">
        {(["new", "triaged", "closed", "all"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={cn("rounded-lg px-3.5 py-1.5 text-[13px] font-medium capitalize", filter === k ? "bg-navy text-white" : "text-slate-ink")}>
            {k}
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white" data-testid="inbox">
        {!list && <div className="h-32 animate-pulse bg-light" />}
        {list && shown.length === 0 && (
          <div className="px-6 py-12 text-center text-[13.5px] text-slate-ink">
            <Inbox className="mx-auto opacity-50" />
            <p className="mt-2">Inbox zero.</p>
          </div>
        )}
        {shown.map((f, i) => {
          const I = ICON[f.kind];
          return (
            <motion.div key={f.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="flex flex-wrap items-start gap-3 border-b border-navy/[0.05] px-5 py-4 last:border-0">
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", f.kind === "bug" ? "bg-maple/10 text-maple" : f.kind === "praise" ? "bg-mint/15 text-emerald-700" : f.kind === "idea" ? "bg-gold/20 text-[#7a5300]" : "bg-teal/10 text-teal")}>
                <I size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap text-[14px] text-navy">{f.message}</p>
                <p className="mt-1 text-[11.5px] text-slate-ink">
                  {f.created_at.slice(0, 16).replace("T", " ")} · <span className="font-mono">{f.page || "—"}</span> · {f.user_id ? "signed-in learner" : "anonymous"}
                </p>
              </div>
              <button
                onClick={async () => {
                  await data.setFeedbackStatus(f.id, NEXT[f.status]);
                  void load();
                }}
                className="rounded-full bg-light px-3 py-1 text-[12px] font-semibold capitalize text-navy hover:bg-mist"
              >
                {f.status} → {NEXT[f.status]}
              </button>
            </motion.div>
          );
        })}
      </section>
    </div>
  );
}
