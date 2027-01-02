"use client";

/** The three sheets of an instructor's profile: About, Book a demo, Rate your sessions. */
import { useMemo, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { DEMO_MINUTES, monthsIn, openSlots, QUESTIONS_MAX, serviceLine, sessionsIn, type Service } from "@/lib/instructors/intro";
import { FREE_CANCEL_HOURS } from "@/lib/instructors/money";
import { contactScan, isAdvisor, type InstructorProfile } from "@/lib/instructors/shared";
import { PaySheet, Sheet } from "./SessionCard";
import { myZone, otherClock, zoneName } from "@/lib/instructors/zones";

export function AboutSheet({ p, onClose }: { p: InstructorProfile; onClose: () => void }) {
  const { t } = useI18n();
  const facts = [
    { label: t({ en: "Teaches", fr: "Enseigne" }), items: [...p.specialties, ...p.exams] },
    { label: t({ en: "Levels", fr: "Niveaux" }), items: p.levels },
    { label: t({ en: "Speaks", fr: "Parle" }), items: p.languages },
    { label: t({ en: "Formats", fr: "Formats" }), items: p.formats },
  ].filter((x) => x.items.length);
  const h3 = "text-[20px] font-bold";
  return (
    <Sheet wide title={t({ en: `About ${p.name.split(" ")[0]}`, fr: `À propos de ${p.name.split(" ")[0]}` })} onClose={onClose}>
      <div data-testid="about-sheet">
        {p.bio && <p className="mt-4 max-w-[62ch] whitespace-pre-wrap text-[17px] leading-relaxed">{p.bio}</p>}
        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          {p.teaching_style && (
            <section>
              <h3 className={h3}>{isAdvisor(p) ? t({ en: "How I help", fr: "Comment je vous aide" }) : t({ en: "How I teach", fr: "Ma façon d’enseigner" })}</h3>
              <p className="mt-2 whitespace-pre-wrap text-[15.5px] leading-relaxed text-slate-ink">{p.teaching_style}</p>
            </section>
          )}
          {p.qualifications.length > 0 && (
            <section>
              <h3 className={h3}>{t({ en: "Qualifications", fr: "Diplômes" })}</h3>
              <ul className="mt-2 space-y-3">
                {p.qualifications.map((q, i) => (
                  <li key={i} className="text-[15.5px] leading-snug">
                    <span className="block font-semibold">{q.title}</span>
                    <span className="text-slate-ink">{[q.issuer, q.year].filter(Boolean).join(", ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {p.highlights.length > 0 && (
          <ul className="mt-8 space-y-1.5 text-[17px] font-bold">
            {p.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        {facts.length > 0 && (
          <dl className="mt-8 divide-y divide-navy/10 border-t border-navy/10 text-[15.5px]">
            {facts.map((x) => (
              <div key={x.label} className="flex gap-4 py-3">
                <dt className="w-24 shrink-0 text-slate-ink">{x.label}</dt>
                <dd className="font-semibold">{x.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Sheet>
  );
}

/** What a learner wrote for an advisor stays on this device until it is paid: coming back from the card page doesn't lose it. */
const draftKey = (id: string) => `p7.questions.${id}`;
const readDraft = (id: string) => { try { return sessionStorage.getItem(draftKey(id)) ?? ""; } catch { return ""; } };
const saveDraft = (id: string, x: string) => { try { sessionStorage.setItem(draftKey(id), x); } catch { /* private window */ } };
export const clearQuestions = () => { try { Object.keys(sessionStorage).filter((k) => k.startsWith("p7.questions.")).forEach((k) => sessionStorage.removeItem(k)); } catch { /* private window */ } };

/**
 * The learner pays for a service in full. A teacher's sessions are planned afterwards in the conversation; an exam advisor gives no demo, so
 * the learner picks a time and writes the questions they want solved here, before paying.
 */
export function BuySheet({ p, s, onClose, onDone, onGone }: { p: InstructorProfile; s: Service; onClose: () => void; onDone: (thread: string) => void; onGone: () => void }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const first = p.name.split(" ")[0];
  const n = sessionsIn(s);
  const months = monthsIn(s);
  const advisor = isAdvisor(p);
  const slots = useMemo(() => (advisor && !months ? openSlots(p.hours ?? [], p.timezone, p.taken ?? [], Date.now(), s.minutes || 60) : []), [advisor, months, p, s]);
  const [at, setAt] = useState<string | null>(null);
  const [questions, setQuestions] = useState(() => (advisor ? readDraft(p.id) : ""));
  const scan = contactScan(questions);
  const pay = async () => {
    if (advisor && slots.length && !at) return setErr(t({ en: "Pick a time first.", fr: "Choisissez d’abord une heure." }));
    if (advisor && questions.trim().length < 10) {
      setErr(t({ en: `Write what you want to solve with ${first} first.`, fr: `Écrivez d’abord ce que vous voulez régler avec ${first}.` }));
      return document.getElementById("questions")?.focus();
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await data.instructorBuy!(p.id, { title: s.title, price_cents: s.price_cents, ...(advisor ? { questions: questions.trim(), ...(at ? { asked_for: at, minutes: s.minutes || 60 } : {}) } : {}) });
      if ("url" in r) window.location.assign(r.url);
      else {
        clearQuestions();
        onDone(r.thread);
      }
    } catch (e) {
      const m = (e as Error).message;
      if (m === "slot_taken") {
        setAt(null);
        onGone();
      }
      setErr(
        m === "slot_taken"
          ? t({ en: "That time was just taken. Pick another one. You weren’t charged.", fr: "Cette heure vient d’être prise. Choisissez-en une autre. Rien n’a été débité." })
          : m === "price_changed"
          ? t({ en: `${first} has just changed this price. Close this window and look again. You weren’t charged.`, fr: `${first} vient de changer ce prix. Fermez cette fenêtre et regardez à nouveau. Rien n’a été débité.` })
          : m === "not_available"
            ? t({ en: "This service isn’t available any more. You weren’t charged.", fr: "Ce service n’est plus proposé. Rien n’a été débité." })
            : t({ en: "The payment didn’t go through. You weren’t charged. Try again.", fr: "Le paiement n’a pas abouti. Rien n’a été débité. Réessayez." }),
      );
      setBusy(false);
    }
  };
  return (
    <PaySheet
      heading={advisor ? t({ en: `Book a session with ${first}`, fr: `Réserver une séance avec ${first}` }) : t({ en: `Learn with ${first}`, fr: `Apprendre avec ${first}` })}
      title={s.title}
      line={[serviceLine(s, locale === "fr"), s.when, s.detail].filter(Boolean).join(". ")}
      promise={advisor && !months ? t({
        en: `${first} ${at ? "confirms this time" : "agrees on a time with you"} in your messages and sends the Google Meet link there. Parlé 7 holds your money until the session is done. Full refund until ${FREE_CANCEL_HOURS} hours before it.`,
        fr: `${first} ${at ? "confirme cette heure" : "choisit une heure avec vous"} dans vos messages et y envoie le lien Google Meet. Parlé 7 garde votre argent jusqu’à la fin de la séance. Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant.`,
      }) : months ? t({
        en: `Next, you and ${first} agree on the times in your messages. Parlé 7 holds your money and pays ${first} month by month. Full refund until ${FREE_CANCEL_HOURS} hours before your first session. After that, you can stop at any time and get back every month that hasn’t started.`,
        fr: `Ensuite, vous choisissez les heures avec ${first} dans vos messages. Parlé 7 garde votre argent et paie ${first} mois par mois. Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant votre première séance. Ensuite, vous pouvez arrêter à tout moment et récupérer chaque mois non commencé.`,
      }) : t({
        en: `Next, you and ${first} agree on ${n > 1 ? "the times" : "a time"} in your messages. Parlé 7 holds your money until each session is done. Full refund until ${FREE_CANCEL_HOURS} hours before a session, and for every session not given.`,
        fr: `Ensuite, vous choisissez ${n > 1 ? "les heures" : "l’heure"} avec ${first} dans vos messages. Parlé 7 garde votre argent jusqu’à la fin de chaque séance. Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant une séance, et pour toute séance non donnée.`,
      })}
      price={s.price_cents}
      busy={busy}
      err={err}
      onClose={onClose}
      onPay={pay}
    >
      {advisor && (
        <div data-testid="advisor-form">
          {slots.length > 0 ? (
            <>
              <h3 className="mt-4 text-[16px] font-bold">{t({ en: "When would you like to meet?", fr: "Quand voulez-vous le rendez-vous ?" })}</h3>
              <div className="-mt-2"><TimePicker slots={slots} at={at} onPick={(x) => (setAt(x), setErr(null))} zone={p.timezone} first={first} /></div>
            </>
          ) : (
            !months && <p className="mt-4 rounded-2xl bg-light p-4 text-[15px]">{t({ en: `${first} has no open time in the next two weeks. Say below when you’re free.`, fr: `Aucune heure libre dans les deux prochaines semaines. Dites ci-dessous quand vous êtes libre.` })}</p>
          )}
          <label htmlFor="questions" className="mt-6 block text-[16px] font-bold">{t({ en: "What do you want to solve?", fr: "Que voulez-vous régler ?" })}</label>
          <p id="questions-help" className="mt-0.5 text-[14px] leading-snug text-slate-ink">{t({ en: `Write your questions for the session. ${first} reads them before you meet.`, fr: `Écrivez vos questions pour la séance. ${first} les lit avant votre rendez-vous.` })}</p>
          <textarea
            id="questions"
            aria-describedby="questions-help"
            value={questions}
            onChange={(e) => {
              const x = e.target.value.slice(0, QUESTIONS_MAX);
              setQuestions(x);
              saveDraft(p.id, x);
              setErr(null);
            }}
            rows={5}
            placeholder={t({ en: "e.g. TEF or TCF: which one suits me? My exam is in March and speaking is my weak point. How should I plan the last 8 weeks?", fr: "ex. TEF ou TCF : lequel me convient ? Mon examen est en mars et l’oral est mon point faible. Comment organiser les 8 dernières semaines ?" })}
            className="mt-2 w-full resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] leading-relaxed outline-none placeholder:text-slate-ink focus:border-navy-600"
            data-testid="questions"
          />
          {scan.reasons.length > 0 && <p className="mt-1.5 text-[13px] font-semibold text-maple" role="status">{t({ en: "Phone numbers, e-mails and links are hidden. Everything stays in your Parlé 7 messages.", fr: "Les numéros, courriels et liens sont masqués. Tout reste dans vos messages Parlé 7." })}</p>}
        </div>
      )}
    </PaySheet>
  );
}

const localDay = (iso: string) => new Date(iso).toDateString();

/** Day, then time, on the learner's own clock, with the instructor's clock under it. */
function TimePicker({ slots, at, onPick, zone, first }: { slots: string[]; at: string | null; onPick: (at: string | null) => void; zone: string | null; first: string }) {
  const { t, locale } = useI18n();
  const loc = locale === "fr" ? "fr-CA" : "en-CA";
  const days = useMemo(() => {
    const by = new Map<string, string[]>();
    for (const s of slots) by.set(localDay(s), [...(by.get(localDay(s)) ?? []), s]);
    return [...by.values()].slice(0, 10);
  }, [slots]);
  const [day, setDay] = useState(0);
  const theirs = at ? otherClock(at, myZone(), zone, locale === "fr") : null;
  if (!days.length) return null;
  return (
    <>
      <div className="-mx-5 mt-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6" role="radiogroup" aria-label={t({ en: "Day", fr: "Jour" })}>
        {days.map((d, i) => (
          <button key={d[0]} type="button" role="radio" aria-checked={i === day} onClick={() => (setDay(i), onPick(null))} className={cn("w-[68px] shrink-0 snap-start rounded-[20px] py-3 text-center transition active:scale-[0.97]", i === day ? "bg-ink-900 text-white" : "bg-light hover:bg-navy/[0.08]")} data-testid="demo-day">
            <span className="block text-[13px] font-semibold opacity-80">{new Date(d[0]).toLocaleDateString(loc, { weekday: "short" })}</span>
            <span className="block text-[22px] font-bold leading-tight">{new Date(d[0]).getDate()}</span>
            <span className="block text-[12.5px] font-semibold opacity-80">{new Date(d[0]).toLocaleDateString(loc, { month: "short" })}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t({ en: "Time", fr: "Heure" })}>
        {days[Math.min(day, days.length - 1)].map((s) => (
          <button key={s} type="button" role="radio" aria-checked={at === s} onClick={() => onPick(s)} className={cn("h-12 rounded-2xl text-[15px] font-bold transition active:scale-[0.97]", at === s ? "bg-ink-900 text-white" : "bg-light hover:bg-navy/[0.08]")} data-testid="demo-slot">
            {new Date(s).toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" })}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[13.5px] text-slate-ink" data-testid="demo-zone">{t({ en: `These times are on your clock: ${zoneName(myZone(), false)}.`, fr: `Ces heures sont celles de votre appareil : ${zoneName(myZone(), true)}.` })}</p>
      {theirs && <p className="mt-1 text-[14px] font-semibold" data-testid="demo-theirs">{t({ en: `It will be ${theirs} for ${first}.`, fr: `Pour ${first} : ${theirs}.` })}</p>}
    </>
  );
}

export function DemoSheet({ p, onClose, onDone, onGone }: { p: InstructorProfile; onClose: () => void; onDone: (thread: string) => void; onGone: () => void }) {
  const { t, locale } = useI18n();
  const first = p.name.split(" ")[0];
  const loc = locale === "fr" ? "fr-CA" : "en-CA";
  const none = !p.demo_slots?.length;
  const [at, setAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const time = (iso: string) => new Date(iso).toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" });
  const book = async () => {
    if (!at) return;
    setBusy(true);
    setErr(null);
    try {
      onDone((await data.instructorBookDemo(p.id, at)).thread);
    } catch (e) {
      const m = (e as Error).message;
      setErr(
        m === "slot_taken"
          ? t({ en: "That time was just taken. Pick another one.", fr: "Cette heure vient d’être prise. Choisissez-en une autre." })
          : m === "demo_used"
            ? t({ en: `You already have a demo with ${first}. It’s in your messages.`, fr: `Vous avez déjà une démo avec ${first}. Elle est dans vos messages.` })
            : m === "demo_missed"
              ? t({ en: `You missed two demos recently, so free demos are closed for you for now. Write to ${first} to plan a lesson.`, fr: `Vous avez manqué deux démos récemment : les démos gratuites vous sont fermées pour le moment. Écrivez à ${first} pour prévoir un cours.` })
              : t({ en: "Not booked. Check your connection and try again.", fr: "Réservation impossible. Vérifiez votre connexion et réessayez." }),
      );
      if (m === "slot_taken") {
        setAt(null);
        onGone();
      }
      setBusy(false);
    }
  };
  return (
    <Sheet title={t({ en: `Book a demo with ${first}`, fr: `Réserver une démo avec ${first}` })} onClose={onClose}>
      <div data-testid="demo-sheet">
        <p className="mt-1 text-[15px] leading-relaxed text-slate-ink">{t({ en: `Free, ${DEMO_MINUTES} minutes, on Google Meet. Meet ${first}, say what you need, and decide after.`, fr: `Gratuit, ${DEMO_MINUTES} minutes, sur Google Meet. Rencontrez ${first}, dites ce qu’il vous faut, et décidez ensuite.` })}</p>
        {none ? (
          <p className="mt-5 rounded-2xl bg-light p-4 text-[15px]">{t({ en: `${first} has no open time in the next two weeks. Send a message and ask for one.`, fr: `Aucune heure libre dans les deux prochaines semaines. Écrivez à ${first} pour en demander une.` })}</p>
        ) : (
          <TimePicker slots={p.demo_slots ?? []} at={at} onPick={setAt} zone={p.timezone} first={first} />
        )}
        {err && <p className="mt-3 text-[14px] font-semibold text-maple" role="alert">{err}</p>}
        {!none && (
          <button type="button" disabled={!at || busy} onClick={() => void book()} className="mt-4 flex h-13 w-full items-center justify-center rounded-full bg-maple text-[16px] font-bold text-white transition hover:bg-[#b00f17] disabled:opacity-45" data-testid="demo-book">
            {busy ? <Loader2 size={18} className="animate-spin" /> : at ? t({ en: `Book ${time(at)}`, fr: `Réserver à ${time(at)}` }) : t({ en: "Pick a time", fr: "Choisissez une heure" })}
          </button>
        )}
      </div>
    </Sheet>
  );
}

export function ReviewSheet({ p, onClose, onDone }: { p: InstructorProfile; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const first = p.name.split(" ")[0];
  const mine = p.review_list.find((r) => r.me);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const save = async () => {
    setBusy(true);
    setErr(false);
    try {
      await data.instructorReview(p.id, rating, body);
      onDone();
    } catch {
      setErr(true);
      setBusy(false);
    }
  };
  return (
    <Sheet title={t({ en: `How were your sessions with ${first}?`, fr: `Comment se sont passées vos séances avec ${first} ?` })} onClose={onClose}>
      <div className="mt-4 flex justify-center gap-2" role="radiogroup" aria-label={t({ en: "Rating", fr: "Note" })}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i}`} onClick={() => setRating(i)} className="p-1">
            <Star size={36} className={i <= rating ? "text-[#F2B705]" : "text-navy/15"} fill={i <= rating ? "#F2B705" : "transparent"} />
          </button>
        ))}
      </div>
      <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 1000))} rows={3} placeholder={t({ en: "What helped you most? (optional)", fr: "Qu’est-ce qui vous a le plus aidé ? (facultatif)" })} aria-label={t({ en: "Your review", fr: "Votre avis" })} className="mt-3 w-full resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] outline-none focus:border-navy-600" />
      {err && <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">{t({ en: "Couldn’t save. Try again.", fr: "Enregistrement impossible. Réessayez." })}</p>}
      <button type="button" disabled={!rating || busy} onClick={() => void save()} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-maple text-[15px] font-bold text-white disabled:opacity-45">
        {busy ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Save review", fr: "Enregistrer" })}
      </button>
    </Sheet>
  );
}
