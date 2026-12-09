"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { data } from "@/lib/data";

/** Where Google / magic links return. The Supabase client exchanges the one-time code on load (PKCE); our own e-mail's
 *  one-tap button carries ?token_hash=…&type=… and is verified here. */
export default function AuthCallbackPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { refresh } = useAuth();
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      const err = url.searchParams.get("error_description") ?? hash.get("error_description");
      if (err) return setFailed(err);
      const raw = url.searchParams.get("next");
      const next = raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\") ? raw : "/app";
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type") === "signup" ? "signup" : "magiclink";
      try {
        // one-tap button in our sign-in e-mail: works in any browser (no PKCE verifier needed)
        if (tokenHash && /^[A-Za-z0-9_-]{10,200}$/.test(tokenHash)) await data.verifyEmailLink(tokenHash, type);
        const s = await data.getSession();
        if (!alive) return;
        if (!s) return setFailed("no_session");
        await refresh();
        const goal = next.startsWith("/app") ? await data.getActiveGoal() : true;
        try {
          sessionStorage.setItem("n7.justSignedIn", "1");
        } catch {}
        router.replace(goal ? next : "/onboarding");
      } catch {
        if (alive) setFailed("no_session");
      }
    })();
    return () => {
      alive = false;
    };
  }, [refresh, router]);

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5">
      <div className="w-full max-w-[400px] text-center">
        <Logo className="mx-auto" />
        {!failed ? (
          <div className="mt-10" role="status" aria-live="polite">
            <Loader2 className="mx-auto animate-spin text-teal" size={28} aria-hidden />
            <p className="mt-4 text-[15px] text-slate-ink">{t({ en: "Signing you in…", fr: "Connexion en cours…" })}</p>
          </div>
        ) : (
          <div className="mt-10 rounded-[22px] border border-navy/10 bg-white p-6 text-left shadow-md">
            <ShieldAlert className="text-maple" size={22} aria-hidden />
            <h1 className="mt-3 text-lg font-semibold text-navy">{t({ en: "That sign-in link didn’t work", fr: "Ce lien de connexion n’a pas fonctionné" })}</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-slate-ink">
              {t({
                en: "Links expire after an hour and only work in the browser where you asked for them. You can use the 6-digit code from the same email instead, or ask for a new one.",
                fr: "Les liens expirent après une heure et ne fonctionnent que dans le navigateur où vous les avez demandés. Vous pouvez utiliser le code à 6 chiffres du même courriel, ou en demander un nouveau.",
              })}
            </p>
            <Link href="/sign-in" className="mt-5 inline-flex h-11 items-center rounded-full bg-navy px-5 text-sm font-medium text-white transition hover:bg-ink-900">
              {t({ en: "Back to sign-in", fr: "Retour à la connexion" })}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
