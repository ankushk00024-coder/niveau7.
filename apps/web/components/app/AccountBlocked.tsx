"use client";

import { LogOut, ShieldAlert } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";
import type { AccountState } from "@/lib/data/source";

/** Shown instead of the app while an account is suspended or deactivated (the server refuses the work anyway). */
export function AccountBlocked({ state, onSignOut }: { state: AccountState; onSignOut: () => void }) {
  const { t, locale } = useI18n();
  const until = state.ends_at ? new Date(state.ends_at).toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", { dateStyle: "long", timeStyle: "short" }) : null;
  const deactivated = state.kind === "deactivation";
  return (
    <main className="grid min-h-dvh place-items-center bg-light px-4" data-testid="account-blocked">
      <section className="w-full max-w-md rounded-[28px] bg-white p-8 text-center shadow-[0_30px_80px_-40px_rgba(20,33,61,0.45)]">
        <LogoMark className="mx-auto h-11 w-11" />
        <span className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-2xl bg-maple/10 text-maple">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 font-display text-[1.7rem] leading-tight text-ink">
          {deactivated ? t({ en: "This account is deactivated", fr: "Ce compte est désactivé" }) : t({ en: "Your account is paused", fr: "Votre compte est suspendu" })}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">
          {deactivated
            ? t({ en: "You can't use Parlé 7 with this account right now.", fr: "Vous ne pouvez pas utiliser Parlé 7 avec ce compte pour le moment." })
            : until
              ? t({ en: `You can use Parlé 7 again from ${until}.`, fr: `Vous pourrez utiliser Parlé 7 à nouveau à partir du ${until}.` })
              : t({ en: "Your access is paused until our team reviews it.", fr: "Votre accès est suspendu jusqu'à l'examen par notre équipe." })}
        </p>
        {state.reason && (
          <p className="mt-4 rounded-2xl bg-light/80 px-4 py-3 text-left text-[14px] text-navy">
            <span className="font-semibold">{t({ en: "Reason: ", fr: "Motif : " })}</span>
            {state.reason}
          </p>
        )}
        <p className="mt-4 text-[14px] text-slate-ink">
          {t({ en: "If you think this is a mistake, contact the Parlé 7 team.", fr: "Si vous pensez que c’est une erreur, contactez l’équipe Parlé 7." })}
        </p>
        <button type="button" onClick={onSignOut} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink-900 px-6 text-[15px] font-semibold text-white">
          <LogOut size={16} /> {t({ en: "Sign out", fr: "Se déconnecter" })}
        </button>
      </section>
    </main>
  );
}
