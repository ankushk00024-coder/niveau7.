"use client";

/**
 * Instructor profile (learner): a bento of everything staff added (photo, years, results, qualifications, style, formats,
 * availability, intro video link, reviews) and one action: Connect. The first message opens a conversation on Parlé 7.
 */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Award, CalendarDays, Clock3, Globe2, GraduationCap, Languages, Loader2, MapPin, MessagesSquare, PlayCircle, ShieldAlert, Star, Trophy, Users, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { FREE_CANCEL_HOURS, money, priceFor } from "@/lib/instructors/money";
import { contactScan, REASON_TEXT, yearsLabel, type InstructorProfile } from "@/lib/instructors/shared";
import { Chips, InstructorPhoto, SafetyNote, Stars } from "@/components/instructors/bits";

export default function InstructorProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const reduce = useReducedMotion();
  const router = useRouter();
  const [p, setP] = useState<InstructorProfile | null | undefined>(undefined);
  const [connect, setConnect] = useState(false);
  const [review, setReview] = useState(false);

  const load = () => data.instructorGet(slug).then(setP).catch(() => setP(null));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (p === undefined)
    return (
      <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-3" aria-busy="true">
        <div className="h-[420px] animate-pulse rounded-[28px] bg-white" />
        <div className="h-[420px] animate-pulse rounded-[28px] bg-white md:col-span-2" />
      </div>
    );
  if (p === null)
    return (
      <div className="mx-auto max-w-xl rounded-[26px] bg-white p-8 text-center">
        <GraduationCap className="mx-auto text-slate-ink" size={32} aria-hidden />
        <p className="mt-3 text-[17px] font-bold text-navy">{t({ en: "This profile isn’t available.", fr: "Ce profil n’est pas disponible." })}</p>
        <Link href="/app/instructors" className="mt-4 inline-flex h-11 items-center rounded-full bg-ink-900 px-5 text-[14.5px] font-bold text-white">
          {t({ en: "See all instructors", fr: "Voir tous les professeurs" })}
        </Link>
      </div>
    );

  const open = p.my_thread ? () => router.push(`/app/instructors/messages?t=${p.my_thread}`) : () => setConnect(true);
  const stats = [
    p.years_teaching != null && { icon: GraduationCap, value: String(p.years_teaching), label: t({ en: p.years_teaching === 1 ? "year teaching" : "years teaching", fr: p.years_teaching <= 1 ? "an d’enseignement" : "ans d’enseignement" }) },
    p.learners_taught != null && p.learners_taught > 0 && { icon: Users, value: `${p.learners_taught}+`, label: t({ en: "learners taught", fr: "apprenants formés" }) },
    p.rating != null && { icon: Star, value: p.rating.toFixed(1), label: t({ en: `${p.reviews} ${p.reviews === 1 ? "review" : "reviews"}`, fr: `${p.reviews} avis` }) },
    p.languages.length > 0 && { icon: Languages, value: String(p.languages.length), label: t({ en: p.languages.length === 1 ? "language" : "languages", fr: p.languages.length === 1 ? "langue" : "langues" }) },
  ].filter(Boolean) as { icon: typeof Star; value: string; label: string }[];
  const fade = (i: number) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 * i } });

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-24 md:pb-6" data-testid="instructor-profile">
      <Link href="/app/instructors" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-slate-ink hover:text-navy">
        <ArrowLeft size={16} /> {t({ en: "All instructors", fr: "Tous les professeurs" })}
      </Link>

      <div className="grid gap-4 md:grid-cols-3">
        {/* photo */}
        <motion.div {...fade(0)} className="relative overflow-hidden rounded-[28px] bg-ink-900 md:row-span-2">
          <InstructorPhoto name={p.name} path={p.photo_path} rounded="rounded-none" className="aspect-[4/5] h-full w-full text-[64px] md:aspect-auto md:min-h-[420px]" />
          {p.preview && (
            <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[12.5px] font-bold text-navy">{t({ en: "Preview · only staff can see this draft", fr: "Aperçu · seule l’équipe voit ce brouillon" })}</span>
          )}
          {p.status === "paused" && (
            <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[12.5px] font-bold text-navy">{t({ en: "Not taking new learners", fr: "Ne prend pas de nouveaux apprenants" })}</span>
          )}
        </motion.div>

        {/* identity + connect */}
        <motion.section {...fade(1)} className="flex flex-col rounded-[28px] bg-ink-900 p-6 text-white md:col-span-2 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-white/75">
            {(p.city || p.country) && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} aria-hidden /> {[p.city, p.country].filter(Boolean).join(", ")}
              </span>
            )}
            {p.timezone && (
              <span className="inline-flex items-center gap-1">
                <Globe2 size={13} aria-hidden /> {p.timezone}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight sm:text-[2.4rem]">{p.name}</h1>
          {p.headline && <p className="mt-1 text-[16px] text-white/85">{p.headline}</p>}
          <div className="mt-3">
            <Chips items={[...p.exams, ...p.levels.map((l) => l)]} tone="dark" max={8} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl bg-white/[0.08] px-3 py-3">
                <s.icon size={16} className="text-white/70" aria-hidden />
                <p className="mt-1.5 text-[22px] font-bold leading-none">{s.value}</p>
                <p className="mt-1 text-[12px] text-white/70">{s.label}</p>
              </div>
            ))}
          </div>
          {p.hourly_cents != null && (
            <p className="mt-5 text-[14px] text-white/80" data-testid="profile-price">
              <span className="text-[26px] font-bold text-white">{money(p.hourly_cents, locale)}</span> {t({ en: "an hour", fr: "l’heure" })}
              <span className="ml-3">{t({ en: `30 min: ${money(priceFor(p.hourly_cents, 30), locale)}`, fr: `30 min : ${money(priceFor(p.hourly_cents, 30), locale)}` })}</span>
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
            <button
              type="button"
              onClick={open}
              disabled={p.status !== "live" && !p.preview && !p.my_thread}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-maple-400 px-6 text-[15.5px] font-bold text-white transition hover:bg-maple disabled:opacity-50"
              data-testid="connect"
            >
              <MessagesSquare size={18} /> {p.my_thread ? t({ en: "Open conversation", fr: "Ouvrir la conversation" }) : t({ en: `Connect with ${p.name.split(" ")[0]}`, fr: `Contacter ${p.name.split(" ")[0]}` })}
            </button>
            {p.intro_video_url && (
              <a href={p.intro_video_url} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full bg-white/10 px-5 text-[14.5px] font-bold text-white hover:bg-white/15">
                <PlayCircle size={18} /> {t({ en: "Watch intro", fr: "Voir la présentation" })}
              </a>
            )}
          </div>
        </motion.section>

        {/* highlights */}
        {p.highlights.length > 0 && (
          <motion.section {...fade(2)} className="rounded-[26px] bg-maple-400 p-5 text-white md:col-span-2">
            <ul className="grid gap-2 sm:grid-cols-2">
              {p.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-[14.5px] font-semibold">
                  <Award size={17} className="mt-0.5 shrink-0" aria-hidden /> {h}
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {p.bio && (
          <Box i={3} title={t({ en: "About", fr: "À propos" })} className="md:col-span-2">
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-navy">{p.bio}</p>
          </Box>
        )}
        {(p.specialties.length > 0 || p.formats.length > 0 || p.languages.length > 0) && (
          <Box i={4} title={t({ en: "Teaches", fr: "Enseigne" })}>
            <div className="space-y-3">
              <Chips items={p.specialties} tone="red" />
              {p.formats.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[12.5px] font-semibold text-slate-ink">{t({ en: "Formats", fr: "Formats" })}</p>
                  <Chips items={p.formats} />
                </div>
              )}
              {p.languages.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[12.5px] font-semibold text-slate-ink">{t({ en: "Speaks", fr: "Parle" })}</p>
                  <Chips items={p.languages} />
                </div>
              )}
            </div>
          </Box>
        )}
        {p.results.length > 0 && (
          <Box i={5} title={t({ en: "Results", fr: "Résultats" })} dark>
            <ul className="space-y-3">
              {p.results.map((r, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10">
                    <Trophy size={17} className="text-[#F2B705]" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[15px] font-bold">{r.label}</span>
                    {r.detail && <span className="block text-[13px] text-white/75">{r.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Box>
        )}
        {p.qualifications.length > 0 && (
          <Box i={6} title={t({ en: "Qualifications", fr: "Diplômes" })}>
            <ol className="relative space-y-3 border-l-2 border-light pl-4">
              {p.qualifications.map((q, i) => (
                <li key={i}>
                  <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-ink-900" aria-hidden />
                  <span className="block text-[14.5px] font-bold text-navy">{q.title}</span>
                  <span className="block text-[13px] text-slate-ink">{[q.issuer, q.year].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ol>
          </Box>
        )}
        {p.teaching_style && (
          <Box i={7} title={t({ en: "How I teach", fr: "Ma façon d’enseigner" })}>
            <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-navy">{p.teaching_style}</p>
          </Box>
        )}
        {p.availability && (
          <Box i={8} title={t({ en: "Availability", fr: "Disponibilités" })}>
            <p className="flex items-start gap-2 text-[14.5px] text-navy">
              <CalendarDays size={17} className="mt-0.5 shrink-0 text-slate-ink" aria-hidden /> {p.availability}
            </p>
          </Box>
        )}
        {p.hourly_cents != null && (
          <Box i={8} title={t({ en: "How booking works", fr: "Comment réserver" })} className="md:col-span-2">
            <ol className="grid gap-3 text-[14px] text-navy">
              {[
                t({ en: `Say hello. ${p.name.split(" ")[0]} sends you a session with a day, a time and a price.`, fr: `Dites bonjour. ${p.name.split(" ")[0]} vous propose une séance : jour, heure et prix.` }),
                t({ en: "Pay on Parlé 7 to confirm. Your Google Meet link opens, and we hold the money until the session is done.", fr: "Payez sur Parlé 7 pour confirmer. Votre lien Google Meet s’ouvre, et nous gardons l’argent jusqu’à la fin de la séance." }),
                t({ en: `Change of plans? Full refund until ${FREE_CANCEL_HOURS} hours before. If the session doesn’t happen, tell us and we look into it.`, fr: `Un imprévu ? Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant. Si la séance n’a pas lieu, dites-le-nous et nous vérifions.` }),
              ].map((x, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-900 text-[13px] font-bold text-white">{i + 1}</span>
                  <span>{x}</span>
                </li>
              ))}
            </ol>
          </Box>
        )}
        <Box i={9} title={t({ en: "Reviews", fr: "Avis" })} className="md:col-span-2">
          {p.review_list.length === 0 ? (
            <p className="text-[14px] text-slate-ink">{t({ en: "No reviews yet. Reviews come only from learners who had a live session.", fr: "Pas encore d’avis. Les avis viennent seulement d’apprenants ayant eu une séance." })}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {p.review_list.map((r, i) => (
                <li key={i} className="rounded-2xl bg-light p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-navy">{r.me ? t({ en: "You", fr: "Vous" }) : r.name}</span>
                    <Stars value={r.rating} />
                  </div>
                  {r.body && <p className="mt-1.5 text-[13.5px] text-navy">{r.body}</p>}
                </li>
              ))}
            </ul>
          )}
          {p.can_review && (
            <button type="button" onClick={() => setReview(true)} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink-900 px-4 text-[13.5px] font-bold text-white">
              <Star size={15} /> {t({ en: "Rate your sessions", fr: "Noter vos séances" })}
            </button>
          )}
        </Box>
        <div className="md:col-span-1">
          <SafetyNote />
        </div>
      </div>

      {/* phone: the action stays in reach */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-30 px-4 md:hidden">
        <button type="button" onClick={open} disabled={p.status !== "live" && !p.preview && !p.my_thread} className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-maple-400 py-3.5 text-[16px] font-bold text-white shadow-lg disabled:opacity-50">
          <MessagesSquare size={18} /> {p.my_thread ? t({ en: "Open conversation", fr: "Ouvrir la conversation" }) : t({ en: "Connect", fr: "Contacter" })}
        </button>
      </div>

      {connect && <ConnectSheet p={p} fr={fr} onClose={() => setConnect(false)} onDone={(thread) => router.push(`/app/instructors/messages?t=${thread}`)} />}
      {review && <ReviewSheet p={p} onClose={() => setReview(false)} onDone={() => { setReview(false); void load(); }} />}
    </div>
  );
}

function Box({ title, children, className, i, dark }: { title: string; children: React.ReactNode; className?: string; i: number; dark?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 9) * 0.04 }}
      className={cn("rounded-[26px] p-5 sm:p-6", dark ? "bg-ink-900 text-white" : "border border-navy/[0.06] bg-white", className)}
    >
      <h2 className={cn("mb-3 text-[13px] font-bold", dark ? "text-white/70" : "text-slate-ink")}>{title}</h2>
      {children}
    </motion.section>
  );
}

function ConnectSheet({ p, fr, onClose, onDone }: { p: InstructorProfile; fr: boolean; onClose: () => void; onDone: (thread: string) => void }) {
  const { t } = useI18n();
  const first = p.name.split(" ")[0];
  const ideas = fr
    ? [`Bonjour ${first} ! Je prépare le TEF Canada et je vise le NCLC 7.`, "J’ai besoin d’aide surtout pour l’oral.", "Quelles sont vos disponibilités et vos tarifs ?"]
    : [`Hi ${first}! I’m preparing for TEF Canada and aiming for NCLC 7.`, "I mostly need help with speaking.", "What are your availability and fees?"];
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const scan = useMemo(() => contactScan(text), [text]);
  const send = async () => {
    if (text.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await data.instructorConnect(p.id, text.trim());
      onDone(r.thread);
    } catch (e) {
      const m = (e as Error).message;
      setErr(
        m === "rate_limited"
          ? t({ en: "You’ve contacted several instructors today. Try again tomorrow.", fr: "Vous avez contacté plusieurs professeurs aujourd’hui. Réessayez demain." })
          : m === "not_available"
            ? t({ en: "This instructor isn’t taking new learners right now.", fr: "Ce professeur ne prend pas de nouveaux apprenants pour le moment." })
            : t({ en: "Not sent. Check your connection and try again.", fr: "Non envoyé. Vérifiez votre connexion et réessayez." }),
      );
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/50 sm:place-items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={t({ en: "Connect", fr: "Contacter" })}>
      <div className="w-full rounded-t-[28px] bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:max-w-lg sm:rounded-[28px] sm:p-6" onClick={(e) => e.stopPropagation()} data-testid="connect-sheet">
        <div className="flex items-start gap-3">
          <InstructorPhoto name={p.name} path={p.photo_path} size={48} rounded="rounded-full" />
          <div className="flex-1">
            <p className="text-[18px] font-bold text-navy">{t({ en: `Say hello to ${first}`, fr: `Dites bonjour à ${first}` })}</p>
            <p className="text-[13.5px] text-slate-ink">{t({ en: "Tell them your exam, your goal and what you need help with.", fr: "Indiquez votre examen, votre objectif et ce sur quoi vous avez besoin d’aide." })}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t({ en: "Close", fr: "Fermer" })} className="grid h-9 w-9 place-items-center rounded-full bg-light text-navy">
            <X size={17} />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {ideas.map((x) => (
            <button key={x} type="button" onClick={() => setText((v) => (v ? `${v} ${x}` : x))} className="rounded-full bg-light px-3 py-1.5 text-left text-[12.5px] font-semibold text-navy hover:bg-navy/[0.07]">
              {x}
            </button>
          ))}
        </div>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 4000))}
          rows={4}
          placeholder={t({ en: "Write your first message…", fr: "Écrivez votre premier message…" })}
          className="mt-3 w-full resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] text-navy outline-none focus:border-navy-600"
          data-testid="connect-text"
        />
        {scan.reasons.length > 0 && (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-maple-400/[0.07] px-3 py-2 text-[12.5px] text-navy" role="status">
            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-maple" aria-hidden />
            {t({ en: "Contact details like ", fr: "Les coordonnées comme " })}
            {scan.reasons.map((r) => t(REASON_TEXT[r])).join(", ")}
            {t({ en: " are hidden on Parlé 7, to keep you safe.", fr: " sont masquées sur Parlé 7, pour votre sécurité." })}
          </p>
        )}
        {err && (
          <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">
            {err}
          </p>
        )}
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy || text.trim().length < 2}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple-400 text-[15.5px] font-bold text-white transition hover:bg-maple disabled:opacity-50"
          data-testid="connect-send"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <MessagesSquare size={18} />} {t({ en: "Send and open the chat", fr: "Envoyer et ouvrir la discussion" })}
        </button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-slate-ink">
          <Clock3 size={13} aria-hidden /> {t({ en: "Most instructors reply within a day. You’ll get a notification.", fr: "La plupart répondent en moins d’un jour. Vous recevrez une notification." })}
        </p>
      </div>
    </div>
  );
}

function ReviewSheet({ p, onClose, onDone }: { p: InstructorProfile; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const mine = p.review_list.find((r) => r.me);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/50 sm:place-items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={t({ en: "Rate your sessions", fr: "Noter vos séances" })}>
      <div className="w-full rounded-t-[28px] bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:max-w-md sm:rounded-[28px] sm:p-6" onClick={(e) => e.stopPropagation()}>
        <p className="text-[18px] font-bold text-navy">{t({ en: `How were your sessions with ${p.name.split(" ")[0]}?`, fr: `Comment se sont passées vos séances avec ${p.name.split(" ")[0]} ?` })}</p>
        <div className="mt-4 flex justify-center gap-2" role="radiogroup">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i}`} onClick={() => setRating(i)} className="p-1">
              <Star size={34} className={i <= rating ? "text-[#F2B705]" : "text-navy/15"} fill={i <= rating ? "#F2B705" : "transparent"} />
            </button>
          ))}
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, 1000))}
          rows={3}
          placeholder={t({ en: "What helped you most? (optional)", fr: "Qu’est-ce qui vous a le plus aidé ? (facultatif)" })}
          className="mt-3 w-full resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] text-navy outline-none focus:border-navy-600"
        />
        {err && <p className="mt-2 text-[13px] font-semibold text-maple">{t({ en: "Couldn’t save. Try again.", fr: "Enregistrement impossible. Réessayez." })}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full bg-light text-[15px] font-bold text-navy">
            {t({ en: "Cancel", fr: "Annuler" })}
          </button>
          <button
            type="button"
            disabled={!rating || busy}
            onClick={async () => {
              setBusy(true);
              setErr(false);
              try {
                await data.instructorReview(p.id, rating, body);
                onDone();
              } catch {
                setErr(true);
                setBusy(false);
              }
            }}
            className="h-12 flex-1 rounded-full bg-maple-400 text-[15px] font-bold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 size={18} className="mx-auto animate-spin" /> : t({ en: "Save review", fr: "Enregistrer" })}
          </button>
        </div>
      </div>
    </div>
  );
}
