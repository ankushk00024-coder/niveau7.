"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Ear, Ghost, Loader2, Mic, PenLine } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ACCENT_LABEL } from "@/lib/mcq/bank";
import type { Attempt, McqSet } from "@/lib/types";
import { cn } from "@/lib/cn";

type Row = { key: string; kind: "writing" | "speaking" | "mcq"; icon: typeof Ear; title: string; sub: string; at: string; score: number | null; go: () => Promise<string> };

export default function GhostRunPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      await data.getLevelEstimates();
      const [atts, sets] = await Promise.all([data.listAttempts(), data.listMcqSets()]);
      const a: Row[] = atts
        .filter((x: Attempt) => x.status === "scored" && (x.result || x.speaking_result))
        .map((x) => {
          const r = x.result ?? x.speaking_result!;
          return {
            key: x.id,
            kind: x.skill === "writing" ? ("writing" as const) : ("speaking" as const),
            icon: x.skill === "writing" ? PenLine : Mic,
            title: x.blueprint_id.replace(/_/g, " "),
            sub: x.skill === "writing" ? t({ en: `${x.word_count} words`, fr: `${x.word_count} mots` }) : t({ en: "speaking session", fr: "séance orale" }),
            at: x.created_at,
            score: r.overall,
            go: async () => (x.skill === "writing" ? `/app/write/${x.blueprint_id}?item=${encodeURIComponent(x.item_id)}&ghost=${x.id}` : `/app/speak/${x.blueprint_id}?scenario=${encodeURIComponent(x.item_id)}&ghost=${x.id}`),
          };
        });
      const s: Row[] = sets
        .filter((x: McqSet) => x.finished_at && x.result && x.result.total > 0)
        .map((x) => ({
          key: x.id,
          kind: "mcq" as const,
          icon: x.skill === "listening" ? Ear : BookOpen,
          title: x.skill === "listening" ? `Listening practice${x.accent ? ` · ${t(ACCENT_LABEL[x.accent])}` : ""}` : "Reading practice",
          sub: t({ en: `${x.result!.correct}/${x.result!.total} correct`, fr: `${x.result!.correct}/${x.result!.total} correctes` }),
          at: x.started_at,
          score: x.result!.nclc,
          go: async () => {
            const n = await data.startMcqSet({ skill: x.skill, mode: x.mode, accent: x.accent, speed: x.speed, noise: x.noise, context: "practice", fixedItems: x.responses.map((r) => r.item_id), timeLimitSec: x.time_limit_sec, ghostOf: x.id });
            return `/app/sets/${n.id}`;
          },
        }));
      setRows([...a, ...s].sort((p, q) => q.at.localeCompare(p.at)));
    })();
  }, [t]);

  async function race(r: Row) {
    setBusy(r.key);
    router.push(await r.go());
  }

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Train", fr: "Pratique" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#9b8cff]/40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-10 h-72 w-72 rounded-full bg-teal/25 blur-3xl" aria-hidden />
        <div className="relative max-w-2xl">
          <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity }} className="grid h-14 w-14 place-items-center rounded-2xl bg-[#9b8cff]/25 text-[#c4b5fd]">
            <Ghost size={28} />
          </motion.div>
          <h1 className="mt-5 text-[2.3rem] font-semibold leading-[1.03] tracking-[-0.03em]">
            Beat your score. <span className="font-display font-normal italic text-[#c4b5fd]">{t({ en: "Race the person you were.", fr: "Faites la course contre votre ancien vous." })}</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/65">{t({ en: "Pick something you did before, redo exactly the same task, and see the difference side by side — score, speed, errors and more.", fr: "Choisissez une tâche déjà faite, refaites exactement la même, et comparez côte à côte — score, vitesse, erreurs et plus." })}</p>
        </div>
      </section>

      {!rows ? (
        <div className="h-64 animate-pulse rounded-[24px] bg-white" />
      ) : !rows.length ? (
        <div className="rounded-[24px] border border-dashed border-navy/15 bg-white p-10 text-center text-[14px] text-slate-ink">
          {t({ en: "Nothing to race yet — finish any scored task or set first.", fr: "Rien à rejouer pour l’instant — terminez d’abord une tâche ou une série notée." })}{" "}
          <Link href="/app/train" className="font-medium text-teal hover:underline">
            {t({ en: "Go to Train", fr: "Aller à Pratique" })}
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((r, i) => (
            <motion.div key={r.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }} className="flex items-center gap-3 rounded-[20px] border border-navy/[0.06] bg-white p-4">
              <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white", r.kind === "writing" ? "bg-gradient-to-br from-gold to-[#f59e0b]" : r.kind === "speaking" ? "bg-gradient-to-br from-maple to-maple-400" : "bg-gradient-to-br from-teal to-aqua")}>
                <r.icon size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14.5px] font-semibold text-navy">{r.title}</div>
                <div className="text-[12px] text-slate-ink">
                  {r.sub} · {new Date(r.at).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", day: "numeric" })}
                </div>
              </div>
              {r.score != null && <span className="font-display text-2xl text-navy">{r.score.toFixed(1)}</span>}
              <button onClick={() => race(r)} disabled={!!busy} aria-label={`Race ${r.title}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#9b8cff]/15 px-3.5 text-[13px] font-semibold text-[#4c3fd1] transition hover:bg-[#9b8cff]/25 disabled:opacity-50">
                {busy === r.key ? <Loader2 size={14} className="animate-spin" /> : <Ghost size={14} />} {t({ en: "Race", fr: "Rejouer" })}
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
