"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Info, Loader2, Radar, ShieldAlert, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ALL_BLUEPRINTS } from "@/lib/blueprints";
import { screenNote, THEME_CATEGORIES, THEME_NAME, type ThemeCat } from "@/lib/themes/radar";
import type { ThemeReport } from "@/lib/types";
import { cn } from "@/lib/cn";

const FACES = ["😌", "🙂", "😐", "😬", "🥵"];
type Radar = Awaited<ReturnType<typeof data.getThemeRadar>>;

export default function ThemeRadarPage() {
  const { t } = useI18n();
  const [exam, setExam] = useState<ThemeReport["exam"]>("TEF_CANADA");
  const [date, setDate] = useState("");
  const [task, setTask] = useState("");
  const [theme, setTheme] = useState<ThemeCat | null>(null);
  const [diff, setDiff] = useState(3);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ThemeReport | null>(null);
  const [radar, setRadar] = useState<Radar | null>(null);
  const [mine, setMine] = useState<ThemeReport[]>([]);

  const load = () => Promise.all([data.getThemeRadar(), data.listMyThemeReports()]).then(([r, m]) => (setRadar(r), setMine(m)));
  useEffect(() => {
    void load();
  }, []);
  const tasks = useMemo(() => ALL_BLUEPRINTS.filter((b) => b.exam === exam), [exam]);
  const screen = screenNote(note);
  const today = new Date().toISOString().slice(0, 10);
  const valid = !!theme && !!task && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;

  async function submit() {
    if (!valid || !theme) return;
    setBusy(true);
    const r = await data.submitThemeReport({ exam, test_date: date, task, theme, difficulty: diff, note: note.trim() || null });
    setDone(r);
    setBusy(false);
    void load();
  }

  return (
    <div className="space-y-5">
      <Link href="/app/results" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Your results", fr: "Vos résultats" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -left-16 -top-20 h-72 w-72 rounded-full bg-aqua/25 blur-3xl" aria-hidden />
        <motion.div className="absolute -right-10 top-6 h-56 w-56 rounded-full border border-white/10" animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: "linear" }} aria-hidden>
          <span className="absolute left-1/2 top-0 h-1/2 w-px origin-bottom bg-gradient-to-t from-aqua/70 to-transparent" />
        </motion.div>
        <div className="relative max-w-2xl">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-teal to-aqua">
            <Radar size={26} />
          </div>
          <h1 className="mt-5 text-[2.2rem] font-semibold leading-[1.04] tracking-[-0.03em]">
            Exam topics. <span className="font-display font-normal italic text-aqua">{t({ en: "Help the next person prepare.", fr: "Aidez la prochaine personne à se préparer." })}</span>
          </h1>
          <p className="mt-3 text-[15px] text-white/65">{t({ en: "Just took the exam? Tell us the topic area and task type — never the questions themselves. Reports shape the practice topics we write next.", fr: "Vous venez de passer l’examen ? Indiquez le domaine et le type de tâche — jamais les questions elles-mêmes. Vos réponses orientent les sujets d’entraînement." })}</p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <AnimatePresence mode="wait">
          {done ? (
            <motion.section key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-[24px] border border-navy/[0.06] bg-white p-8 text-center" data-testid="radar-done">
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className={cn("mx-auto grid h-14 w-14 place-items-center rounded-full text-white", done.status === "accepted" ? "bg-mint" : "bg-gold")}>
                {done.status === "accepted" ? <Check size={26} /> : <ShieldAlert size={24} />}
              </motion.span>
              <h2 className="mt-4 text-xl font-semibold text-navy">{done.status === "accepted" ? t({ en: "Thank you — that helps.", fr: "Merci — ça aide." }) : t({ en: "We kept the theme, not the note.", fr: "Nous avons gardé le thème, pas la note." })}</h2>
              <p className="mx-auto mt-2 max-w-sm text-[14px] text-slate-ink">
                {done.status === "accepted"
                  ? t({ en: "Your report joins this week’s Exam topics.", fr: "Votre signalement rejoint le radar de la semaine." })
                  : t({ en: "Your note looked like it quoted the exam, which exam rules don’t allow — so the whole report was set aside. You can send it again without the note.", fr: "Votre note semblait citer l’examen, ce que les règles interdisent — le signalement a été mis de côté. Vous pouvez le renvoyer sans la note." })}
              </p>
              <button onClick={() => (setDone(null), setNote(""))} className="mt-5 inline-flex h-11 items-center rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
                {t({ en: "Report another task", fr: "Signaler une autre tâche" })}
              </button>
            </motion.section>
          ) : (
            <motion.section key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="radar-form">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium text-slate-ink">{t({ en: "Exam", fr: "Examen" })}</div>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-light p-1">
                    {(["TEF_CANADA", "TCF_CANADA"] as const).map((e) => (
                      <button key={e} onClick={() => (setExam(e), setTask(""))} aria-pressed={exam === e} className={cn("rounded-lg py-2 text-[13px] font-medium", exam === e ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
                        {e === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="text-[12.5px] font-medium text-slate-ink">
                  {t({ en: "Exam date", fr: "Date de l’examen" })}
                  <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-label="exam date" className="mt-1.5 h-10 w-full rounded-xl border border-navy/10 px-3 text-[14px] text-navy outline-none focus:border-teal" />
                </label>
              </div>
              <label className="block text-[12.5px] font-medium text-slate-ink">
                {t({ en: "Task type", fr: "Type de tâche" })}
                <select value={task} onChange={(e) => setTask(e.target.value)} aria-label="task type" className="mt-1.5 h-10 w-full rounded-xl border border-navy/10 bg-white px-3 text-[14px] text-navy outline-none focus:border-teal">
                  <option value="">{t({ en: "Choose…", fr: "Choisir…" })}</option>
                  {tasks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {t({ en: b.short_en, fr: b.short_fr })}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <div className="mb-1.5 text-[12.5px] font-medium text-slate-ink">{t({ en: "Topic area", fr: "Domaine du sujet" })}</div>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="topic area">
                  {THEME_CATEGORIES.map((c) => (
                    <motion.button key={c} whileTap={{ scale: 0.95 }} role="radio" aria-checked={theme === c} onClick={() => setTheme(c)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition", theme === c ? "border-navy bg-navy text-white" : "border-navy/10 text-navy hover:border-navy/30")}>
                      <span aria-hidden>{THEME_NAME[c].emoji}</span> {t(THEME_NAME[c])}
                    </motion.button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-[12.5px] font-medium text-slate-ink">
                  <span>{t({ en: "How hard did it feel?", fr: "Difficulté ressentie ?" })}</span>
                  <span className="text-lg" aria-hidden>
                    {FACES[diff - 1]}
                  </span>
                </div>
                <input type="range" min={1} max={5} value={diff} onChange={(e) => setDiff(Number(e.target.value))} aria-label="difficulty" className="w-full accent-[#14213d]" />
                <div className="flex justify-between text-[11px] text-slate-ink">
                  <span>{t({ en: "easy", fr: "facile" })}</span>
                  <span>{t({ en: "very hard", fr: "très difficile" })}</span>
                </div>
              </div>
              <label className="block text-[12.5px] font-medium text-slate-ink">
                {t({ en: "Anything about the format? (optional)", fr: "Une remarque sur le format ? (facultatif)" })}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder={t({ en: "e.g. “formal letter, had to give two arguments” — no questions, please", fr: "ex. « lettre formelle, deux arguments demandés » — pas de questions, svp" })} aria-label="format note" className={cn("mt-1.5 w-full rounded-xl border p-3 text-[14px] text-navy outline-none", screen.ok ? "border-navy/10 focus:border-teal" : "border-gold")} />
              </label>
              {!screen.ok && (
                <p className="flex items-start gap-2 rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] text-[#7a5300]" data-testid="note-warning">
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" /> {t({ en: "This looks like it quotes the exam. Describe the theme or format instead — exam rules don’t allow sharing questions.", fr: "Cela semble citer l’examen. Décrivez plutôt le thème ou le format — les règles interdisent de partager les questions." })}
                </p>
              )}
              <button onClick={submit} disabled={!valid || busy} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-6 text-[15px] font-semibold text-white disabled:opacity-35" data-testid="submit-radar">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {t({ en: "Send to the radar", fr: "Envoyer au radar" })}
              </button>
            </motion.section>
          )}
        </AnimatePresence>

        <section className="h-fit rounded-[24px] border border-navy/[0.06] bg-white p-5" data-testid="radar-weights">
          <h2 className="font-semibold text-navy">{t({ en: "This season’s radar", fr: "Le radar de la saison" })}</h2>
          <p className="mb-3 text-[12px] text-slate-ink">{t({ en: "Topic areas learners reported recently (newer reports weigh more).", fr: "Domaines signalés récemment (les plus récents comptent davantage)." })}</p>
          {!radar ? (
            <div className="h-48 animate-pulse rounded-xl bg-light" />
          ) : (
            <div className="space-y-2">
              {radar.weights.slice(0, 8).map((w, i) => (
                <div key={w.theme} className="flex items-center gap-2 text-[13px]">
                  <span className="w-5 text-center" aria-hidden>
                    {THEME_NAME[w.theme].emoji}
                  </span>
                  <span className="w-28 shrink-0 truncate text-navy">{t(THEME_NAME[w.theme])}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-light">
                    <motion.span className="block h-full rounded-full bg-gradient-to-r from-teal to-aqua" initial={{ width: 0 }} animate={{ width: `${(w.weight / radar.weights[0].weight) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6 }} />
                  </span>
                  <span className="w-10 text-right font-mono text-[11.5px] text-slate-ink">{Math.round(w.weight * 100)}%</span>
                </div>
              ))}
              <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-slate-ink">
                <Info size={12} className="mt-0.5 shrink-0" /> {t({ en: `${radar.n_reports} reports, including ${radar.n_sample} sample reports in this preview. Never a prediction of your exam.`, fr: `${radar.n_reports} signalements, dont ${radar.n_sample} exemples dans cet aperçu. Jamais une prédiction de votre examen.` })}
              </p>
            </div>
          )}
          {mine.length > 0 && (
            <div className="mt-4 border-t border-navy/[0.06] pt-3 text-[12.5px] text-slate-ink">
              {t({ en: "Your reports:", fr: "Vos signalements :" })} {mine.filter((m) => m.status === "accepted").length} {t({ en: "accepted", fr: "acceptés" })}
              {mine.some((m) => m.status === "rejected") && ` · ${mine.filter((m) => m.status === "rejected").length} ${t({ en: "set aside", fr: "mis de côté" })}`}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
