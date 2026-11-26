"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ban, CalendarRange, Check, EyeOff, Flag, Info, Loader2, LogOut, MessageCircle, Send, ShieldCheck, Sparkles, Trophy, Users, UserX } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { SKILL_LABEL, formatDate } from "@/lib/goals";
import { REASON_LABEL } from "@/lib/social/moderation";
import type { ChatMessage, Skill, SquadMember, SquadState } from "@/lib/types";
import { cn } from "@/lib/cn";

const SK: Skill[] = ["listening", "reading", "writing", "speaking"];

export default function SquadPage() {
  const { t } = useI18n();
  const [s, setS] = useState<SquadState | null>(null);
  const exposed = useRef(false);
  const load = useCallback(async () => {
    const st = await data.getSquadState();
    setS(st);
    if (!exposed.current) {
      exposed.current = true;
      data.track({ name: "experiment_exposure", props: { flag: "squad_vs_solo", variant: st.variant } });
    }
    return st;
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  // the matching job finishes shortly in the preview (production: within 24 h)
  useEffect(() => {
    if (s?.status !== "matching") return;
    const id = setInterval(async () => {
      const st = await load();
      if (st.status === "matched") data.track({ name: "squad_joined", props: { size: st.squad?.members.length ?? 0 } });
    }, 900);
    return () => clearInterval(id);
  }, [s?.status, load]);

  if (!s) return <div className="h-[560px] animate-pulse rounded-[28px] bg-white" />;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Squad", fr: "Escouade" })}</h1>
        <p className="text-slate-ink">{t({ en: "4–6 people sitting the same exam within two weeks of you.", fr: "4 à 6 personnes qui passent le même examen à deux semaines près." })}</p>
      </div>
      {s.variant === "solo" && s.status !== "matched" ? <SoloVariant /> : s.status === "matched" && s.squad ? <Matched s={s} reload={load} onChange={setS} /> : s.status === "matching" ? <Matching /> : <Join s={s} onChange={setS} />}
    </div>
  );
}

const ORBIT = ["#ff4458", "#5fd4f4", "#f6c453", "#34d399", "#9b8cff", "#3f9ccf"];
function Orbit({ spinning }: { spinning?: boolean }) {
  return (
    <div className="relative mx-auto h-48 w-48">
      {ORBIT.map((c, i) => {
        const a = (i / ORBIT.length) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink-900"
            style={{ background: c }}
            initial={{ x: 0, y: 0, opacity: 0 }}
            animate={spinning ? { x: [Math.cos(a) * 78, Math.cos(a + 0.6) * 56, Math.cos(a) * 78], y: [Math.sin(a) * 78, Math.sin(a + 0.6) * 56, Math.sin(a) * 78], opacity: [0.45, 1, 0.45] } : { x: Math.cos(a) * 78, y: Math.sin(a) * 78, opacity: 1 }}
            transition={spinning ? { duration: 1.8, repeat: Infinity, delay: i * 0.12 } : { delay: 0.2 + i * 0.08, type: "spring", stiffness: 120, damping: 14 }}
          />
        );
      })}
      <motion.div animate={{ rotate: 360 }} transition={{ duration: spinning ? 6 : 30, repeat: Infinity, ease: "linear" }} className="absolute inset-4 rounded-full border border-dashed border-white/20" />
      <div className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/10">
        <Users size={26} />
      </div>
    </div>
  );
}

function Join({ s, onChange }: { s: SquadState; onChange: (s: SquadState) => void }) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(s.visible);
  const [busy, setBusy] = useState(false);
  return (
    <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 px-6 py-12 text-center text-white sm:px-10">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-maple/30 blur-3xl" aria-hidden />
      <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-teal/30 blur-3xl" aria-hidden />
      <div className="relative">
        <Orbit />
        <h2 className="mt-8 text-[1.9rem] font-semibold leading-tight tracking-[-0.02em]">
          {s.status === "solo" ? t({ en: "Solo for now", fr: "En solo pour l’instant" }) : t({ en: "Practise alongside people on your timeline.", fr: "Pratiquez avec des gens sur le même calendrier." })}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[14.5px] text-white/65">
          {s.solo_reason === "no_exam"
            ? t({ en: "Pick your exam first — squads are matched by exam and date.", fr: "Choisissez d’abord votre examen — les escouades sont formées par examen et date." })
            : s.solo_reason === "too_few"
              ? t({ en: "Not enough people near your exam date and level yet. We keep looking and will tell you as soon as a squad forms.", fr: "Pas encore assez de personnes proches de votre date et de votre niveau. Nous continuons à chercher et vous préviendrons." })
              : t({ en: "Same exam, exam dates within two weeks, similar level. A shared meter, a weekly mock challenge and a moderated chat — no leaderboards.", fr: "Même examen, dates à deux semaines près, niveau proche. Un compteur partagé, un défi d’examen blanc hebdomadaire et un chat modéré — sans classement." })}
        </p>
        {s.solo_reason === "no_exam" ? (
          <Link href="/app/tools/exam-fit" className="mt-6 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 font-semibold text-ink-900">
            {t({ en: "Take the Exam Fit Test", fr: "Faire le test TEF ou TCF" })}
          </Link>
        ) : (
          <>
            <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} className="mx-auto mt-6 flex max-w-md items-start gap-3 rounded-2xl bg-white/[0.07] p-4 text-left ring-1 ring-white/15">
              <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md", visible ? "bg-mint text-ink-900" : "bg-white/15")}>{visible && <Check size={14} strokeWidth={3} />}</span>
              <span className="text-[13.5px] text-white/80">
                <span className="block font-semibold text-white">{t({ en: "Show my levels to my squad", fr: "Montrer mes niveaux à mon escouade" })}</span>
                {t({ en: "Optional. If off, squadmates see you as “private” — you still join the chat and challenge.", fr: "Facultatif. Sinon, vos coéquipiers vous voient « privé » — vous participez quand même au chat et au défi." })}
              </span>
            </button>
            <button
              onClick={async () => {
                setBusy(true);
                onChange(await data.joinSquadMatching({ visible }));
              }}
              disabled={busy}
              className="ring-conic mt-5 inline-flex h-14 items-center gap-2 rounded-2xl bg-white px-7 text-[16px] font-semibold text-ink-900 disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              {s.status === "solo" ? t({ en: "Try matching again", fr: "Relancer la recherche" }) : t({ en: "Find my squad", fr: "Trouver mon escouade" })}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Matching() {
  const { t } = useI18n();
  return (
    <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 px-6 py-14 text-center text-white">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-aqua/25 blur-3xl" aria-hidden />
      <div className="relative">
        <Orbit spinning />
        <h2 className="mt-8 text-2xl font-semibold">{t({ en: "Finding your squad…", fr: "Recherche de votre escouade…" })}</h2>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-white/60">{t({ en: "Looking for people sitting the same exam within two weeks of you, at a similar level. This usually takes less than a day.", fr: "Nous cherchons des personnes qui passent le même examen à deux semaines près, à un niveau proche. Cela prend en général moins d’une journée." })}</p>
      </div>
    </section>
  );
}

function SoloVariant() {
  const { t } = useI18n();
  return (
    <section className="rounded-[28px] border border-navy/[0.06] bg-white p-7 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-teal to-aqua text-white">
        <Users size={24} />
      </span>
      <h2 className="mt-4 text-xl font-semibold text-navy">{t({ en: "Your plan is solo for now", fr: "Votre plan est en solo pour l’instant" })}</h2>
      <p className="mx-auto mt-2 max-w-md text-[14px] text-slate-ink">{t({ en: "Squads are opening gradually. Your missions, streak and readiness work exactly the same on your own.", fr: "Les escouades ouvrent progressivement. Vos missions, votre série et votre préparation fonctionnent exactement pareil en solo." })}</p>
      <Link href="/app" className="mt-5 inline-flex h-11 items-center rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
        {t({ en: "Today’s missions", fr: "Missions du jour" })}
      </Link>
    </section>
  );
}

function MemberAvatar({ m, size = 40 }: { m: SquadMember; size?: number }) {
  const initials = m.name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white" style={{ width: size, height: size, background: m.is_me ? "linear-gradient(135deg,#ff4458,#c8102e)" : `linear-gradient(135deg,hsl(${m.hue} 70% 55%),hsl(${(m.hue + 40) % 360} 65% 42%))`, fontSize: size * 0.36 }}>
      {initials}
      {m.practised_today && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-mint ring-2 ring-white" />}
    </span>
  );
}

function weakestOf(m: SquadMember): { skill: Skill; v: number } | null {
  if (!m.levels) return null;
  const e = Object.entries(m.levels) as [Skill, number][];
  if (!e.length) return null;
  const [skill, v] = e.reduce((a, b) => (b[1] < a[1] ? b : a));
  return { skill, v };
}
const pct = (v: number) => `${Math.max(0, Math.min(1, (v - 3) / 7)) * 100}%`;

function Matched({ s, reload, onChange }: { s: SquadState; reload: () => Promise<SquadState>; onChange: (s: SquadState) => void }) {
  const { t, locale } = useI18n();
  const sq = s.squad!;
  const shown = sq.members.filter((m) => m.visible && m.levels && !s.blocked.includes(m.id));
  const avg = useMemo(
    () =>
      Object.fromEntries(
        SK.map((k) => {
          const vals = shown.map((m) => m.levels?.[k]).filter((v): v is number => v != null);
          return [k, vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0];
        }),
      ) as Record<Skill, number>,
    [shown],
  );
  const done = sq.members.filter((m) => m.mock_this_week).length;
  const me = sq.members.find((m) => m.is_me)!;
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-2xl bg-gold/15 px-4 py-3 text-[13px] text-[#7a5300]">
        <Info size={16} className="mt-0.5 shrink-0" />
        {t({ en: "Preview: your squadmates are sample learners until live matching opens. Your own data stays yours.", fr: "Aperçu : vos coéquipiers sont des apprenants fictifs en attendant l’ouverture du jumelage réel. Vos données restent les vôtres." })}
      </div>

      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-maple/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-10 h-72 w-72 rounded-full bg-teal/30 blur-3xl" aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">{t({ en: "Your squad", fr: "Votre escouade" })}</div>
            <h2 className="mt-2 font-display text-5xl leading-none" data-testid="squad-name">
              {sq.name}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2 text-[12.5px] text-white/70">
              <span className="rounded-full bg-white/10 px-3 py-1">{sq.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}</span>
              {sq.window_start && sq.window_end && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
                  <CalendarRange size={12} /> {formatDate(sq.window_start, locale, { month: "short", day: "numeric" })} – {formatDate(sq.window_end, locale, { month: "short", day: "numeric" })}
                </span>
              )}
              <span className="rounded-full bg-white/10 px-3 py-1">
                NCLC {sq.band} · {sq.members.length} {t({ en: "members", fr: "membres" })}
              </span>
            </div>
            <div className="mt-6 flex -space-x-2.5">
              {sq.members.map((m, i) => (
                <motion.span key={m.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06 }} title={m.name}>
                  <MemberAvatar m={m} size={46} />
                </motion.span>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] text-white/55">
              {sq.members.filter((m) => m.practised_today).length} {t({ en: "practised today", fr: "ont pratiqué aujourd’hui" })}
            </p>
          </div>
          <div className="rounded-[22px] bg-white/[0.05] p-5 ring-1 ring-white/10">
            <div className="mb-4 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
              <span>{t({ en: "Squad Level meter", fr: "Jauge de niveau de l’escouade" })}</span>
              <span className="normal-case tracking-normal text-white/45">{t({ en: `average of ${shown.length} sharing`, fr: `moyenne de ${shown.length} partages` })}</span>
            </div>
            <div className="space-y-3.5">
              {SK.map((k, i) => {
                const v = avg[k];
                return (
                  <div key={k}>
                    <div className="mb-1 flex justify-between text-[12.5px]">
                      <span className="text-white/75">{t(SKILL_LABEL[k])}</span>
                      <span className="font-mono text-white">{v ? v.toFixed(1) : "—"}</span>
                    </div>
                    <div className="relative h-2.5 rounded-full bg-white/10">
                      <span className="absolute -top-[3px] -bottom-[3px] w-px bg-gold" style={{ left: pct(7) }} />
                      <motion.div className={cn("h-full rounded-full", v >= 7 ? "bg-gradient-to-r from-teal to-mint" : "bg-gradient-to-r from-teal to-aqua")} initial={{ width: 0 }} animate={{ width: pct(v) }} transition={{ delay: 0.2 + i * 0.08, duration: 1 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-5">
          <section className="rounded-[24px] border border-gold/30 bg-gradient-to-br from-gold/12 to-white p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-gold to-maple text-white">
                <Trophy size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-navy">{t({ en: "This week’s squad challenge", fr: "Défi de la semaine" })}</div>
                <div className="text-[12.5px] text-slate-ink">{t({ en: "Everyone completes one Practice exam (full or output-only).", fr: "Chacun fait un examen blanc (complet ou production)." })}</div>
              </div>
              <span className="font-display text-3xl text-navy" aria-label="challenge progress">
                {done}/{sq.members.length}
              </span>
            </div>
            <div className="mt-4 flex gap-1.5">
              {sq.members.map((m) => (
                <motion.span key={m.id} className={cn("h-2 flex-1 rounded-full", m.mock_this_week ? "bg-gradient-to-r from-gold to-maple-400" : "bg-navy/[0.08]")} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ transformOrigin: "left" }} />
              ))}
            </div>
            {!me.mock_this_week && (
              <Link href="/app/mock" className="mt-4 inline-flex h-10 items-center rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white">
                {t({ en: "Do my mock", fr: "Faire mon examen blanc" })}
              </Link>
            )}
          </section>

          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
            <h3 className="font-semibold text-navy">{t({ en: "Members · weakest link", fr: "Membres · maillon faible" })}</h3>
            <div className="mt-3 space-y-3">
              {sq.members.map((m) => {
                const w = weakestOf(m);
                const blocked = s.blocked.includes(m.id);
                return (
                  <div key={m.id} className="flex items-center gap-3">
                    <MemberAvatar m={m} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[13.5px] font-medium text-navy">
                        <span className="truncate">{m.name}</span> {m.is_me && <span className="text-[11px] text-slate-ink">({t({ en: "you", fr: "vous" })})</span>}
                        {m.sample && <span className="rounded bg-gold/20 px-1 text-[9.5px] font-bold uppercase text-[#7a5300]">{t({ en: "sample", fr: "fictif" })}</span>}
                      </div>
                      {blocked ? (
                        <div className="text-[12px] text-slate-ink">{t({ en: "Blocked", fr: "Bloqué" })}</div>
                      ) : m.visible && w ? (
                        <div className="mt-1 flex items-center gap-2 text-[11.5px] text-slate-ink">
                          <span className="w-20 truncate">{t(SKILL_LABEL[w.skill])}</span>
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-navy/[0.06]">
                            <motion.span className="block h-full rounded-full bg-maple-400" initial={{ width: 0 }} animate={{ width: pct(w.v) }} />
                          </span>
                          <span className="font-mono">{w.v.toFixed(1)}</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 text-[12px] text-slate-ink">
                          <EyeOff size={12} /> {m.is_me ? t({ en: "Private — your levels aren’t shared", fr: "Privé — vos niveaux ne sont pas partagés" }) : t({ en: "Private", fr: "Privé" })}
                        </div>
                      )}
                    </div>
                    {!m.is_me && (
                      <button
                        onClick={async () => {
                          if (blocked) await data.unblockMember(m.id);
                          else await data.blockMember(m.id);
                          onChange(await reload());
                        }}
                        className="inline-flex items-center text-[11.5px] font-medium text-slate-ink hover:text-maple"
                        aria-label={`${blocked ? "Unblock" : "Block"} ${m.name}`}
                        title={blocked ? undefined : t({ en: "Block", fr: "Bloquer" })}
                      >
                        {blocked ? t({ en: "Unblock", fr: "Débloquer" }) : <Ban size={14} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-navy/[0.06] pt-4">
              <button onClick={async () => onChange(await data.setSquadVisibility(!s.visible))} aria-pressed={s.visible} className="inline-flex items-center gap-2 text-[13px] font-medium text-navy">
                <span className={cn("relative h-5 w-9 rounded-full transition", s.visible ? "bg-teal" : "bg-navy/15")}>
                  <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", s.visible ? "left-[18px]" : "left-0.5")} />
                </span>
                {t({ en: "Share my levels", fr: "Partager mes niveaux" })}
              </button>
              {leaving ? (
                <span className="flex items-center gap-3 text-[12.5px]">
                  <button onClick={async () => onChange(await data.leaveSquad())} className="font-semibold text-maple">
                    {t({ en: "Yes, leave", fr: "Oui, quitter" })}
                  </button>
                  <button onClick={() => setLeaving(false)} className="text-slate-ink">
                    {t({ en: "Cancel", fr: "Annuler" })}
                  </button>
                </span>
              ) : (
                <button onClick={() => setLeaving(true)} className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-ink hover:text-maple">
                  <LogOut size={13} /> {t({ en: "Leave squad", fr: "Quitter l’escouade" })}
                </button>
              )}
            </div>
          </section>
        </div>
        <Chat s={s} />
      </div>
    </div>
  );
}

function Chat({ s }: { s: SquadState }) {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const meId = s.squad!.members.find((m) => m.is_me)!.id;

  const load = useCallback(() => data.listSquadMessages().then(setMsgs), []);
  useEffect(() => {
    void load();
    // realtime in production (Supabase Realtime); the preview polls
    const id = setInterval(load, 1500);
    return () => clearInterval(id);
  }, [load, s.blocked.length]);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs.length]);

  const reasonText = (rs: string[]) => rs.map((r) => t(REASON_LABEL[r as keyof typeof REASON_LABEL] ?? { en: r, fr: r })).join(", ");

  async function send() {
    if (!text.trim() || sending) return;
    setSending(true);
    const m = await data.sendSquadMessage(text);
    setText("");
    setSending(false);
    setNotice(
      m.status === "hidden"
        ? t({ en: `Your message wasn’t posted: ${reasonText(m.reasons)}.`, fr: `Message non publié : ${reasonText(m.reasons)}.` })
        : m.status === "flagged"
          ? t({ en: "Held for review: it looks like real exam content. Sharing real exam questions breaks the test rules.", fr: "En attente de vérification : cela ressemble à un vrai sujet d’examen. Partager de vraies questions enfreint les règles de l’examen." })
          : null,
    );
    await load();
  }

  return (
    <section className="flex h-[620px] flex-col overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white">
      <div className="flex items-center justify-between border-b border-navy/[0.06] px-5 py-3.5">
        <div className="flex items-center gap-2 font-semibold text-navy">
          <MessageCircle size={17} className="text-teal" /> {t({ en: "Squad chat", fr: "Chat de l’escouade" })}
        </div>
        <span className="inline-flex items-center gap-1 text-[11.5px] text-slate-ink">
          <ShieldCheck size={13} className="text-mint" /> {t({ en: "Moderated", fr: "Modéré" })}
        </span>
      </div>
      <div ref={box} className="flex-1 space-y-3 overflow-y-auto bg-light/40 px-4 py-4" aria-live="polite" data-testid="chat-log">
        <AnimatePresence initial={false}>
          {msgs.map((m) => {
            const mine = m.author_id === meId;
            const member = s.squad!.members.find((x) => x.id === m.author_id);
            if (m.status === "removed") return null;
            if (m.status !== "visible" && !mine)
              return (
                <motion.div key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-[11.5px] italic text-slate-ink">
                  {m.reasons.includes("blocked") ? t({ en: "Message from a blocked member", fr: "Message d’un membre bloqué" }) : t({ en: "Message hidden by moderation", fr: "Message masqué par la modération" })}
                </motion.div>
              );
            return (
              <motion.div key={m.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
                {member && <MemberAvatar m={member} size={28} />}
                <div className={cn("max-w-[78%]", mine && "text-right")}>
                  <div className="text-[10.5px] text-slate-ink">
                    {mine ? profile?.display_name?.split(" ")[0] : m.author_name} · {new Date(m.at).toLocaleTimeString(locale === "fr" ? "fr-CA" : "en-CA", { hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <div className={cn("mt-0.5 inline-block whitespace-pre-line break-words rounded-2xl px-3.5 py-2 text-left text-[14px]", mine ? (m.status === "visible" ? "rounded-br-md bg-navy text-white" : "rounded-br-md bg-navy/10 text-navy/50 line-through") : "rounded-bl-md bg-white text-navy shadow-sm ring-1 ring-navy/[0.06]")}>{m.text}</div>
                  {mine && m.status !== "visible" && <div className="mt-0.5 text-[11px] text-maple">{m.status === "flagged" ? t({ en: "Held for review", fr: "En attente de vérification" }) : t({ en: "Not posted", fr: "Non publié" })}</div>}
                  {!mine && (
                    <button
                      onClick={async () => {
                        await data.reportMessage(m.id);
                        setNotice(t({ en: "Thanks — the message is hidden for you and sent to our moderators.", fr: "Merci — le message est masqué pour vous et transmis aux modérateurs." }));
                        await load();
                      }}
                      className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-ink opacity-60 transition hover:text-maple hover:opacity-100"
                      aria-label={`Report message from ${m.author_name}`}
                    >
                      <Flag size={10} /> {t({ en: "Report", fr: "Signaler" })}
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {notice && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex items-start gap-2 border-t border-maple/15 bg-maple/[0.05] px-4 py-2.5 text-[12.5px] text-navy" role="status">
            <UserX size={14} className="mt-0.5 shrink-0 text-maple" />
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice(null)} className="text-slate-ink" aria-label={t({ en: "Close", fr: "Fermer" })}>
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-center gap-2 border-t border-navy/[0.06] p-3"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder={t({ en: "Write to your squad (French welcome!)", fr: "Écrivez à votre escouade" })} aria-label={t({ en: "Message", fr: "Message" })} className="h-11 min-w-0 flex-1 rounded-xl border border-navy/10 bg-white px-3 text-[14px] text-navy outline-none focus:border-teal" />
        <button type="submit" disabled={!text.trim() || sending} aria-label={t({ en: "Send", fr: "Envoyer" })} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy text-white disabled:opacity-40">
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </section>
  );
}
