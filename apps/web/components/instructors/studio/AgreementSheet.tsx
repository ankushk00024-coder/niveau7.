"use client";

/** The instructor agreement: read it, tick the box, type your full name. Also opens again later to re-read what was signed. */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { agreement, AGREEMENT_VERSION, validSignature } from "@/lib/instructors/agreement";
import type { Signature } from "@/lib/instructors/teacher";
import { Sheet } from "../SessionCard";
import { line } from "./fields";

export function AgreementText() {
  const { locale } = useI18n();
  return (
    <ol className="space-y-6">
      {agreement(locale === "fr").map((s, i) => (
        <li key={s.title}>
          <h3 className="text-[18px] font-bold">{i + 1}. {s.title}</h3>
          {s.body.map((b) => <p key={b} className="mt-1.5 max-w-[68ch] text-[15.5px] leading-relaxed">{b}</p>)}
        </li>
      ))}
    </ol>
  );
}

export function AgreementSheet({ signed, again, onClose, onSign }: { signed?: Signature | null; again?: boolean; onClose: () => void; onSign?: (name: string) => Promise<void> }) {
  const { t, locale } = useI18n();
  const [ok, setOk] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const day = (x: string) => new Date(x).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { dateStyle: "long" });
  return (
    <Sheet wide title={t({ en: "Instructor agreement", fr: "Entente des professeurs" })} onClose={onClose}>
      <div data-testid="agreement">
        <p className="mt-2 text-[15px] text-slate-ink">
          {again
            ? t({ en: "The agreement has changed since you signed it. Please read it again.", fr: "L’entente a changé depuis votre signature. Merci de la relire." })
            : t({ en: "Between you and Parlé 7, in plain words. It takes about five minutes to read.", fr: "Entre vous et Parlé 7, en mots simples. Environ cinq minutes de lecture." })}{" "}
          {t({ en: `Version ${AGREEMENT_VERSION}.`, fr: `Version ${AGREEMENT_VERSION}.` })}
        </p>
        <div className="mt-6"><AgreementText /></div>
        {onSign ? (
          <form
            className="mt-8 rounded-[24px] bg-light p-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(false);
              try {
                await onSign(name);
              } catch {
                setErr(true);
                setBusy(false);
              }
            }}
          >
            <label className="flex items-start gap-3 text-[15.5px] font-semibold leading-snug">
              <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#002654]" data-testid="agree" />
              {t({ en: "I have read this agreement and I accept it.", fr: "J’ai lu cette entente et je l’accepte." })}
            </label>
            <label className="mt-4 block text-[14.5px] font-bold">
              {t({ en: "Your full legal name, as your signature", fr: "Votre nom légal complet, en guise de signature" })}
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} autoComplete="name" className={`${line} mt-1.5 bg-white`} data-testid="signature" />
            </label>
            {err && <p className="mt-2 text-[14px] font-semibold text-maple" role="alert">{t({ en: "Not saved. Check your name and try again.", fr: "Non enregistré. Vérifiez votre nom et réessayez." })}</p>}
            <button type="submit" disabled={busy || !ok || !validSignature(name)} className="mt-4 grid h-13 w-full place-items-center rounded-full bg-maple text-[16px] font-bold text-white transition hover:bg-[#b00f17] disabled:opacity-45" data-testid="sign">
              {busy ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Sign the agreement", fr: "Signer l’entente" })}
            </button>
            <p className="mt-2.5 text-center text-[13.5px] text-slate-ink">{t({ en: "We save your name, today’s date and this version, and e-mail you a confirmation.", fr: "Nous gardons votre nom, la date du jour et cette version, et vous envoyons une confirmation." })}</p>
          </form>
        ) : (
          signed && <p className="mt-8 rounded-[24px] bg-light p-5 text-[15.5px] font-semibold">{t({ en: `Signed by ${signed.name} on ${day(signed.at)}, version ${signed.version}.`, fr: `Signée par ${signed.name} le ${day(signed.at)}, version ${signed.version}.` })}</p>
        )}
      </div>
    </Sheet>
  );
}
