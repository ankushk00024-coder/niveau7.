"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Briefcase, Building2, Loader2, Receipt, Settings, ShieldAlert, Users } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import { onBrand } from "@/lib/b2b/cohort";
import type { Org } from "@/lib/types";
import { cn } from "@/lib/cn";

const OrgCtx = createContext<{ org: Org; setOrg: (o: Org) => void } | null>(null);
export function useOrg() {
  const c = useContext(OrgCtx);
  if (!c) throw new Error("useOrg outside B2BShell");
  return c;
}

/** Consultant console: role b2b_admin (or admin). White-labelled with the org's colour and logo. */
export function B2BShell({ children }: { children: ReactNode }) {
  const { status, profile } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const path = usePathname();
  const [org, setOrg] = useState<Org | null | undefined>(undefined);

  useEffect(() => {
    if (status === "signed_out") router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, router, path]);
  const allowed = profile?.role === "b2b_admin" || profile?.role === "admin";
  useEffect(() => {
    if (status === "signed_in" && allowed) data.getOrg().then(setOrg);
  }, [status, allowed]);

  if (status !== "signed_in" || !profile)
    return (
      <div className="grid min-h-dvh place-items-center bg-paper">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );
  if (!allowed)
    return (
      <main className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <ShieldAlert className="mx-auto text-maple" size={34} />
          <h1 className="mt-4 text-xl font-semibold text-navy">{t({ en: "For consultants and schools", fr: "Pour les consultants et les écoles" })}</h1>
          <p className="mt-2 max-w-sm text-[14px] text-slate-ink">{t({ en: "The B2B console needs a consultant account.", fr: "La console B2B demande un compte consultant." })}</p>
          <Link href="/app/me" className="mt-6 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white">
            {t({ en: "Switch role (preview)", fr: "Changer de rôle (aperçu)" })}
          </Link>
        </div>
      </main>
    );
  if (org === undefined) return <div className="min-h-dvh bg-paper" />;
  if (org === null) return <CreateOrg onDone={setOrg} />;

  const fg = onBrand(org.brand_color);
  const NAV = [
    { href: "/b2b", label: t({ en: "Clients", fr: "Clients" }), icon: Users },
    { href: "/b2b/settings", label: t({ en: "Seats & brand", fr: "Places et marque" }), icon: Settings },
    { href: "/b2b/billing", label: t({ en: "Billing", fr: "Facturation" }), icon: Receipt },
  ];
  return (
    <OrgCtx.Provider value={{ org, setOrg }}>
      <div className="min-h-dvh bg-paper">
        <header className="sticky top-0 z-30 print:hidden" style={{ background: org.brand_color, color: fg }} data-testid="b2b-header">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
            <Link href="/b2b" className="flex min-w-0 items-center gap-2.5">
              {org.logo_data_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logo_data_url} alt="" className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain p-1" />
              ) : (
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: fg === "#ffffff" ? "rgba(255,255,255,0.15)" : "rgba(20,33,61,0.08)" }}>
                  <Building2 size={18} />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{org.name}</span>
                <span className="block text-[11px] opacity-70">{t({ en: "Client console · powered by Niveau 7", fr: "Console clients · propulsé par Niveau 7" })}</span>
              </span>
            </Link>
            <nav className="ml-auto hidden items-center gap-1 md:flex">
              {NAV.map((n) => {
                const on = n.href === "/b2b" ? path === "/b2b" || path.startsWith("/b2b/clients") : path.startsWith(n.href);
                return (
                  <Link key={n.href} href={n.href} className={cn("relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition", on ? "" : "opacity-70 hover:opacity-100")}>
                    {on && <motion.span layoutId="b2b-pill" className="absolute inset-0 rounded-xl" style={{ background: fg === "#ffffff" ? "rgba(255,255,255,0.16)" : "rgba(20,33,61,0.08)" }} />}
                    <n.icon size={15} className="relative" />
                    <span className="relative">{n.label}</span>
                  </Link>
                );
              })}
              <Link href="/app" className="ml-2 inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[12.5px] opacity-70 hover:opacity-100">
                <ArrowLeft size={13} /> {t({ en: "App", fr: "Appli" })}
              </Link>
            </nav>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium" style={{ background: (n.href === "/b2b" ? path === "/b2b" || path.startsWith("/b2b/clients") : path.startsWith(n.href)) ? (fg === "#ffffff" ? "rgba(255,255,255,0.16)" : "rgba(20,33,61,0.08)") : "transparent" }}>
                <n.icon size={14} /> {n.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8 print:p-0">{children}</main>
      </div>
    </OrgCtx.Provider>
  );
}

function CreateOrg({ onDone }: { onDone: (o: Org) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Org["kind"]>("consultancy");
  const [seats, setSeats] = useState(10);
  const [busy, setBusy] = useState(false);
  return (
    <main className="grain relative isolate grid min-h-dvh place-items-center overflow-hidden bg-ink-900 px-4 py-10 text-white">
      <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-teal/30 blur-3xl" aria-hidden />
      <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-maple/25 blur-3xl" aria-hidden />
      <motion.form
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setBusy(true);
          onDone(await data.createOrg({ name, kind, seats }));
        }}
        className="relative w-full max-w-md space-y-4 rounded-[28px] bg-white/[0.06] p-7 ring-1 ring-white/10 backdrop-blur"
      >
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-teal to-aqua">
          <Briefcase size={22} />
        </span>
        <h1 className="text-[1.8rem] font-semibold leading-tight tracking-tight">{t({ en: "Set up your client console", fr: "Créez votre console clients" })}</h1>
        <p className="text-[14px] text-white/60">{t({ en: "See every client’s Level meter and readiness in one place — only what each client chooses to share.", fr: "Voyez le Septomètre et la préparation de chaque client — uniquement ce que chacun choisit de partager." })}</p>
        <label className="block text-[13px] text-white/70">
          {t({ en: "Organisation name", fr: "Nom de l’organisation" })}
          <input value={name} onChange={(e) => setName(e.target.value)} required aria-label="organisation name" className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-[15px] text-white outline-none placeholder:text-white/35 focus:border-aqua" placeholder="Maple Immigration Conseil" />
        </label>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/10 p-1">
          {(
            [
              ["consultancy", t({ en: "Consultant", fr: "Consultant" })],
              ["school", t({ en: "School", fr: "École" })],
              ["employer", t({ en: "Employer", fr: "Employeur" })],
            ] as [Org["kind"], string][]
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={cn("rounded-lg py-2 text-[13px] font-medium transition", kind === k ? "bg-white text-ink-900" : "text-white/70")}>
              {l}
            </button>
          ))}
        </div>
        <label className="block text-[13px] text-white/70">
          {t({ en: "Seats", fr: "Places" })}
          <input type="number" min={1} max={500} value={seats} onChange={(e) => setSeats(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} aria-label="seats" className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3 text-[15px] text-white outline-none focus:border-aqua" />
        </label>
        <button disabled={busy || !name.trim()} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold text-ink-900 disabled:opacity-40" data-testid="create-org">
          {busy && <Loader2 size={16} className="animate-spin" />} {t({ en: "Create console", fr: "Créer la console" })}
        </button>
      </motion.form>
    </main>
  );
}
