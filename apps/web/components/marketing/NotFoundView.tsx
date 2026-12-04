"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";

/** Branded 404 body (used by the global 404 and each root layout). Links follow the page language. */
export function NotFoundView() {
  const { t, lp } = useI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center">
      <Logo />
      <h1 className="mt-10 text-[1.75rem] font-bold text-navy">{t({ en: "This page doesn’t exist", fr: "Cette page n’existe pas" })}</h1>
      <p className="mt-2 max-w-sm text-[15px] text-slate-ink">
        {t({ en: "The link may be old or mistyped. Your progress is safe.", fr: "Le lien est peut-être ancien ou mal écrit. Vos progrès sont en sécurité." })}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/app" className="rounded-2xl bg-ink-900 px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-ink">
          {t({ en: "Go to my dashboard", fr: "Aller à mon tableau de bord" })}
        </Link>
        <Link href={lp("/")} className="rounded-2xl border border-navy/15 px-6 py-3 text-[15px] font-semibold text-navy transition hover:border-navy/30">
          {t({ en: "Home page", fr: "Page d’accueil" })}
        </Link>
      </div>
    </main>
  );
}
