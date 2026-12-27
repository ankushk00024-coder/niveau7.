"use client";

/** Opened from an e-mail: #i=… creates the account, #r=… sets a new password. The link works once. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthCard, mainBtn, PasswordField } from "@/components/instructors/studio/AuthCard";
import { line } from "@/components/instructors/studio/fields";
import { keep } from "@/components/instructors/studio/session";
import { useI18n } from "@/lib/i18n";
import { teacher } from "@/lib/instructors/portal-client";
import { MIN_PASSWORD } from "@/lib/instructors/teacher";

export default function TeachAccount() {
  const { t } = useI18n();
  const router = useRouter();
  const [link, setLink] = useState<{ kind: "i" | "r"; token: string; name: string; email: string } | null | undefined>(undefined);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const m = /^#([ir])=([\w-]{20,})$/.exec(window.location.hash);
    if (!m || !teacher) return setLink(null);
    const kind = m[1] as "i" | "r";
    teacher.peek(kind, m[2]).then((x) => setLink({ kind, token: m[2], ...x })).catch(() => setLink(null));
  }, []);
  if (link === undefined) return <AuthCard title={t({ en: "One moment", fr: "Un instant" })}><Loader2 className="mt-6 animate-spin" /></AuthCard>;
  if (!link)
    return (
      <AuthCard title={t({ en: "This link has already been used or is too old", fr: "Ce lien a déjà servi ou a expiré" })} sub={t({ en: "If you have chosen a password, sign in with it. If not, ask for a new link.", fr: "Si vous avez choisi un mot de passe, connectez-vous. Sinon, demandez un nouveau lien." })}>
        <Link href="/teach/sign-in" className={`${mainBtn} mt-6`}>{t({ en: "Go to sign-in", fr: "Aller à la connexion" })}</Link>
      </AuthCard>
    );
  const fresh = link.kind === "i";
  const first = link.name.split(" ")[0];
  return (
    <AuthCard
      title={fresh ? t({ en: `Welcome, ${first}`, fr: `Bienvenue, ${first}` }) : t({ en: "Choose a new password", fr: "Choisissez un nouveau mot de passe" })}
      sub={fresh ? t({ en: "Your application is approved. Choose a password, then set up your profile. We’ve already copied in what you told us.", fr: "Votre candidature est acceptée. Choisissez un mot de passe, puis préparez votre profil. Nous y avons déjà mis vos réponses." }) : undefined}
    >
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(false);
          try {
            keep((await teacher!.setPassword(link.kind, link.token, link.email, pw)).key, true);
            router.push("/teach/dashboard");
          } catch {
            setErr(true);
            setBusy(false);
          }
        }}
      >
        <label className="block text-[14.5px] font-bold">
          {t({ en: "E-mail", fr: "Courriel" })}
          <input value={link.email} readOnly autoComplete="username" className={`${line} mt-1.5 font-normal`} />
        </label>
        <PasswordField value={pw} onChange={setPw} fresh label={t({ en: "Your password", fr: "Votre mot de passe" })} />
        {err && <p className="text-[14.5px] font-semibold text-maple" role="alert">{t({ en: "That didn’t work. Open the link from your e-mail again.", fr: "Cela n’a pas fonctionné. Ouvrez à nouveau le lien du courriel." })}</p>}
        <button type="submit" disabled={busy || pw.length < MIN_PASSWORD} className={mainBtn} data-testid="create-account">
          {busy ? <Loader2 size={18} className="animate-spin" /> : fresh ? t({ en: "Create my account", fr: "Créer mon compte" }) : t({ en: "Save and sign in", fr: "Enregistrer et me connecter" })}
        </button>
      </form>
    </AuthCard>
  );
}
