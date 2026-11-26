"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowDown, ArrowUp, Flag, Info, Keyboard, Loader2, Mic, Scale, Send, Square, Swords, Timer, Trophy, Volume2 } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { speak } from "@/lib/speaking/tts";
import { aiScore, peerScore, peerWeight, PEER_CAP } from "@/lib/duels/league";
import type { DuelSubmission } from "@/lib/types";
import { cn } from "@/lib/cn";

type Home = Awaited<ReturnType<typeof data.getDuelHome>>;
type Pair = Awaited<ReturnType<typeof data.getDuelPair>>;

export default function DuelsPage() {
  const { t } = useI18n();
  const [home, setHome] = useState<Home | null>(null);
  const [pair, setPair] = useState<Pair | undefined>(undefined);
  const [showEn, setShowEn] = useState(false);
  const load = async () => {
    const [h, p] = await Promise.all([data.getDuelHome(), data.getDuelPair()]);
    setHome(h);
    setPair(p);
  };
  useEffect(() => {
    void load();
  }, []);

  if (!home) return <div className="h-72 animate-pulse rounded-[30px] bg-white" />;
  const { season, league, prompt, mine, table } = home;
  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Practice", fr: "Pratique" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full blur-3xl" style={{ background: `${league.color}55` }} aria-hidden />
        <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-maple/25 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-white/55">
              <Swords size={14} /> Examiner Duels · {t({ en: `Season ${season.number} · week ${season.week}/4`, fr: `Saison ${season.number} · semaine ${season.week}/4` })}
            </div>
            <h1 className="mt-3 text-[2.2rem] font-semibold leading-[1.04] tracking-[-0.03em]">
              {t({ en: "Same prompt. Same league.", fr: "Même sujet. Même ligue." })} <span className="font-display font-normal italic" style={{ color: league.color }}>{t({ en: "Best argument wins.", fr: "Le meilleur argument gagne." })}</span>
            </h1>
            <p className="mt-3 text-[15px] text-white/65">{t({ en: "Answer this week’s prompt out loud, then judge others. Your score is the AI examiner’s mark plus peer votes — and votes never count for more than 30%.", fr: "Répondez au sujet de la semaine à voix haute, puis jugez les autres. Votre score = la note de l’examinateur IA + les votes — qui ne comptent jamais pour plus de 30 %." })}</p>
          </div>
          <motion.div initial={{ rotate: -8, scale: 0.8, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 14 }} className="rounded-[22px] p-5 text-center ring-1 ring-white/15" style={{ background: `linear-gradient(160deg, ${league.color}40, rgba(255,255,255,0.04))` }} data-testid="league">
            <Trophy size={30} className="mx-auto" style={{ color: league.color }} />
            <div className="mt-2 text-[1.3rem] font-semibold">{t({ en: `${league.en} league`, fr: `Ligue ${league.fr}` })}</div>
            <div className="mt-0.5 text-[12px] text-white/55">{t({ en: `${season.days_left} days left in the season`, fr: `${season.days_left} jours avant la fin de saison` })}</div>
          </motion.div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="duel-prompt">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "This week’s prompt", fr: "Sujet de la semaine" })}</span>
              <button onClick={() => setShowEn(!showEn)} className="text-[12px] text-slate-ink hover:text-navy">
                EN · {showEn ? t({ en: "hide", fr: "masquer" }) : t({ en: "show translation", fr: "voir la traduction" })}
              </button>
            </div>
            <h2 className="mt-2 font-display text-[1.6rem] leading-snug text-navy">{prompt.title_fr}</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-navy">{prompt.prompt_fr}</p>
            {showEn && <p className="mt-1.5 text-[13.5px] text-slate-ink">{prompt.prompt_en}</p>}
            <div className="mt-4">{mine ? <MyEntry s={mine} /> : <Answer speakSec={prompt.speak_sec} onDone={load} />}</div>
          </section>
          <Judge pair={pair} votesCast={home.votes_cast} onVoted={load} />
        </div>

        <section className="h-fit rounded-[24px] border border-navy/[0.06] bg-white p-5" data-testid="standings">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <Trophy size={16} style={{ color: league.color }} /> {t({ en: `${league.en} league table`, fr: `Classement ${league.fr}` })}
          </h2>
          <p className="mb-3 text-[12px] text-slate-ink">{t({ en: "Average duel points per round played. Top 20% move up at the end of the season, bottom 20% move down.", fr: "Points moyens par manche jouée. Les 20 % du haut montent en fin de saison, les 20 % du bas descendent." })}</p>
          <ol className="space-y-1">
            {table.map((r, i) => (
              <motion.li key={r.id} layout initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px]", r.mine ? "bg-navy text-white" : "hover:bg-light")}>
                <span className="w-5 font-mono text-[12px] opacity-60">{r.rank}</span>
                <span className="flex-1 truncate font-medium">
                  {r.mine ? t({ en: "You", fr: "Vous" }) : r.alias} {r.sample && <span className={cn("ml-1 text-[10px] uppercase tracking-wider", r.mine ? "text-white/50" : "text-slate-ink")}>{t({ en: "sample", fr: "exemple" })}</span>}
                </span>
                {r.zone === "promote" && <ArrowUp size={14} className="text-mint" aria-label="promotion zone" />}
                {r.zone === "relegate" && <ArrowDown size={14} className="text-maple-400" aria-label="relegation zone" />}
                <span className={cn("text-[11px]", r.mine ? "text-white/55" : "text-slate-ink")}>{r.rounds}×</span>
                <span className="w-12 text-right font-mono font-semibold">{r.points}</span>
              </motion.li>
            ))}
          </ol>
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-slate-ink">
            <Info size={12} className="mt-0.5 shrink-0" /> {t({ en: "Preview: other players and their votes are sample learners. The AI score is the preview scorer applied to your transcript.", fr: "Aperçu : les autres joueurs et leurs votes sont des apprenants exemples. Le score IA est le correcteur d’aperçu appliqué à votre transcription." })}
          </p>
        </section>
      </div>
    </div>
  );
}

function MyEntry({ s }: { s: DuelSubmission }) {
  const { t } = useI18n();
  const w = peerWeight(s.votes);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-2xl bg-light/60 p-4" data-testid="my-entry">
      {s.hidden ? (
        <p className="rounded-xl bg-maple/[0.07] px-3 py-2 text-[13px] text-maple">{t({ en: "Your answer is held for review by our moderators (it may mention exam content or contact details). It won’t be shown to others until cleared.", fr: "Votre réponse est en attente de modération (contenu d’examen ou coordonnées possibles). Elle ne sera pas montrée avant validation." })}</p>
      ) : null}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white p-3">
          <div className="text-[11px] text-slate-ink">{t({ en: "AI examiner", fr: "Examinateur IA" })}</div>
          <div className="font-display text-2xl text-navy">{s.ai_nclc.toFixed(1)}</div>
          <div className="text-[10.5px] text-slate-ink">NCLC · {Math.round((1 - w) * 100)}%</div>
        </div>
        <div className="rounded-xl bg-white p-3">
          <div className="text-[11px] text-slate-ink">{t({ en: "Peer votes", fr: "Votes des pairs" })}</div>
          <div className="font-display text-2xl text-navy">
            {s.wins}/{s.votes}
          </div>
          <div className="text-[10.5px] text-slate-ink">
            {t({ en: "weight", fr: "poids" })} {Math.round(w * 100)}% / {PEER_CAP * 100}%
          </div>
        </div>
        <div className="rounded-xl bg-navy p-3 text-white">
          <div className="text-[11px] text-white/60">{t({ en: "Duel points", fr: "Points" })}</div>
          <div className="font-display text-2xl">{s.points}</div>
          <div className="text-[10.5px] text-white/50">
            {Math.round(aiScore(s.ai_nclc))} · {Math.round(peerScore(s.wins, s.votes))}
          </div>
        </div>
      </div>
      <p className="line-clamp-3 font-display text-[1rem] leading-snug text-navy/80">« {s.text} »</p>
      <p className="text-[12px] text-slate-ink">{t({ en: "Votes keep arriving all week. Come back to judge more pairs — it sharpens your ear too.", fr: "Les votes arrivent toute la semaine. Revenez juger d’autres paires — ça affine aussi votre oreille." })}</p>
    </motion.div>
  );
}

function Answer({ speakSec, onDone }: { speakSec: number; onDone: () => void }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const canVoice = !!profile?.consent_voice;
  const [mode, setMode] = useState<"voice" | "typed">(canVoice ? "voice" : "typed");
  const [text, setText] = useState("");
  const [ms, setMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRecorder({ lang: "fr-CA" });
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function toggle() {
    if (rec.recording) {
      const out = await rec.stop();
      if (out) {
        setMs(out.durationMs);
        setText((x) => (x ? x + " " : "") + out.transcript);
      }
      return;
    }
    if (rec.status !== "ready" && !(await rec.request())) return setMode("typed");
    rec.start();
  }
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      await data.submitDuel({ text, input: mode, durationMs: ms });
      onDone();
    } catch (e) {
      setErr((e as Error).message === "TOO_SHORT" ? t({ en: "Say a little more — at least 25 words.", fr: "Développez un peu — au moins 25 mots." }) : t({ en: "You’ve already answered this week.", fr: "Vous avez déjà répondu cette semaine." }));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3" data-testid="duel-answer">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-light p-1">
          <button onClick={() => canVoice && setMode("voice")} disabled={!canVoice} aria-pressed={mode === "voice"} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium", mode === "voice" ? "bg-white text-navy shadow-sm" : "text-slate-ink", !canVoice && "opacity-40")}>
            <Mic size={13} /> {t({ en: "Speak", fr: "Parler" })}
          </button>
          <button onClick={() => setMode("typed")} aria-pressed={mode === "typed"} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium", mode === "typed" ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
            <Keyboard size={13} /> {t({ en: "Type", fr: "Écrire" })}
          </button>
        </div>
        <span className="inline-flex items-center gap-1 text-[12px] text-slate-ink">
          <Timer size={13} /> {t({ en: `about ${speakSec / 60} minutes`, fr: `environ ${speakSec / 60} minutes` })}
        </span>
      </div>
      {mode === "voice" && (
        <div className="flex items-center gap-3">
          <motion.button whileTap={{ scale: 0.94 }} onClick={toggle} className={cn("relative grid h-14 w-14 place-items-center rounded-full text-white", rec.recording ? "bg-maple" : "bg-navy")} aria-label={rec.recording ? "stop" : "record"}>
            {rec.recording && <span className="absolute inset-0 animate-ping rounded-full bg-maple/40" />}
            {rec.recording ? <Square size={18} className="fill-current" /> : <Mic size={20} />}
          </motion.button>
          <span className="text-[13px] text-slate-ink">{rec.recording ? t({ en: "Recording… tap to stop", fr: "Enregistrement… touchez pour arrêter" }) : t({ en: "Tap to record. Your words appear below to check.", fr: "Touchez pour enregistrer. Vos mots apparaissent ci-dessous." })}</span>
        </div>
      )}
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={mode === "voice" ? t({ en: "Your transcript appears here — fix anything the recogniser misheard.", fr: "Votre transcription apparaît ici — corrigez ce qui a été mal compris." }) : t({ en: "Say it out loud, then type what you said.", fr: "Dites-le à voix haute, puis écrivez ce que vous avez dit." })} aria-label="your answer" className="w-full rounded-2xl border border-navy/10 p-3.5 text-[14.5px] leading-relaxed text-navy outline-none focus:border-teal" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cn("font-mono text-[12px]", words >= 25 ? "text-emerald-700" : "text-slate-ink")}>{words} {t({ en: "words", fr: "mots" })}</span>
        <button onClick={submit} disabled={busy || words < 25} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-35" data-testid="submit-duel">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {t({ en: "Enter the duel", fr: "Entrer en duel" })}
        </button>
      </div>
      {err && <p className="text-[13px] text-maple">{err}</p>}
    </div>
  );
}

function Judge({ pair, votesCast, onVoted }: { pair: Pair | undefined; votesCast: number; onVoted: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [reported, setReported] = useState<string | null>(null);
  return (
    <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="judge">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold text-navy">
          <Scale size={16} className="text-teal" /> {t({ en: "Judge a pair", fr: "Jugez une paire" })}
        </h2>
        <span className="text-[12px] text-slate-ink">
          {votesCast} {t({ en: "votes cast", fr: "votes donnés" })}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-slate-ink">{t({ en: "Which answer would convince you more? Names and scores stay hidden.", fr: "Quelle réponse vous convaincrait le plus ? Noms et scores restent cachés." })}</p>
      <AnimatePresence mode="wait">
        {pair === undefined ? (
          <div key="l" className="mt-4 h-40 animate-pulse rounded-2xl bg-light" />
        ) : pair === null ? (
          <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-2xl bg-mint/10 px-4 py-6 text-center text-[14px] text-emerald-800">
            {t({ en: "You’ve judged every pair for now — thank you!", fr: "Vous avez jugé toutes les paires pour l’instant — merci !" })}
          </motion.p>
        ) : (
          <motion.div key={pair[0].id + pair[1].id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="mt-4 grid gap-3 md:grid-cols-2">
            {pair.map((a, i) => (
              <div key={a.id} className="flex flex-col rounded-2xl bg-light/60 p-4" data-testid="duel-option">
                <div className="flex items-center justify-between text-[12px] font-semibold text-slate-ink">
                  <span>{i === 0 ? "A" : "B"}</span>
                  <span className="flex items-center gap-2">
                    <button onClick={() => speak(a.text, { accent: "qc", style: "neutral", speed: 1, gender: i === 0 ? "f" : "m" })} aria-label="listen" className="hover:text-navy">
                      <Volume2 size={14} />
                    </button>
                    <button
                      onClick={async () => {
                        await data.reportDuel(a.id, "inappropriate");
                        setReported(a.id);
                      }}
                      aria-label="report"
                      className={cn("hover:text-maple", reported === a.id && "text-maple")}
                    >
                      <Flag size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-2 flex-1 font-display text-[1.02rem] leading-relaxed text-navy">{a.text}</p>
                <button
                  onClick={async () => {
                    setBusy(a.id);
                    await data.voteDuel(pair[0].id, pair[1].id, a.id);
                    setBusy(null);
                    onVoted();
                  }}
                  disabled={busy != null}
                  className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-navy text-[13.5px] font-semibold text-white disabled:opacity-50"
                  data-testid="vote"
                >
                  {busy === a.id && <Loader2 size={14} className="animate-spin" />} {t({ en: `${i === 0 ? "A" : "B"} is more convincing`, fr: `${i === 0 ? "A" : "B"} est plus convaincant` })}
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {reported && <p className="mt-2 text-[12px] text-slate-ink">{t({ en: "Reported to our moderators. Thank you.", fr: "Signalé aux modérateurs. Merci." })}</p>}
    </section>
  );
}
