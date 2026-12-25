"use client";

/** "Ask a question" answers at once from the profile; what it can't answer moves to "Message", which goes to the instructor. */
import { useState, type RefObject } from "react";
import { ArrowUp, Loader2, Search } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { answerFor } from "@/lib/instructors/ask";
import { contactScan, REASON_TEXT, type InstructorProfile } from "@/lib/instructors/shared";

export function AskCard({ p, msg, setMsg, msgRef, onSent }: { p: InstructorProfile; msg: string; setMsg: (v: string) => void; msgRef: RefObject<HTMLTextAreaElement | null>; onSent: (thread: string) => void }) {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const first = p.name.split(" ")[0];
  const [q, setQ] = useState("");
  const [said, setSaid] = useState<{ q: string; a: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ask = (text: string) => text.trim() && setSaid({ q: text.trim(), a: answerFor(text, p, fr) });
  const ideas = (fr ? ["Quel est le prix ?", "Puis-je annuler ?", "Quelles langues ?"] : ["How much is it?", "Can I cancel?", "Which languages?"]).filter((x) => answerFor(x, p, fr));
  const scan = contactScan(msg);
  const open = p.status === "live" || !!p.preview || !!p.my_thread;
  const send = async () => {
    if (msg.trim().length < 2 || busy) return;
    setBusy(true);
    setErr(null);
    try {
      onSent((await data.instructorConnect(p.id, msg.trim())).thread);
    } catch (e) {
      const m = (e as Error).message;
      setErr(
        m === "rate_limited"
          ? t({ en: "You’ve contacted several instructors today. Try again tomorrow.", fr: "Vous avez contacté plusieurs professeurs aujourd’hui. Réessayez demain." })
          : m === "not_available" || m === "closed"
            ? t({ en: "This instructor isn’t taking new learners right now.", fr: "Ce professeur ne prend pas de nouveaux apprenants pour le moment." })
            : t({ en: "Not sent. Check your connection and try again.", fr: "Non envoyé. Vérifiez votre connexion et réessayez." }),
      );
      setBusy(false);
    }
  };
  const box = "flex items-end gap-1.5 rounded-[22px] bg-light p-1.5 pl-4 focus-within:ring-2 focus-within:ring-navy-600";
  const go = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-900 text-white transition active:scale-95 disabled:opacity-35";
  return (
    <section className="flex flex-col rounded-[32px] bg-white p-6 sm:p-7" data-testid="ask-card">
      <h2 className="text-[22px] font-bold leading-tight">{t({ en: "Ask a question", fr: "Poser une question" })}</h2>
      <form className={`mt-3 ${box}`} onSubmit={(e) => (e.preventDefault(), ask(q))}>
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 200))} placeholder={t({ en: "Price, times, exams…", fr: "Prix, horaires, examens…" })} aria-label={t({ en: "Your question", fr: "Votre question" })} className="h-10 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-slate-ink" data-testid="ask-input" />
        <button type="submit" disabled={!q.trim()} aria-label={t({ en: "Ask", fr: "Demander" })} className={go} data-testid="ask-send">
          <Search size={18} />
        </button>
      </form>
      {said ? (
        <div className="mt-3 text-[15px] leading-snug" role="status" data-testid="ask-answer">
          <p className="text-[13.5px] text-slate-ink">{said.q}</p>
          {said.a ? (
            <p className="mt-1 font-semibold">{said.a}</p>
          ) : (
            <>
              <p className="mt-1 font-semibold">{t({ en: `That isn’t on the profile. ${first} can tell you.`, fr: `Ce n’est pas sur le profil. ${first} peut vous répondre.` })}</p>
              {open && (
                <button type="button" onClick={() => (setMsg(said.q), msgRef.current?.focus())} className="mt-1 text-[14.5px] font-bold text-navy-600 underline underline-offset-4" data-testid="ask-forward">
                  {t({ en: "Put it in a message", fr: "En faire un message" })}
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
          {ideas.map((x) => (
            <button key={x} type="button" onClick={() => (setQ(x), ask(x))} className="py-1 text-left text-[14.5px] font-semibold text-navy-600 underline-offset-4 hover:underline">
              {x}
            </button>
          ))}
        </div>
      )}

      <h2 className="mt-auto pt-6 text-[22px] font-bold leading-tight">{t({ en: `Message ${first}`, fr: `Écrire à ${first}` })}</h2>
      <form className={`mt-3 ${box}`} onSubmit={(e) => (e.preventDefault(), void send())}>
        <textarea
          ref={msgRef}
          rows={msg.length > 28 ? 3 : 1}
          value={msg}
          disabled={!open}
          onChange={(e) => setMsg(e.target.value.slice(0, 4000))}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), void send())}
          placeholder={open ? t({ en: "Say hello", fr: "Dites bonjour" }) : t({ en: "Not taking new learners", fr: "Complet pour le moment" })}
          aria-label={t({ en: `Message to ${first}`, fr: `Message à ${first}` })}
          className="min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-[16px] leading-6 outline-none placeholder:text-slate-ink"
          data-testid="msg-input"
        />
        <button type="submit" disabled={busy || msg.trim().length < 2} aria-label={t({ en: "Send", fr: "Envoyer" })} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-maple text-white transition active:scale-95 disabled:opacity-35" data-testid="msg-send">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={19} />}
        </button>
      </form>
      {scan.reasons.length > 0 && (
        <p className="mt-2 text-[13px] leading-snug" role="status" data-testid="msg-warning">
          {t({ en: "This will be hidden, to keep you safe: ", fr: "Ceci sera masqué, pour votre sécurité : " })}
          {scan.reasons.map((r) => t(REASON_TEXT[r])).join(", ")}.
        </p>
      )}
      {err && <p className="mt-2 text-[13.5px] font-semibold text-maple" role="alert">{err}</p>}
    </section>
  );
}
