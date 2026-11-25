"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, Gift, HandHeart, ImageIcon, Info, Loader2, ScanText, Sparkles, Timer, Upload, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { SCORE_RANGE, toNclc, nclcLabel, type ConvExam } from "@/lib/core/nclc";
import { ISSUE_TEXT } from "@/components/strategist/ScoreTranslator";
import { SKILL_HUE, SKILL_ICON, SKILL_NAME, SKILLS4, Toggle } from "@/components/trust/bits";
import { formatPrice } from "@/components/billing/Paywall";
import type { Prefill } from "@/lib/trust/ocr";
import type { Certificate, RewardChoice, Skill, TrustSettings } from "@/lib/types";
import { cn } from "@/lib/cn";

const MAX_BYTES = 10 * 1024 * 1024;
const today = () => new Date().toISOString().slice(0, 10);

export default function NewCertificatePage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const startedAt = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const [settings, setSettings] = useState<TrustSettings | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [fromDoc, setFromDoc] = useState<Set<string>>(new Set());
  const [exam, setExam] = useState<ConvExam>("TEF_CANADA");
  const [date, setDate] = useState("");
  const [scores, setScores] = useState<Record<Skill, string>>({ listening: "", reading: "", writing: "", speaking: "" });
  const [research, setResearch] = useState(true);
  const [wall, setWall] = useState(false);
  const [reward, setReward] = useState<RewardChoice>("free_month");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Certificate | null>(null);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    data.getTrustSettings().then(setSettings);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const results = useMemo(() => Object.fromEntries(SKILLS4.map((s) => [s, scores[s].trim() === "" ? null : toNclc(exam, s, Number(scores[s]))])) as Record<Skill, ReturnType<typeof toNclc> | null>, [scores, exam]);
  const entered = SKILLS4.filter((s) => results[s]);
  const valid = entered.length > 0 && entered.every((s) => results[s]!.ok) && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today();
  const elapsed = done ? Math.round((done.upload_ms ?? 0) / 1000) : Math.floor((now - startedAt.current) / 1000);

  async function pick(f: File | null) {
    setFileErr(null);
    if (!f) return;
    if (!(f.type === "application/pdf" || f.type.startsWith("image/"))) return setFileErr(t({ en: "Use a photo (JPG, PNG, HEIC) or a PDF.", fr: "Utilisez une photo (JPG, PNG, HEIC) ou un PDF." }));
    if (f.size > MAX_BYTES) return setFileErr(t({ en: "That file is over 10 MB.", fr: "Ce fichier dépasse 10 Mo." }));
    setFile(f);
    setReading(true);
    const p = await data.prefillCertificate(f);
    setPrefill(p);
    const got = new Set<string>();
    if (p.exam) (setExam(p.exam), got.add("exam"));
    if (p.test_date && p.test_date <= today()) (setDate(p.test_date), got.add("date"));
    if (Object.keys(p.scores).length) {
      setScores((s) => {
        const n = { ...s };
        for (const [k, v] of Object.entries(p.scores)) ((n[k as Skill] = String(v)), got.add(k));
        return n;
      });
    }
    setFromDoc(got);
    setReading(false);
  }

  async function submit() {
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      const raw: Partial<Record<Skill, number>> = {};
      for (const s of entered) raw[s] = Number(scores[s]);
      const c = await data.submitCertificate({ exam, test_date: date, raw_scores: raw, file, file_name: file?.name ?? null, consent_research: research, wall_opt_in: wall, reward_choice: reward, prefill_fields: fromDoc.size, upload_ms: Date.now() - startedAt.current });
      setDone(c);
    } catch {
      setErr(t({ en: "Something doesn’t add up — check the scores and the date.", fr: "Quelque chose cloche — vérifiez les scores et la date." }));
    }
    setBusy(false);
  }

  if (done) return <Done c={done} seconds={elapsed} onSee={() => router.push("/app/results")} />;

  const rewardMode = settings?.reward ?? "choice";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/app/results" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
          <ArrowLeft size={15} /> {t({ en: "Your results", fr: "Vos résultats" })}
        </Link>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[12px]", elapsed < 120 ? "bg-mint/15 text-emerald-700" : "bg-light text-slate-ink")} aria-label="elapsed">
          <Timer size={13} /> {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </span>
      </div>
      <header>
        <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Share your real result", fr: "Partagez votre vrai résultat" })}</h1>
        <p className="mt-1 text-slate-ink">{t({ en: "About two minutes. It shows how close our predictions were — and helps the next learner trust (or question) their score.", fr: "Environ deux minutes. Cela montre à quel point nos prédictions étaient justes — et aide le prochain apprenant à faire confiance (ou non) à son score." })}</p>
      </header>

      {/* 1 · document */}
      <Step n={1} title={t({ en: "Your certificate", fr: "Votre attestation" })} done={!!file}>
        {!file ? (
          <label
            onDragOver={(e) => (e.preventDefault(), setDrag(true))}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void pick(e.dataTransfer.files?.[0] ?? null);
            }}
            className={cn("group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-dashed px-6 py-10 text-center transition", drag ? "border-teal bg-teal/[0.06]" : "border-navy/15 hover:border-navy/30 hover:bg-light/50")}
          >
            <motion.span animate={{ y: drag ? -4 : 0 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-navy to-teal text-white shadow-lg">
              <Upload size={22} />
            </motion.span>
            <span className="text-[15px] font-semibold text-navy">{t({ en: "Drop a photo or PDF of your results", fr: "Déposez une photo ou un PDF de vos résultats" })}</span>
            <span className="text-[12.5px] text-slate-ink">{t({ en: "JPG, PNG, HEIC or PDF · up to 10 MB · private — only you and our verification team see it", fr: "JPG, PNG, HEIC ou PDF · 10 Mo max · privé — seuls vous et l’équipe de vérification le voyez" })}</span>
            <input type="file" accept="image/*,application/pdf" className="sr-only" aria-label="certificate file" onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
          </label>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl bg-light/70 p-3.5">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-navy">{file.type === "application/pdf" ? <FileText size={19} /> : <ImageIcon size={19} />}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium text-navy">{file.name}</div>
              <div className="text-[12px] text-slate-ink">{(file.size / 1024).toFixed(0)} KB</div>
            </div>
            <button onClick={() => (setFile(null), setPrefill(null), setFromDoc(new Set()))} aria-label={t({ en: "Remove file", fr: "Retirer le fichier" })} className="grid h-9 w-9 place-items-center rounded-xl text-slate-ink hover:bg-white">
              <X size={16} />
            </button>
          </div>
        )}
        {fileErr && <p className="mt-2 text-[13px] text-maple">{fileErr}</p>}
        <AnimatePresence>
          {(reading || prefill) && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className={cn("mt-3 flex items-start gap-3 rounded-2xl px-4 py-3 text-[13.5px]", reading ? "bg-teal/[0.07] text-navy" : prefill && prefill.found > 0 ? "bg-mint/10 text-emerald-900" : "bg-gold/15 text-[#7a5300]")} data-testid="prefill-status">
                {reading ? <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin text-teal" /> : <ScanText size={16} className="mt-0.5 shrink-0" />}
                <span>
                  {reading
                    ? t({ en: "Reading your document…", fr: "Lecture de votre document…" })
                    : prefill!.found > 0
                      ? t({ en: `We filled ${prefill!.found} field${prefill!.found > 1 ? "s" : ""} from your document. Please check each one against the certificate.`, fr: `Nous avons rempli ${prefill!.found} champ${prefill!.found > 1 ? "s" : ""} à partir du document. Vérifiez chacun avec l’attestation.` })
                      : prefill!.had_text
                        ? t({ en: "We couldn’t find the scores in this file — type them below.", fr: "Nous n’avons pas trouvé les scores dans ce fichier — saisissez-les ci-dessous." })
                        : t({ en: "This looks like a photo or a scan, so there’s no text to read yet. Type the four scores below — it takes about 30 seconds.", fr: "C’est une photo ou un scan : pas de texte à lire pour l’instant. Saisissez les quatre scores ci-dessous — environ 30 secondes." })}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {!file && <p className="mt-2 text-[12px] text-slate-ink">{t({ en: "No file handy? You can still enter your scores — but we can only verify (and reward) results with a document.", fr: "Pas de fichier ? Vous pouvez saisir vos scores — mais seuls les résultats avec document sont vérifiés (et récompensés)." })}</p>}
      </Step>

      {/* 2 · scores */}
      <Step n={2} title={t({ en: "Check your scores", fr: "Vérifiez vos scores" })} done={valid}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel text={t({ en: "Exam", fr: "Examen" })} doc={fromDoc.has("exam")} />
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-light p-1">
              {(["TEF_CANADA", "TCF_CANADA"] as ConvExam[]).map((e) => (
                <button key={e} type="button" onClick={() => setExam(e)} aria-pressed={exam === e} className={cn("rounded-lg py-2 text-[13.5px] font-medium transition", exam === e ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
                  {e === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel text={t({ en: "Test date", fr: "Date de l’examen" })} doc={fromDoc.has("date")} />
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} aria-label="test date" className="h-11 w-full rounded-xl border border-navy/10 px-3 text-[14px] text-navy outline-none focus:border-teal" />
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SKILLS4.map((s, i) => {
            const r = results[s];
            const Icon = SKILL_ICON[s];
            const range = SCORE_RANGE[exam][s];
            return (
              <motion.div key={s} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("rounded-2xl border p-3.5 transition", r && !r.ok ? "border-maple/40 bg-maple/[0.03]" : fromDoc.has(s) ? "border-teal/40 bg-teal/[0.04]" : "border-navy/[0.08]")}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy">
                    <span className="grid h-7 w-7 place-items-center rounded-lg text-white" style={{ background: SKILL_HUE[s] }}>
                      <Icon size={14} />
                    </span>
                    {t(SKILL_NAME[s])}
                  </span>
                  {fromDoc.has(s) && <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[10.5px] font-semibold text-teal">{t({ en: "from document", fr: "du document" })}</span>}
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <input inputMode="numeric" value={scores[s]} onChange={(e) => setScores({ ...scores, [s]: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} placeholder={`${range.min}–${range.max}`} aria-label={`${s} score`} className="h-11 w-28 rounded-xl border border-navy/10 px-3 font-mono text-[16px] text-navy outline-none focus:border-teal" />
                  <AnimatePresence mode="popLayout">
                    {r?.ok && (
                      <motion.span key={r.nclc} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-flex items-center gap-1 rounded-xl bg-navy px-3 py-2 text-[13px] font-semibold text-white">
                        NCLC <span className="font-mono">{nclcLabel(r.nclc)}</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                {r && !r.ok && <p className="mt-1.5 text-[12px] text-maple">{t(ISSUE_TEXT[r.issue])}</p>}
              </motion.div>
            );
          })}
        </div>
        {date > today() && <p className="mt-2 text-[12.5px] text-maple">{t({ en: "The test date can’t be in the future.", fr: "La date d’examen ne peut pas être dans le futur." })}</p>}
      </Step>

      {/* 3 · sharing & reward */}
      <Step n={3} title={t({ en: "Sharing & thank-you", fr: "Partage et remerciement" })} done={false}>
        <div className="space-y-4">
          <Toggle on={research} onChange={setResearch} label={t({ en: "Use my result to improve scoring accuracy", fr: "Utiliser mon résultat pour améliorer la précision" })} hint={t({ en: "Anonymised. Pairs your real levels with our earlier predictions.", fr: "Anonymisé. Associe vos vrais niveaux à nos prédictions antérieures." })} testId="consent-research" />
          <Toggle on={wall} onChange={setWall} label={t({ en: "Add my story to the Results Wall", fr: "Ajouter mon parcours au mur des résultats" })} hint={t({ en: "Only after verification. No name — just levels, weeks and your first language.", fr: "Seulement après vérification. Aucun nom — seulement niveaux, semaines et langue maternelle." })} testId="wall-opt-in" />
        </div>
        {settings && (
          <div className="mt-5">
            <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "Our thank-you, after verification", fr: "Notre merci, après vérification" })}</div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(rewardMode === "choice" ? (["free_month", "donation"] as RewardChoice[]) : [rewardMode as RewardChoice]).map((r) => {
                const on = rewardMode !== "choice" || reward === r;
                const Icon = r === "free_month" ? Gift : HandHeart;
                return (
                  <button key={r} type="button" onClick={() => setReward(r)} aria-pressed={on} className={cn("flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition", on ? "border-navy bg-navy/[0.03]" : "border-navy/[0.08] hover:border-navy/25")}>
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", r === "free_month" ? "bg-gold/25 text-[#7a5300]" : "bg-maple/10 text-maple")}>
                      <Icon size={18} />
                    </span>
                    <span>
                      <span className="block font-semibold text-navy">{r === "free_month" ? t({ en: "One free month", fr: "Un mois gratuit" }) : t({ en: `We donate ${formatPrice(settings.donation_cents, locale)}`, fr: `Nous donnons ${formatPrice(settings.donation_cents, locale)}` })}</span>
                      <span className="block text-[12.5px] text-slate-ink">{r === "free_month" ? t({ en: "Sprint access, or 30 days added to your plan.", fr: "Accès Sprint, ou 30 jours ajoutés à votre forfait." }) : t({ en: `To ${settings.donation_partner}, in your name.`, fr: `À ${settings.donation_partner}, en votre nom.` })}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {!file && <p className="mt-2 text-[12px] text-slate-ink">{t({ en: "The thank-you needs a document to verify.", fr: "Le remerciement demande un document à vérifier." })}</p>}
          </div>
        )}
      </Step>

      {err && <p className="text-[13px] text-maple">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={submit} disabled={!valid || busy} className="ring-conic inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-6 text-[15px] font-semibold text-white disabled:opacity-35" data-testid="submit-certificate">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {t({ en: "Submit my result", fr: "Envoyer mon résultat" })}
        </button>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-ink">
          <Info size={13} /> {t({ en: "Scores are converted to NCLC with the official tables.", fr: "Les scores sont convertis en NCLC avec les tables officielles." })}
        </span>
      </div>
    </div>
  );
}

function FieldLabel({ text, doc }: { text: string; doc: boolean }) {
  const { t } = useI18n();
  return (
    <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-medium text-slate-ink">
      {text}
      {doc && <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[10.5px] font-semibold text-teal">{t({ en: "from document", fr: "du document" })}</span>}
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.08 }} className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 font-semibold text-navy">
        <span className={cn("grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold transition", done ? "bg-mint text-white" : "bg-light text-navy")}>{done ? <Check size={14} strokeWidth={3} /> : n}</span>
        {title}
      </h2>
      {children}
    </motion.section>
  );
}

function Done({ c, seconds, onSee }: { c: Certificate; seconds: number; onSee: () => void }) {
  const { t } = useI18n();
  const [pairs, setPairs] = useState<Awaited<ReturnType<typeof data.listResultPairs>>>([]);
  useEffect(() => {
    data.listResultPairs().then((p) => setPairs(p.filter((x) => x.certificate_id === c.id)));
  }, [c.id]);
  return (
    <div className="mx-auto max-w-2xl">
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-8 text-center text-white sm:p-10" data-testid="certificate-done">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-mint/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        {Array.from({ length: 14 }).map((_, i) => (
          <motion.span key={i} className="absolute h-2 w-2 rounded-sm" style={{ left: `${8 + i * 6.5}%`, top: "38%", background: ["#f6c453", "#34d399", "#ff4458", "#5fd4f4"][i % 4] }} initial={{ y: 0, opacity: 0 }} animate={{ y: [-10, -120 - (i % 4) * 30, 40], opacity: [0, 1, 0], rotate: 220 }} transition={{ duration: 1.8, delay: 0.1 + i * 0.04 }} aria-hidden />
        ))}
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-mint text-white">
          <Sparkles size={28} />
        </motion.div>
        <h1 className="relative mt-5 text-[1.8rem] font-semibold tracking-tight">{t({ en: "Thank you — that really helps.", fr: "Merci — ça aide vraiment." })}</h1>
        <p className="relative mx-auto mt-2 max-w-md text-[14.5px] text-white/65">
          {c.file_path
            ? t({ en: "Our team will check the document. Your thank-you is applied as soon as it’s verified.", fr: "Notre équipe va vérifier le document. Votre remerciement est appliqué dès la vérification." })
            : t({ en: "Saved as self-reported. Add a document any time to get it verified.", fr: "Enregistré comme autodéclaré. Ajoutez un document plus tard pour le faire vérifier." })}
        </p>
        <p className="relative mt-3 font-mono text-[12px] text-white/45">
          {t({ en: "Done in", fr: "Terminé en" })} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </p>
        {pairs.some((p) => p.predicted != null) && (
          <div className="relative mx-auto mt-6 max-w-md space-y-2 text-left" data-testid="results-loop">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">{t({ en: "How close were we?", fr: "Étions-nous proches ?" })}</div>
            {pairs.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-[13.5px]">
                <span>{t(SKILL_NAME[p.skill])}</span>
                <span className="font-mono">
                  {p.predicted != null ? (
                    <>
                      <span className="text-white/50">{p.predicted.toFixed(1)}</span> → <b>{p.actual}</b> <span className={cn("ml-1 text-[11.5px]", p.abs_err! <= 1 ? "text-mint" : "text-maple-300")}>±{p.abs_err!.toFixed(1)}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-white/40">{t({ en: "no prediction", fr: "pas de prédiction" })}</span> · <b>{p.actual}</b>
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
        <button onClick={onSee} className="relative mt-7 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-[15px] font-semibold text-ink-900">
          {t({ en: "See your results", fr: "Voir vos résultats" })} <ArrowRight size={16} />
        </button>
      </section>
    </div>
  );
}
