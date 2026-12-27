"use client";

/** Teachers sign in with their e-mail and the password they chose. "Forgot" always answers the same, account or not. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthCard, mainBtn, PasswordField } from "@/components/instructors/studio/AuthCard";
import { line } from "@/components/instructors/studio/fields";
import { keep } from "@/components/instructors/studio/session";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { useI18n } from "@/lib/i18n";
import { teacher } from "@/lib/instructors/portal-client";

export default function TeachSignIn() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [mode, setMode] = useState<"in" | "forgot" | "sent">("in");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!teacher)
    return (
      <AuthCard title={t({ en: "Open your private link", fr: "Ouvrez votre lien privé" })} sub={t({ en: "Your dashboard opens from the link we e-mailed you.", fr: "Votre tableau de bord s’ouvre avec le lien que nous vous avons envoyé." })}>
        {null}
      </AuthCard>
    );
  const api = teacher;
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (mode === "forgot") {
        await api.forgot(email);
        setMode("sent");
      } else {
        keep((await api.signIn(email, pw)).key, true);
        router.push("/teach/dashboard");
        return;
      }
    } catch (x) {
      setErr((x as Error).message === "wrong" ? t({ en: "That e-mail and password don’t match.", fr: "Ce courriel et ce mot de passe ne correspondent pas." }) : t({ en: "No connection. Try again.", fr: "Pas de connexion. Réessayez." }));
    }
    setBusy(false);
  };
  if (mode === "sent")
    return (
      <AuthCard title={t({ en: "Check your e-mail", fr: "Vérifiez vos courriels" })} sub={t({ en: `If ${email} has an instructor account, a link to choose a new password is on its way. It works for one hour.`, fr: `Si ${email} a un compte professeur, un lien pour choisir un nouveau mot de passe est en route. Il fonctionne pendant une heure.` })}>
        {INSTRUCTOR_DEMO && <a href="/instructor-test/mail" className="mt-5 inline-block text-[15px] font-bold underline underline-offset-4">Test site: open the mailbox</a>}
      </AuthCard>
    );
  return (
    <AuthCard title={mode === "in" ? t({ en: "Instructor sign-in", fr: "Connexion des professeurs" }) : t({ en: "Choose a new password", fr: "Choisir un nouveau mot de passe" })} sub={mode === "forgot" ? t({ en: "Enter your e-mail and we’ll send you a link.", fr: "Entrez votre courriel et nous vous enverrons un lien." }) : undefined}>
      <form onSubmit={(e) => void go(e)} className="mt-6 space-y-4">
        <label className="block text-[14.5px] font-bold">
          {t({ en: "E-mail", fr: "Courriel" })}
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" className={`${line} mt-1.5 font-normal`} data-testid="email" />
        </label>
        {mode === "in" && <PasswordField value={pw} onChange={setPw} label={t({ en: "Password", fr: "Mot de passe" })} />}
        {err && <p className="text-[14.5px] font-semibold text-maple" role="alert">{err}</p>}
        <button type="submit" disabled={busy || !email.trim() || (mode === "in" && !pw)} className={mainBtn} data-testid="sign-in">
          {busy ? <Loader2 size={18} className="animate-spin" /> : mode === "in" ? t({ en: "Sign in", fr: "Se connecter" }) : t({ en: "Send me the link", fr: "M’envoyer le lien" })}
        </button>
      </form>
      <button type="button" onClick={() => { setMode(mode === "in" ? "forgot" : "in"); setErr(null); }} className="mt-3 h-11 text-[15px] font-bold underline underline-offset-4" data-testid="forgot">
        {mode === "in" ? t({ en: "I forgot my password", fr: "Mot de passe oublié" }) : t({ en: "Back to sign in", fr: "Retour à la connexion" })}
      </button>
      <p className="mt-4 border-t border-navy/10 pt-4 text-[15px]">
        {t({ en: "Not an instructor yet? ", fr: "Pas encore professeur ? " })}
        <Link href="/teach" className="font-bold underline underline-offset-4">{t({ en: "Apply to teach", fr: "Postuler" })}</Link>
      </p>
      {INSTRUCTOR_DEMO && <p className="mt-4 rounded-2xl bg-light p-3.5 text-[14px]">Test site: sign in as Camille with <b>camille@example.com</b> and <b>parle7test</b>.</p>}
    </AuthCard>
  );
}
