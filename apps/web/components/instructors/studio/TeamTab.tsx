"use client";

/** The teacher and the Parlé 7 team: ask for something, read the answers, re-read the agreement. */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { teacher } from "@/lib/instructors/portal-client";
import type { TeacherStudio } from "@/lib/instructors/teacher";
import { fmtWhen } from "../bits";
import { AgreementSheet } from "./AgreementSheet";
import { area } from "./fields";

export function TeamTab({ k, s, reload }: { k: string; s: TeacherStudio; reload: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const [body, setBody] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | "error">("");
  const [read, setRead] = useState(false);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start" data-testid="team-tab">
      <section className="rounded-[32px] bg-white p-5 sm:p-8">
        <h2 className="text-[26px] font-bold leading-tight">{t({ en: "Request something", fr: "Demander quelque chose" })}</h2>
        <p className="mt-2 max-w-[60ch] text-[15.5px] leading-relaxed text-slate-ink">{t({ en: "Something special you’d like on your profile, a question about a payment, an idea. The team answers here and by e-mail.", fr: "Quelque chose de spécial sur votre profil, une question sur un paiement, une idée. L’équipe répond ici et par courriel." })}</p>
        <form
          className="mt-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setState("busy");
            try {
              await teacher!.request(k, body);
              setBody("");
              setState("sent");
              await reload();
            } catch {
              setState("error");
            }
          }}
        >
          <textarea value={body} onChange={(e) => { setBody(e.target.value.slice(0, 2000)); setState(""); }} rows={4} aria-label={t({ en: "Your request", fr: "Votre demande" })} className={area} data-testid="request-box" />
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button type="submit" disabled={state === "busy" || body.trim().length < 5} className="grid h-12 place-items-center rounded-full bg-maple px-7 text-[15px] font-bold text-white disabled:opacity-45" data-testid="request-send">{state === "busy" ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Send to the team", fr: "Envoyer à l’équipe" })}</button>
            <p role="status" className="text-[14.5px] font-semibold">{state === "sent" ? t({ en: "Sent. We’ll answer soon.", fr: "Envoyé. Nous répondrons bientôt." }) : state === "error" ? t({ en: "Not sent. Try again.", fr: "Non envoyé. Réessayez." }) : ""}</p>
          </div>
        </form>
        {s.requests.length > 0 && (
          <ul className="mt-7 divide-y divide-navy/[0.08] border-t border-navy/[0.08]">
            {s.requests.map((r) => (
              <li key={r.id} className="py-4">
                <p className="text-[13.5px] text-slate-ink">{fmtWhen(r.created_at, locale)}</p>
                <p className="mt-1 whitespace-pre-wrap text-[15.5px] leading-relaxed">{r.body}</p>
                {r.answer ? <p className="mt-2.5 whitespace-pre-wrap rounded-2xl bg-[#dce6f5] p-4 text-[15.5px] leading-relaxed"><b className="block text-[14px]">{t({ en: "Parlé 7 team", fr: "Équipe Parlé 7" })}</b>{r.answer}</p> : <p className="mt-1.5 text-[14px] font-semibold text-slate-ink">{t({ en: "Waiting for an answer", fr: "En attente de réponse" })}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-[32px] bg-ink-900 p-5 text-white sm:p-6">
        <h2 className="text-[20px] font-bold">{t({ en: "Your agreement", fr: "Votre entente" })}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-white/85">
          {s.signature
            ? t({ en: `Signed on ${fmtWhen(s.signature.at, locale)}, version ${s.signature.version}.`, fr: `Signée le ${fmtWhen(s.signature.at, locale)}, version ${s.signature.version}.` })
            : t({ en: "You sign it before you send us your profile. You can read it now.", fr: "Vous la signez avant de nous envoyer votre profil. Vous pouvez déjà la lire." })}
          {s.signature && s.must_sign && <b className="mt-2 block">{t({ en: "It has changed. Please read and sign the new version.", fr: "Elle a changé. Merci de lire et de signer la nouvelle version." })}</b>}
        </p>
        <button type="button" onClick={() => setRead(true)} className="mt-4 h-12 w-full rounded-full bg-white text-[15px] font-bold text-ink-900" data-testid="read-agreement">{t({ en: "Read the agreement", fr: "Lire l’entente" })}</button>
      </section>
      {read && <AgreementSheet signed={s.signature} again={!!s.signature && s.must_sign} onClose={() => setRead(false)} onSign={s.signature && s.must_sign ? async (n) => { await teacher!.sign(k, n); await reload(); setRead(false); } : undefined} />}
    </div>
  );
}
