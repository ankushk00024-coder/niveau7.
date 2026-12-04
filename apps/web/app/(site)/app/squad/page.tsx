"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, LogOut, RefreshCw, Share2, ShieldCheck, Users } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useBilling, goToCheckout, billingErrorText } from "@/lib/billing/useBilling";
import { formatPrice, PLANS, DEFAULT_PLAN } from "@/lib/billing/catalog";
import { Leaderboard, SAMPLE_SQUAD } from "@/components/squad/Leaderboard";
import type { MySquad } from "@/lib/types";

const PLAN = PLANS[DEFAULT_PLAN];
const linkFor = (token: string) => (typeof window === "undefined" ? `/squad/${token}` : `${window.location.origin}/squad/${token}`);

/** Squad: your own group by invite link (Premium to create), with a live leaderboard of everyone's practice. */
export default function SquadPage() {
  const { t } = useI18n();
  const { billing } = useBilling();
  const [sq, setSq] = useState<MySquad | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      await data.publishSquadStats();
    } catch {}
    setSq(await data.getMySquad().catch(() => null));
  }, []);
  useEffect(() => {
    void load();
    const id = setInterval(() => void data.getMySquad().then(setSq).catch(() => {}), 60_000); // squadmates' minutes update live
    return () => clearInterval(id);
  }, [load]);

  const premium = !!billing?.has_access;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-[2rem] leading-tight text-ink">{t({ en: "Squad", fr: "Escouade" })}</h1>
        <p className="text-[15px] text-slate-ink">{t({ en: "Practise with friends. See who’s putting in the hours.", fr: "Pratiquez entre amis. Voyez qui y met les heures." })}</p>
      </div>
      {sq === undefined || !billing ? (
        <div className="h-[420px] animate-pulse rounded-[24px] bg-white" />
      ) : sq ? (
        <InSquad sq={sq} premium={premium} onChange={setSq} />
      ) : premium ? (
        <Create onCreated={setSq} />
      ) : (
        <FreePreview />
      )}
    </div>
  );
}

function Create({ onCreated }: { onCreated: (s: MySquad) => void }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const first = (profile?.display_name ?? "").trim().split(/\s+/)[0];
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <section className="rounded-[24px] bg-ink-900 p-6 text-white sm:p-8" data-testid="squad-create">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-maple">
        <Users size={22} />
      </span>
      <h2 className="mt-4 font-display text-[1.7rem] leading-tight">{t({ en: "Start your squad", fr: "Créez votre escouade" })}</h2>
      <p className="mt-1.5 max-w-md text-[15.5px] text-white/80">{t({ en: "Create it, copy the link and send it to up to 7 friends. Everyone who joins shows up on your leaderboard.", fr: "Créez-la, copiez le lien et envoyez-le à 7 amis maximum. Chaque personne qui rejoint apparaît dans votre classement." })}</p>
      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(false);
          try {
            const s = await data.createMySquad(name);
            data.track({ name: "squad_created", props: { size: s.members.length } });
            onCreated(s);
          } catch {
            setErr(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="squad-name" className="sr-only">
          {t({ en: "Squad name", fr: "Nom de l’escouade" })}
        </label>
        <input
          id="squad-name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder={first ? t({ en: `${first}’s squad`, fr: `L’escouade de ${first}` }) : t({ en: "Squad name", fr: "Nom de l’escouade" })}
          className="h-12 flex-1 rounded-2xl border border-white/20 bg-white/[0.06] px-4 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-white/50"
        />
        <button type="submit" disabled={busy} data-testid="squad-create-btn" className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-maple px-6 text-[15px] font-bold text-white transition hover:bg-[#b00f17] disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} {t({ en: "Create and get the link", fr: "Créer et obtenir le lien" })}
        </button>
      </form>
      {err && (
        <p role="alert" className="mt-3 text-[14px] text-white">
          {t({ en: "We couldn’t create your squad. Try again in a moment.", fr: "Impossible de créer votre escouade. Réessayez dans un instant." })}
        </p>
      )}
    </section>
  );
}

function InviteLink({ sq, onChange }: { sq: MySquad; onChange: (s: MySquad) => void }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  const url = linkFor(sq.token);
  const full = sq.members.length >= sq.max_members;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      (document.getElementById("squad-link") as HTMLInputElement | null)?.select();
    }
    setCopied(true);
    data.track({ name: "squad_link_copied", props: { method: "copy" } });
    setTimeout(() => setCopied(false), 2000);
  }
  async function share() {
    try {
      await navigator.share({ title: sq.name, text: t({ en: "Join my Parlé 7 squad and practise French with me:", fr: "Rejoignez mon escouade Parlé 7 pour pratiquer le français avec moi :" }), url });
      data.track({ name: "squad_link_copied", props: { method: "share" } });
    } catch {}
  }

  return (
    <div className="mt-5 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10" data-testid="squad-invite">
      <p className="text-[14px] font-semibold">{full ? t({ en: "Your squad is full", fr: "Votre escouade est complète" }) : t({ en: "Invite link", fr: "Lien d’invitation" })}</p>
      <p className="text-[13px] text-white/75">
        {full
          ? t({ en: `${sq.max_members} of ${sq.max_members} places taken.`, fr: `${sq.max_members} places sur ${sq.max_members} prises.` })
          : t({ en: `Anyone with this link can join. ${sq.max_members - sq.members.length} places left.`, fr: `Toute personne ayant ce lien peut rejoindre. ${sq.max_members - sq.members.length} places restantes.` })}
      </p>
      {!full && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="squad-link" className="sr-only">
            {t({ en: "Invite link", fr: "Lien d’invitation" })}
          </label>
          <input id="squad-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 font-mono text-[13px] text-white outline-none" data-testid="squad-link" />
          <div className="flex gap-2">
            <button type="button" onClick={copy} data-testid="squad-copy" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 text-[14px] font-semibold text-ink-900 sm:flex-none">
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t({ en: "Copied", fr: "Copié" }) : t({ en: "Copy link", fr: "Copier le lien" })}
            </button>
            {canShare && (
              <button type="button" onClick={share} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/25 px-4 text-[14px] font-semibold text-white" aria-label={t({ en: "Share", fr: "Partager" })}>
                <Share2 size={15} />
              </button>
            )}
          </div>
        </div>
      )}
      {sq.is_owner && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (!confirm(t({ en: "Make a new link? The old link will stop working. People already in your squad stay.", fr: "Créer un nouveau lien ? L’ancien ne fonctionnera plus. Les membres actuels restent." }))) return;
            setBusy(true);
            try {
              onChange(await data.resetSquadLink());
            } finally {
              setBusy(false);
            }
          }}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-white/75 hover:text-white"
        >
          <RefreshCw size={13} className={busy ? "animate-spin" : ""} /> {t({ en: "Make a new link", fr: "Nouveau lien" })}
        </button>
      )}
    </div>
  );
}

function InSquad({ sq, premium, onChange }: { sq: MySquad; premium: boolean; onChange: (s: MySquad | null) => void }) {
  const { t } = useI18n();
  const [leaving, setLeaving] = useState(false);
  const today = sq.members.filter((m) => m.practised_today).length;
  return (
    <>
      <section className="rounded-[24px] bg-ink-900 p-6 text-white sm:p-7" data-testid="squad-home">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[1.7rem] leading-tight" data-testid="squad-name">{sq.name}</h2>
            <p className="mt-1 text-[14.5px] text-white/80">
              {t({ en: `${sq.members.length} of ${sq.max_members} members · ${today} practised today`, fr: `${sq.members.length} membres sur ${sq.max_members} · ${today} ont pratiqué aujourd’hui` })}
            </p>
          </div>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10">
            <Users size={20} />
          </span>
        </div>
        {premium || sq.is_owner ? (
          <InviteLink sq={sq} onChange={onChange} />
        ) : (
          <p className="mt-5 rounded-2xl bg-white/[0.07] px-4 py-3 text-[14px] text-white/85 ring-1 ring-white/10">
            {t({ en: "Inviting friends is part of Premium. Your squad owner can share the link.", fr: "Inviter des amis fait partie de Premium. Le créateur de l’escouade peut partager le lien." })}
          </p>
        )}
      </section>

      <Leaderboard members={sq.members} />
      {sq.members.length === 1 && (
        <p className="px-1 text-[14px] text-slate-ink" data-testid="squad-alone">
          {t({ en: "It’s just you for now. Send the link to a friend and they’ll appear here as soon as they join.", fr: "Vous êtes seul pour l’instant. Envoyez le lien à un ami : il apparaîtra ici dès qu’il rejoindra." })}
        </p>
      )}

      <p className="flex items-start gap-2 px-1 text-[13.5px] text-slate-ink">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-navy-600" />
        {t({ en: "Your squad sees your first name, level, best skill, practice time and streak. Never your answers, recordings or anything else.", fr: "Votre escouade voit votre prénom, votre niveau, votre meilleure compétence, votre temps de pratique et votre série. Jamais vos réponses, vos enregistrements ni rien d’autre." })}
      </p>
      <button
        type="button"
        disabled={leaving}
        data-testid="squad-leave"
        onClick={async () => {
          if (!confirm(t({ en: `Leave ${sq.name}?`, fr: `Quitter ${sq.name} ?` }))) return;
          setLeaving(true);
          try {
            await data.leaveMySquad();
            onChange(null);
          } finally {
            setLeaving(false);
          }
        }}
        className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-medium text-slate-ink hover:bg-white hover:text-maple"
      >
        {leaving ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} {t({ en: "Leave squad", fr: "Quitter l’escouade" })}
      </button>
    </>
  );
}

function FreePreview() {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const price = formatPrice(PLAN.amount, PLAN.currency, locale);
  return (
    <>
      <section className="rounded-[24px] bg-ink-900 p-6 text-white sm:p-8" data-testid="squad-upsell">
        <span className="inline-flex rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold">Premium</span>
        <h2 className="mt-4 font-display text-[1.8rem] leading-tight">{t({ en: "Make your own squad", fr: "Créez votre propre escouade" })}</h2>
        <p className="mt-2 max-w-lg text-[15.5px] text-white/80">
          {t({
            en: `Get one link, invite up to 7 friends and see everyone’s level, best skill and hours on one leaderboard. Included in Premium, just ${price} CAD a month.`,
            fr: `Un seul lien, jusqu’à 7 amis, et le niveau, la meilleure compétence et les heures de chacun dans un même classement. Inclus dans Premium, seulement ${price} CAD par mois.`,
          })}
        </p>
        <button
          type="button"
          disabled={busy}
          data-testid="squad-buy"
          onClick={async () => {
            setBusy(true);
            setErr(await goToCheckout());
            setBusy(false);
          }}
          className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-maple px-7 text-[16px] font-bold text-white transition hover:bg-[#b00f17] disabled:opacity-60"
        >
          {busy ? <Loader2 size={17} className="animate-spin" /> : t({ en: `Get Premium for ${price}/month`, fr: `Passer à Premium, ${price}/mois` })}
        </button>
        {err && (
          <p role="alert" className="mt-3 text-[14px] text-white">
            {billingErrorText(err, t)}
          </p>
        )}
        <p className="mt-4 text-[13.5px] text-white/75">{t({ en: "Got an invite link from a friend? Open it to join their squad.", fr: "Un ami vous a envoyé un lien ? Ouvrez-le pour rejoindre son escouade." })}</p>
      </section>
      <div>
        <p className="mb-2 px-1 text-[14px] text-slate-ink">{t({ en: "What a squad looks like. These are sample learners, not real people.", fr: "À quoi ressemble une escouade. Ce sont des exemples, pas de vraies personnes." })}</p>
        <Leaderboard members={SAMPLE_SQUAD} sample />
      </div>
    </>
  );
}
