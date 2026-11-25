"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Building2, Check, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_SCOPE, onBrand, type ShareScope } from "@/lib/b2b/cohort";
import { SCOPE_LABEL } from "@/components/b2b/bits";
import { Toggle } from "@/components/trust/bits";
import { LogoMark } from "@/components/brand/Logo";

type Inv = Awaited<ReturnType<typeof data.getInvite>>;

export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const { status } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [inv, setInv] = useState<Inv | undefined>(undefined);
  const [scope, setScope] = useState<ShareScope>(DEFAULT_SCOPE);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    data.getInvite(token).then(setInv);
  }, [token]);

  if (inv === undefined || status === "loading")
    return (
      <div className="grid min-h-dvh place-items-center bg-paper">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );
  if (!inv || inv.invite.status !== "pending")
    return (
      <main className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <XCircle className="mx-auto text-maple" size={34} />
          <h1 className="mt-4 text-xl font-semibold text-navy">{t({ en: "This invite link isn’t valid any more.", fr: "Ce lien d’invitation n’est plus valide." })}</h1>
          <p className="mt-2 text-[14px] text-slate-ink">{t({ en: "Ask your consultant for a new link.", fr: "Demandez un nouveau lien à votre consultant." })}</p>
          <Link href="/app" className="mt-6 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white">
            {t({ en: "Go to the app", fr: "Aller à l’appli" })}
          </Link>
        </div>
      </main>
    );
  const o = inv.org;
  const fg = onBrand(o.brand_color);
  return (
    <main className="min-h-dvh bg-paper">
      <div className="px-4 pb-24 pt-14 text-center" style={{ background: o.brand_color, color: fg }}>
        <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-white/90">
          {o.logo_data_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.logo_data_url} alt="" className="h-full w-full object-contain p-1.5" />
          ) : (
            <Building2 className="text-navy" size={26} />
          )}
        </motion.div>
        <h1 className="mx-auto mt-5 max-w-xl text-[clamp(1.7rem,4vw,2.4rem)] font-semibold leading-tight tracking-tight">{t({ en: `${o.name} invited you to Niveau 7`, fr: `${o.name} vous invite sur Niveau 7` })}</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] opacity-75">{t({ en: "Practise for TEF/TCF on your own — and let your consultant follow your progress, on your terms.", fr: "Préparez le TEF/TCF à votre rythme — et laissez votre consultant suivre vos progrès, selon vos conditions." })}</p>
      </div>
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="relative mx-auto -mt-16 max-w-lg rounded-[26px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.45)]" data-testid="join-card">
        <h2 className="flex items-center gap-2 font-semibold text-navy">
          <ShieldCheck size={17} className="text-teal" /> {t({ en: `What ${o.name} can see`, fr: `Ce que ${o.name} peut voir` })}
        </h2>
        <p className="mt-1 text-[13px] text-slate-ink">{t({ en: "You can change this or leave at any time from your Me page.", fr: "Vous pouvez le modifier ou partir à tout moment depuis votre page Moi." })}</p>
        <div className="mt-4 space-y-3.5">
          {(Object.keys(SCOPE_LABEL) as (keyof ShareScope)[]).map((k) => (
            <Toggle key={k} on={scope[k]} onChange={(v) => setScope({ ...scope, [k]: v })} label={t(SCOPE_LABEL[k])} testId={`scope-${k}`} />
          ))}
        </div>
        <p className="mt-4 rounded-xl bg-light/70 px-3.5 py-2.5 text-[12.5px] text-slate-ink">{t({ en: "Never shared: your recordings, messages, payment details or first language.", fr: "Jamais partagé : vos enregistrements, messages, paiements ou votre langue maternelle." })}</p>
        {err && <p className="mt-3 text-[13px] text-maple">{t({ en: "Couldn’t join — the link may have expired.", fr: "Impossible de rejoindre — le lien a peut-être expiré." })}</p>}
        {status === "signed_in" ? (
          <button
            onClick={async () => {
              setBusy(true);
              try {
                await data.acceptInvite(token, scope);
                router.push("/app/me?joined=1");
              } catch {
                setErr(true);
                setBusy(false);
              }
            }}
            disabled={busy}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold disabled:opacity-50"
            style={{ background: o.brand_color, color: fg }}
            data-testid="accept-invite"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {t({ en: `Join ${o.name}`, fr: `Rejoindre ${o.name}` })}
          </button>
        ) : (
          <Link href={`/sign-in?mode=signup&next=${encodeURIComponent(`/join/${token}`)}`} className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl text-[15px] font-semibold" style={{ background: o.brand_color, color: fg }}>
            {t({ en: "Create a free account to join", fr: "Créer un compte gratuit pour rejoindre" })}
          </Link>
        )}
      </motion.section>
    </main>
  );
}
