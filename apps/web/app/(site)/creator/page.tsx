"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Gift, KeyRound, Link2, MousePointerClick, RefreshCw, ShieldCheck, UserPlus, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { BarList, CHART, LineChart } from "@/components/admin/control/charts";
import { loadData } from "@/lib/data/lazy";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { lastDay, useNewYear } from "@/lib/loyalty/useNewYear";
import { cad, discountShort, durationText, keyFromHash, linkFor, plansText, SOURCES, type CodeState, type CreatorPortal } from "@/lib/referral/shared";

type Bi = { en: string; fr: string };

/**
 * A creator's own dashboard, opened from the private link the Parlé 7 team e-mailed them (/creator#k=…). Read-only and only
 * their numbers: clicks, sign-ups, paying learners and what they earned with us (never our revenue). Never anyone's name or e-mail. No sign-in, no other pages.
 */
export default function CreatorDashboardPage() {
  const { t, locale, setLocale } = useI18n();
  const fr = locale === "fr";
  const [state, setState] = useState<"loading" | "nokey" | "invalid" | "error" | "ok">("loading");
  const [d, setD] = useState<CreatorPortal | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (k: string, quiet = false) => {
    if (quiet) setRefreshing(true);
    try {
      const data = await loadData();
      const r = await data.creatorPortal(k);
      if (!r) {
        setState("invalid");
        return;
      }
      setD(r);
      setState("ok");
    } catch {
      if (!quiet) setState("error");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let k = keyFromHash(window.location.hash);
    try {
      if (k) sessionStorage.setItem("p7.creator.key", k);
      else k = sessionStorage.getItem("p7.creator.key");
    } catch {}
    if (!k) {
      setState("nokey");
      return;
    }
    setKey(k);
    void load(k);
    const id = setInterval(() => document.visibilityState === "visible" && load(k!, true), 60_000);
    return () => clearInterval(id);
  }, [load]);


  return (
    <main className="min-h-dvh bg-[#f4f6fa] text-navy" data-testid="creator-dashboard">
      <header className="sticky top-0 z-20 border-b border-navy/[0.06] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Parlé 7">
            <Logo />
          </Link>
          <span className="hidden rounded-full bg-ink-900 px-2.5 py-0.5 text-[11.5px] font-semibold text-white sm:inline">{t({ en: "Creator dashboard", fr: "Tableau de bord créateur" })}</span>
          <div className="ml-auto flex items-center gap-1 rounded-xl bg-navy/[0.05] p-0.5" role="group" aria-label={t({ en: "Language", fr: "Langue" })}>
            {(["en", "fr"] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLocale(l)} aria-pressed={locale === l} className={cn("rounded-[10px] px-2.5 py-1 text-[12.5px] font-bold", locale === l ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {state === "loading" && <Loading />}
        {(state === "nokey" || state === "invalid") && (
          <Notice
            icon={<KeyRound size={22} />}
            title={state === "nokey" ? t({ en: "Open your dashboard from your e-mail", fr: "Ouvrez votre tableau de bord depuis votre courriel" }) : t({ en: "This link no longer works", fr: "Ce lien ne fonctionne plus" })}
            body={t({
              en: "Creator dashboards open from the private link the Parlé 7 team sends by e-mail. If you have a newer e-mail, use that link, or write to hello@parle7.com and we’ll send a new one.",
              fr: "Le tableau de bord s’ouvre avec le lien privé envoyé par courriel par l’équipe Parlé 7. Si vous avez reçu un courriel plus récent, utilisez ce lien, ou écrivez à hello@parle7.com pour en recevoir un nouveau.",
            })}
          />
        )}
        {state === "error" && (
          <Notice
            icon={<RefreshCw size={22} />}
            title={t({ en: "We couldn’t load your numbers", fr: "Impossible de charger vos chiffres" })}
            body={t({ en: "Check your connection and try again.", fr: "Vérifiez votre connexion et réessayez." })}
            action={key ? { label: t({ en: "Try again", fr: "Réessayer" }), onClick: () => { setState("loading"); void load(key); } } : undefined}
          />
        )}
        {state === "ok" && d && <Dashboard d={d} fr={fr} t={t} refreshing={refreshing} onRefresh={() => key && load(key, true)} />}
      </div>
    </main>
  );
}

/** How the total was made, and what it includes. */
function earningsText(e: { total_cents: number; each_cents: number | null }, paid: number, fr: boolean): string {
  if (!paid) {
    if (e.each_cents == null) return fr ? "Vos gains apparaîtront ici dès qu’une personne venue grâce à vous choisira un forfait payant." : "Your earnings appear here as soon as someone who came through you chooses a paid plan.";
    return fr ? `Vous gagnez ${cad(e.each_cents, true)} pour chaque personne qui choisit un forfait payant grâce à vous.` : `You earn ${cad(e.each_cents)} for each person who chooses a paid plan through you.`;
  }
  const how = e.each_cents == null ? "" : fr ? `${cad(e.each_cents, true)} pour chaque apprenant payant. ` : `${cad(e.each_cents)} for each paying learner. `;
  return how + (fr ? "C’est votre total depuis le début, y compris ce que nous vous avons déjà versé. Un paiement remboursé n’est plus compté. Une question ? hello@parle7.com" : "This is your total since you started, including anything we have already paid you. A refunded payment no longer counts. Questions? hello@parle7.com");
}

function Dashboard({ d, fr, t, refreshing, onRefresh }: { d: CreatorPortal; fr: boolean; t: (s: Bi) => string; refreshing: boolean; onRefresh: () => void }) {
  const s = d.stats;
  const first = d.creator.name.split(/\s+/)[0];
  const e = d.earnings ?? null;
  const live = d.codes.find((c) => c.state === "active") ?? d.codes[0] ?? null;
  const pc = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "—");
  const updated = new Date(s.updated_at).toLocaleTimeString(fr ? "fr-CA" : "en-CA", { hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-5 sm:space-y-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.7rem] font-bold leading-tight tracking-[-0.02em] sm:text-[2.1rem]">{fr ? `Bonjour ${first}` : `Hi ${first}`}</h1>
          <p className="mt-1 text-[14.5px] text-slate-ink">
            {t({ en: "Here’s what your link has done for Parlé 7. Thank you for sharing it.", fr: "Voici ce que votre lien a fait pour Parlé 7. Merci de le partager." })}
          </p>
        </div>
        <button type="button" onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[12.5px] font-semibold text-slate-ink hover:bg-white hover:text-navy">
          <RefreshCw size={13} className={cn(refreshing && "animate-spin")} /> {t({ en: "Updated", fr: "Mis à jour" })} {updated}
        </button>
      </motion.div>

      {/* headline: what they earned (paying learners when no commission is agreed) */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="overflow-hidden rounded-[24px] bg-ink-900 p-5 text-white sm:p-7" data-testid="creator-headline">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[13.5px] font-semibold text-white/75">
              <Wallet size={16} /> {e ? t({ en: "Your total earnings with Parlé 7", fr: "Vos gains au total avec Parlé 7" }) : t({ en: "Paying learners through you", fr: "Apprenants payants grâce à vous" })}
            </p>
            <p className="mt-2 text-[2.6rem] font-bold leading-none tabular-nums sm:text-[3.2rem]" data-testid={e ? "creator-earned" : "creator-paid-value"}>
              {e ? cad(e.total_cents, fr) : s.paid}
            </p>
            <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-white/80">
              {e ? earningsText(e, s.paid, fr) : t({
                en: "Learners who chose a paid plan after opening your link or typing your code. Questions about your partnership? hello@parle7.com",
                fr: "Les apprenants qui ont choisi un forfait payant après avoir ouvert votre lien ou saisi votre code. Une question sur votre partenariat ? hello@parle7.com",
              })}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:w-[300px]">
            {e ? <Pill label={t({ en: "Paying learners", fr: "Apprenants payants" })} value={String(s.paid)} /> : <Pill label={t({ en: "Link clicks", fr: "Clics" })} value={String(s.clicks)} />}
            <Pill label={t({ en: "People who joined", fr: "Personnes inscrites" })} value={String(s.joined)} />
          </div>
        </div>
      </motion.section>

      {/* funnel */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label={t({ en: "Your numbers", fr: "Vos chiffres" })}>
        <Kpi icon={<MousePointerClick size={16} />} label={t({ en: "Link clicks", fr: "Clics sur le lien" })} value={s.clicks} sub={fr ? `${s.visitors} personnes` : `${s.visitors} people`} />
        <Kpi icon={<UserPlus size={16} />} label={t({ en: "Sign-ups", fr: "Inscriptions" })} value={s.signups} sub={fr ? `${pc(s.signups, s.visitors)} des personnes` : `${pc(s.signups, s.visitors)} of people`} />
        <Kpi icon={<Wallet size={16} />} label={t({ en: "Paying learners", fr: "Apprenants payants" })} value={s.paid} sub={fr ? `${pc(s.paid, s.joined)} des inscrits` : `${pc(s.paid, s.joined)} of those who joined`} tone="mint" />
        <Kpi icon={<Gift size={16} />} label={t({ en: "Code uses", fr: "Utilisations du code" })} value={s.code_uses} sub={fr ? "à la caisse" : "at checkout"} />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
        <ShareCard slug={d.creator.slug} code={live?.code ?? null} t={t} />
        <section className="rounded-[20px] border border-navy/[0.07] bg-white p-4 sm:p-5">
          <h2 className="text-[15px] font-bold">{t({ en: "Your codes", fr: "Vos codes" })}</h2>
          {d.codes.length === 0 ? (
            <p className="mt-3 text-[14px] text-slate-ink">{t({ en: "No code yet. The Parlé 7 team will add one.", fr: "Pas encore de code. L’équipe Parlé 7 en ajoutera un." })}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {d.codes.map((c) => (
                <li key={c.code + c.created_at} className="rounded-xl bg-light/70 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-white px-2 py-0.5 font-mono text-[15px] font-bold tracking-wide">{c.code}</span>
                    <StateChip state={c.state} t={t} />
                  </div>
                  <p className="mt-1.5 text-[13.5px]">
                    {discountShort(c, fr)} {fr ? "sur" : "on"} {plansText(c.applies_to, fr)}, {durationText(c, fr)}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-slate-ink">
                    {fr ? `${c.uses} utilisation${c.uses > 1 ? "s" : ""}` : `${c.uses} use${c.uses === 1 ? "" : "s"}`}
                    {c.max_redemptions ? (fr ? ` sur ${c.max_redemptions}` : ` of ${c.max_redemptions}`) : ""}
                    {c.expires_at ? ` · ${fr ? "jusqu’au" : "until"} ${new Date(c.expires_at).toLocaleDateString(fr ? "fr-CA" : "en-CA", { dateStyle: "medium" })}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <section className="rounded-[20px] border border-navy/[0.07] bg-white">
          <div className="border-b border-navy/[0.06] px-4 py-3.5 sm:px-5">
            <h2 className="text-[15px] font-bold">{t({ en: "Last 30 days", fr: "30 derniers jours" })}</h2>
            <p className="text-[13px] text-slate-ink">{t({ en: "Clicks, sign-ups and payments with your code, per day.", fr: "Clics, inscriptions et paiements avec votre code, par jour." })}</p>
          </div>
          <div className="p-3 sm:p-4">
            <LineChart
              data={d.daily}
              height={230}
              series={[
                { key: "clicks", label: t({ en: "Clicks", fr: "Clics" }), color: CHART.blue },
                { key: "signups", label: t({ en: "Sign-ups", fr: "Inscriptions" }), color: CHART.teal },
                { key: "paid", label: t({ en: "Payments", fr: "Paiements" }), color: CHART.red },
              ]}
            />
          </div>
        </section>
        <section className="rounded-[20px] border border-navy/[0.07] bg-white p-4 sm:p-5">
          <h2 className="text-[15px] font-bold">{t({ en: "Where your clicks come from", fr: "D’où viennent vos clics" })}</h2>
          <div className="mt-4">
            <BarList
              rows={d.sources.map((x) => ({ label: x.source === "direct" ? t({ en: "Link without a platform", fr: "Lien sans plateforme" }) : (SOURCES.find((y) => y.id === x.source)?.label ?? x.source), value: x.clicks, sub: pc(x.clicks, s.clicks) }))}
              empty={t({ en: "No clicks yet. Share your link to start counting.", fr: "Pas encore de clics. Partagez votre lien pour commencer." })}
            />
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-[20px] border border-navy/[0.07] bg-white">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-navy/[0.06] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-[15px] font-bold">{fr ? `Personnes inscrites grâce à vous (${s.joined})` : `People who joined through you (${s.joined})`}</h2>
            <p className="text-[13px] text-slate-ink">{t({ en: "Names and e-mails stay private. You see what each person chose.", fr: "Les noms et courriels restent privés. Vous voyez ce que chaque personne a choisi." })}</p>
          </div>
        </div>
        {d.joins.length === 0 ? (
          <p className="px-4 py-8 text-center text-[14px] text-slate-ink sm:px-5">{t({ en: "Nobody yet. Once someone signs up through your link, they appear here.", fr: "Personne pour l’instant. Dès qu’une personne s’inscrit grâce à votre lien, elle apparaît ici." })}</p>
        ) : (
          <ul className="divide-y divide-navy/[0.06]" data-testid="creator-joins">
            {d.joins.map((j, i) => {
              return (
                <li key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-bold", j.paying ? "bg-mint/15 text-emerald-800" : "bg-navy/[0.06] text-slate-ink")} aria-hidden>
                    #{d.joins.length - i}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold">
                      {j.paying ? t({ en: "Paying learner", fr: "Apprenant payant" }) : t({ en: "Free plan", fr: "Forfait gratuit" })}
                    </p>
                    <p className="truncate text-[12.5px] text-slate-ink">
                      {new Date(j.day + "T12:00:00").toLocaleDateString(fr ? "fr-CA" : "en-CA", { dateStyle: "medium" })} ·{" "}
                      {j.via === "code" ? t({ en: "typed your code", fr: "a saisi votre code" }) : t({ en: "opened your link", fr: "a ouvert votre lien" })}
                      {j.source ? ` (${SOURCES.find((y) => y.id === j.source)?.label ?? j.source})` : ""}
                      {!j.new_account ? ` · ${t({ en: "already had an account", fr: "avait déjà un compte" })}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="flex items-start gap-2 pb-6 text-[12.5px] leading-relaxed text-slate-ink">
        <ShieldCheck size={15} className="mt-0.5 shrink-0" />
        {t({
          en: "This page is private to you: keep the link to yourself. Numbers update live. Names, e-mails and payment details of learners always stay private.",
          fr: "Cette page vous est réservée : gardez le lien pour vous. Les chiffres se mettent à jour en direct. Les noms, courriels et détails de paiement des apprenants restent toujours privés.",
        })}
      </p>
    </div>
  );
}

function ShareCard({ slug, code, t }: { slug: string; code: string | null; t: (s: Bi) => string }) {
  const week = useNewYear();
  const [source, setSource] = useState("");
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const link = linkFor(slug, source || null);
  useEffect(() => {
    QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#0A1A50", light: "#ffffff" } }).then(setSvg).catch(() => setSvg(null));
  }, [link]);
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {}
  };
  const download = async () => {
    const url = await QRCode.toDataURL(link, { margin: 2, width: 1024, color: { dark: "#0A1A50", light: "#ffffff" } });
    const a = document.createElement("a");
    a.href = url;
    a.download = `parle7-${slug}${source ? `-${source}` : ""}-qr.png`;
    a.click();
  };
  return (
    <section className="rounded-[20px] border border-navy/[0.07] bg-white p-4 sm:p-5" data-testid="creator-share">
      <h2 className="flex items-center gap-2 text-[15px] font-bold">
        <Link2 size={16} /> {t({ en: "Your link", fr: "Votre lien" })}
      </h2>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 rounded-xl border border-navy/10 bg-light/50 py-1.5 pl-3 pr-1.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[13.5px]">{link.replace(/^https:\/\//, "")}</span>
            <button type="button" onClick={() => copy(link, "link")} className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold", copied === "link" ? "bg-mint/15 text-emerald-800" : "bg-ink-900 text-white")}>
              {copied === "link" ? <Check size={14} /> : <Copy size={14} />} {copied === "link" ? t({ en: "Copied", fr: "Copié" }) : t({ en: "Copy", fr: "Copier" })}
            </button>
          </div>
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
            {[{ id: "", label: t({ en: "Any", fr: "Tous" }) }, ...SOURCES].map((x) => (
              <button key={x.id || "any"} type="button" onClick={() => setSource(x.id)} aria-pressed={source === x.id} className={cn("h-8 shrink-0 rounded-full border px-3 text-[12.5px] font-semibold", source === x.id ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 bg-white")}>
                {x.label}
              </button>
            ))}
          </div>
          {week && (
            <p className="mt-3 rounded-xl bg-light px-3 py-2.5 text-[13.5px] leading-relaxed text-navy" data-testid="codes-closed">
              {t({
                en: `Creators’ codes are closed until the end of ${lastDay(week, "en")}, while Parlé 7 has its own New Year price. That price doesn’t count toward your earnings. Your link still counts: people who join through it stay yours unless they buy at the New Year price. Your code works again by itself after that.`,
                fr: `Les codes des créateurs sont fermés jusqu’à la fin du ${lastDay(week, "fr")}, pendant le prix du Nouvel An de Parlé 7. Ce prix ne compte pas dans vos gains. Votre lien compte toujours : les personnes qui s’inscrivent grâce à lui restent les vôtres, sauf si elles achètent au prix du Nouvel An. Votre code refonctionnera ensuite tout seul.`,
              })}
            </p>
          )}
          <p className="mt-2 text-[12.5px] leading-relaxed text-slate-ink">
            {t({ en: "Use a different link on each platform to see which one works best.", fr: "Utilisez un lien différent sur chaque plateforme pour voir laquelle fonctionne le mieux." })}
            {code && !week && (
              <>
                {" "}
                {t({ en: "People can also type your code", fr: "On peut aussi saisir votre code" })}{" "}
                <button type="button" onClick={() => copy(code, "code")} className="rounded-md bg-light px-1.5 py-0.5 font-mono font-bold text-navy">
                  {copied === "code" ? t({ en: "Copied", fr: "Copié" }) : code}
                </button>{" "}
                {t({ en: "at checkout, for monthly payment. Longer plans already cost less, and you still earn when someone you brought picks one.", fr: "au paiement, pour le paiement mensuel. Les durées plus longues coûtent déjà moins, et vous gagnez aussi quand une personne venue par votre lien en choisit une." })}
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <div className="h-[132px] w-[132px] overflow-hidden rounded-xl border border-navy/10 bg-white [&>svg]:h-full [&>svg]:w-full" role="img" aria-label="QR code" dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
          <button type="button" onClick={download} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-navy-600">
            <Download size={13} /> {t({ en: "QR code", fr: "Code QR" })}
          </button>
        </div>
      </div>
    </section>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: number; sub?: string; tone?: "mint" }) {
  return (
    <div className="min-w-0 rounded-[18px] border border-navy/[0.07] bg-white p-3.5 sm:p-4">
      <p className={cn("flex items-center gap-1.5 text-[12.5px] font-semibold", tone === "mint" ? "text-emerald-800" : "text-slate-ink")}>
        {icon} <span className="truncate">{label}</span>
      </p>
      <p className="mt-1.5 text-[1.6rem] font-bold leading-none tabular-nums sm:text-[1.9rem]">{value.toLocaleString()}</p>
      {sub && <p className="mt-1 truncate text-[12px] text-slate-ink">{sub}</p>}
    </div>
  );
}

function Pill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.08] px-3.5 py-3">
      <p className="text-[12px] text-white/70">{label}</p>
      <p className="mt-0.5 truncate text-[1.2rem] font-bold tabular-nums">{value}</p>
    </div>
  );
}

const STATE_LABEL: Record<CodeState, Bi> = {
  active: { en: "Active", fr: "Actif" },
  scheduled: { en: "Starts later", fr: "Commence bientôt" },
  paused: { en: "Paused", fr: "En pause" },
  expired: { en: "Expired", fr: "Expiré" },
  used_up: { en: "Limit reached", fr: "Limite atteinte" },
  ended: { en: "Ended", fr: "Terminé" },
  pending: { en: "Setting up", fr: "En préparation" },
  error: { en: "Unavailable", fr: "Indisponible" },
};
function StateChip({ state, t }: { state: CodeState; t: (s: Bi) => string }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-semibold", state === "active" ? "bg-mint/15 text-emerald-800" : state === "paused" ? "bg-gold/20 text-[#7a5600]" : "bg-navy/[0.07] text-slate-ink")}>
      {t(STATE_LABEL[state] ?? STATE_LABEL.active)}
    </span>
  );
}

function Loading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-navy/[0.06]" />
      <div className="h-44 animate-pulse rounded-[24px] bg-navy/[0.08]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-[18px] bg-navy/[0.05]" />
        ))}
      </div>
    </div>
  );
}

function Notice({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-[24px] border border-navy/[0.07] bg-white p-7 text-center" data-testid="creator-notice">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-light text-navy">{icon}</span>
      <h1 className="mt-4 text-[1.3rem] font-bold">{title}</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-slate-ink">{body}</p>
      {action && (
        <button type="button" onClick={action.onClick} className="mt-5 inline-flex h-11 items-center rounded-xl bg-ink-900 px-5 text-[14.5px] font-semibold text-white">
          {action.label}
        </button>
      )}
    </div>
  );
}
