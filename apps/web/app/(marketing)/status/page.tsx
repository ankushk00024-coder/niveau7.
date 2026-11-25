"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Activity, CheckCircle2, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { Aurora } from "@/components/fx/Aurora";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { componentStatus, STATUS_COMPONENTS } from "@/lib/ops/alerts";
import type { QueueStat } from "@/lib/types";
import { cn } from "@/lib/cn";

const STYLE = {
  operational: { cls: "text-emerald-700", bg: "bg-mint", icon: CheckCircle2, en: "Operational", fr: "Opérationnel" },
  degraded: { cls: "text-[#7a5300]", bg: "bg-gold", icon: TriangleAlert, en: "Degraded", fr: "Dégradé" },
  outage: { cls: "text-maple", bg: "bg-maple", icon: XCircle, en: "Outage", fr: "Panne" },
};

export default function StatusPage() {
  const { t } = useI18n();
  const [queues, setQueues] = useState<QueueStat[] | null>(null);
  const [at, setAt] = useState<Date | null>(null);
  const load = () =>
    data.listQueues().then((q) => {
      setQueues(q);
      setAt(new Date());
    });
  useEffect(() => {
    void load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, []);
  const statuses = STATUS_COMPONENTS.map((c) => ({ ...c, status: queues ? componentStatus(queues, c.queues) : null }));
  const overall = !queues ? null : statuses.some((s) => s.status === "outage") ? "outage" : statuses.some((s) => s.status === "degraded") ? "degraded" : "operational";

  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="grain relative isolate overflow-hidden bg-ink-900 pb-28 pt-32 text-white sm:pt-40">
        <Aurora />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Activity size={24} />
          </motion.div>
          <h1 className="mt-6 text-[clamp(2.2rem,6vw,3.6rem)] font-semibold leading-[1] tracking-[-0.035em]">{t({ en: "System status", fr: "État du service" })}</h1>
          {overall && (
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[15px]" data-testid="overall">
              <span className={cn("relative h-2.5 w-2.5 rounded-full", STYLE[overall].bg)}>
                <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60", STYLE[overall].bg)} />
              </span>
              {overall === "operational" ? t({ en: "All systems operational", fr: "Tous les services fonctionnent" }) : overall === "degraded" ? t({ en: "Some systems are slower than usual", fr: "Certains services sont plus lents" }) : t({ en: "We’re working on an outage", fr: "Nous travaillons sur une panne" })}
            </motion.p>
          )}
        </div>
      </section>
      <div className="relative z-10 mx-auto -mt-16 max-w-3xl space-y-4 px-4 pb-20 sm:px-6">
        <section className="overflow-hidden rounded-[26px] bg-white shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)]" data-testid="components">
          {statuses.map((c, i) => {
            const st = c.status ? STYLE[c.status] : null;
            return (
              <motion.div key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 border-b border-navy/[0.05] px-6 py-4 last:border-0">
                <span className="flex-1 text-[15px] font-medium text-navy">{t(c)}</span>
                {st ? (
                  <span className={cn("inline-flex items-center gap-1.5 text-[13.5px] font-medium", st.cls)}>
                    <st.icon size={16} /> {t(st)}
                  </span>
                ) : (
                  <span className="h-4 w-24 animate-pulse rounded bg-light" />
                )}
              </motion.div>
            );
          })}
        </section>
        <p className="flex flex-wrap items-center justify-center gap-2 text-center text-[12.5px] text-slate-ink">
          <RefreshCw size={12} /> {t({ en: "Live from our job queues, refreshed every 30 s.", fr: "En direct depuis nos files de tâches, actualisé toutes les 30 s." })} {at && `${t({ en: "Checked", fr: "Vérifié" })} ${at.toLocaleTimeString()}`}
        </p>
        <p className="text-center text-[12px] text-slate-ink">{t({ en: "Uptime history starts at the commercial launch. Preview: queue figures are simulated until the backend is connected.", fr: "L’historique de disponibilité commence au lancement commercial. Aperçu : les files sont simulées jusqu’à la connexion du serveur." })}</p>
      </div>
      <Footer />
    </main>
  );
}
