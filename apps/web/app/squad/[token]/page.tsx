"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, Users, XCircle } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { LogoMark } from "@/components/brand/Logo";
import type { SquadInvitePreview } from "@/lib/types";

/** A friend's squad invite: sign in (if needed), see whose squad it is and what's shared, then join in one tap. */
export default function SquadInvitePage() {
  const { token } = useParams<{ token: string }>();
  const { status } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [inv, setInv] = useState<SquadInvitePreview | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    data.getSquadInvite(token).then(setInv).catch(() => setInv(null));
  }, [status, token]);

  async function join() {
    setBusy(true);
    setErr(null);
    try {
      const sq = await data.joinSquadByToken(token);
      data.track({ name: "squad_joined", props: { size: sq.members.length } });
      const goal = await data.getActiveGoal().catch(() => null);
      router.replace(goal ? "/app/squad" : "/onboarding");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  if (status === "loading" || (status === "signed_in" && inv === undefined))
    return (
      <div className="grid min-h-dvh place-items-center bg-light">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );

  const shell = (children: React.ReactNode) => (
    <main className="grid min-h-dvh place-items-center bg-light px-4 py-10">
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-[28px] bg-white p-7 text-center shadow-[0_30px_80px_-40px_rgba(20,33,61,0.45)]" data-testid="squad-join">
        <LogoMark className="mx-auto h-11 w-11" />
        {children}
      </motion.section>
    </main>
  );

  if (status === "signed_out")
    return shell(
      <>
        <h1 className="mt-5 font-display text-[1.7rem] leading-tight text-ink">{t({ en: "You’re invited to a squad", fr: "Vous êtes invité dans une escouade" })}</h1>
        <p className="mt-2 text-[15px] text-slate-ink">{t({ en: "Sign in or create your free account to join and practise French together.", fr: "Connectez-vous ou créez votre compte gratuit pour rejoindre l’escouade et pratiquer ensemble." })}</p>
        <Link href={`/sign-in?next=${encodeURIComponent(`/squad/${token}`)}`} className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-ink-900 text-[16px] font-semibold text-white" data-testid="squad-join-signin">
          {t({ en: "Continue", fr: "Continuer" })}
        </Link>
      </>,
    );

  if (!inv)
    return shell(
      <>
        <XCircle className="mx-auto mt-5 text-maple" size={30} />
        <h1 className="mt-3 text-xl font-semibold text-navy">{t({ en: "This invite link doesn’t work any more.", fr: "Ce lien d’invitation ne fonctionne plus." })}</h1>
        <p className="mt-2 text-[14.5px] text-slate-ink">{t({ en: "Ask your friend to send you their current link.", fr: "Demandez à votre ami de vous envoyer son lien actuel." })}</p>
        <Link href="/app" className="mt-6 inline-flex h-11 items-center rounded-full bg-ink-900 px-6 text-[15px] font-semibold text-white">
          {t({ en: "Go to the app", fr: "Aller à l’appli" })}
        </Link>
      </>,
    );

  return shell(
    <>
      <span className="mx-auto mt-5 grid h-14 w-14 place-items-center rounded-2xl bg-ink-900 text-white">
        <Users size={24} />
      </span>
      <h1 className="mt-4 font-display text-[1.7rem] leading-tight text-ink">
        {inv.owner_name ? t({ en: `${inv.owner_name} invited you to “${inv.name}”`, fr: `${inv.owner_name} vous invite dans « ${inv.name} »` }) : inv.name}
      </h1>
      <p className="mt-1.5 text-[15px] text-slate-ink">{t({ en: `${inv.members} of ${inv.max_members} members`, fr: `${inv.members} membres sur ${inv.max_members}` })}</p>
      <p className="mt-5 flex items-start gap-2 rounded-2xl bg-light/80 px-4 py-3 text-left text-[13.5px] text-navy">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-navy-600" />
        {t({ en: "The squad sees your first name, level, best skill, practice time and streak. Never your answers or recordings. You can leave at any time.", fr: "L’escouade voit votre prénom, votre niveau, votre meilleure compétence, votre temps de pratique et votre série. Jamais vos réponses ni vos enregistrements. Vous pouvez partir à tout moment." })}
      </p>
      {inv.already_member ? (
        <Link href="/app/squad" className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-ink-900 text-[16px] font-semibold text-white">
          {t({ en: "You’re in. Open the squad", fr: "Vous en faites partie. Ouvrir l’escouade" })}
        </Link>
      ) : inv.full ? (
        <p className="mt-6 rounded-2xl bg-maple/[0.07] px-4 py-3 text-[14.5px] text-navy">{t({ en: "This squad is full.", fr: "Cette escouade est complète." })}</p>
      ) : (
        <button type="button" onClick={join} disabled={busy} data-testid="squad-join-btn" className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple text-[16px] font-bold text-white transition hover:bg-[#b00f17] disabled:opacity-60">
          {busy ? <Loader2 size={17} className="animate-spin" /> : t({ en: "Join the squad", fr: "Rejoindre l’escouade" })}
        </button>
      )}
      {err && (
        <p role="alert" className="mt-3 text-[14px] text-maple">
          {err === "squad_full" ? t({ en: "This squad just filled up.", fr: "Cette escouade vient d’être complète." }) : t({ en: "We couldn’t add you. Try again in a moment.", fr: "Impossible de vous ajouter. Réessayez dans un instant." })}
        </p>
      )}
      <p className="mt-4 text-[13px] text-slate-ink">{t({ en: "Joining replaces any squad you’re in now.", fr: "Rejoindre remplace votre escouade actuelle." })}</p>
    </>,
  );
}
