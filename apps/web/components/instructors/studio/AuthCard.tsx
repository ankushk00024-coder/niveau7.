"use client";

/** Sign in, create the account, choose a new password: one quiet page for all three. */
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";
import { MIN_PASSWORD } from "@/lib/instructors/teacher";
import { line } from "./fields";

export function AuthCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  return (
    <main className="flex min-h-dvh flex-col bg-light px-4 py-5 text-navy sm:py-8" data-testid="teach-auth">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/teach" aria-label="Parlé 7"><Logo /></Link>
        <button type="button" onClick={() => setLocale(locale === "fr" ? "en" : "fr")} className="h-11 px-2 text-[14.5px] font-bold">{locale === "fr" ? "English" : "Français"}</button>
      </div>
      <div className="mx-auto my-auto w-full max-w-md rounded-[32px] bg-white p-6 sm:p-9">
        <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
        {sub && <p className="mt-2 text-[15.5px] leading-relaxed text-slate-ink">{sub}</p>}
        {children}
        <p className="mt-6 text-[14px] text-slate-ink">{t({ en: "Need help? Write to hello@parle7.com.", fr: "Besoin d’aide ? Écrivez à hello@parle7.com." })}</p>
      </div>
    </main>
  );
}
export function PasswordField({ value, onChange, fresh, label }: { value: string; onChange: (v: string) => void; fresh?: boolean; label: string }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor="pw" className="text-[14.5px] font-bold">{label}</label>
      <div className="relative mt-1.5">
        <input id="pw" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value.slice(0, 128))} autoComplete={fresh ? "new-password" : "current-password"} className={`${line} pr-14`} data-testid="password" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t({ en: "Hide password", fr: "Masquer le mot de passe" }) : t({ en: "Show password", fr: "Afficher le mot de passe" })} className="absolute right-1.5 top-1.5 grid h-9 w-11 place-items-center text-slate-ink">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {fresh && <p className="mt-1.5 text-[13.5px] text-slate-ink">{t({ en: `At least ${MIN_PASSWORD} characters. Only you know it: we never see it or e-mail it.`, fr: `Au moins ${MIN_PASSWORD} caractères. Vous seul le connaissez : nous ne le voyons jamais et ne l’envoyons pas par courriel.` })}</p>}
    </div>
  );
}
export const mainBtn = "grid h-13 w-full place-items-center rounded-full bg-maple text-[16px] font-bold text-white transition hover:bg-[#b00f17] active:scale-[0.99] disabled:opacity-45";
