"use client";

import { openReview } from "@/components/review/ReviewPrompt";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, ChevronRight, Loader2, LogOut, Mic, Trash2, FlaskConical, Megaphone } from "lucide-react";
import Link from "next/link";
import { Avatar, PlanTag } from "@/components/app/AppShell";
import { NotificationSettings } from "@/components/engage/NotificationSettings";
import { ExamSettings } from "@/components/app/ExamSettings";
import { useActiveGoal } from "@/lib/useGoal";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/cn";
import { ConsultantCard } from "@/components/b2b/ConsultantCard";
import { DeleteAccount } from "@/components/privacy/DeleteAccount";

const L1_OPTIONS = [
  ["en", "English"],
  ["hi", "हिन्दी · Hindi"],
  ["pa", "ਪੰਜਾਬੀ · Punjabi"],
  ["ur", "اردو · Urdu"],
  ["tl", "Tagalog"],
  ["zh", "中文 · Chinese"],
  ["ar", "العربية · Arabic"],
  ["fa", "فارسی · Persian"],
  ["es", "Español · Spanish"],
  ["pt", "Português · Portuguese"],
] as const;
/** Countries most Parlé 7 learners live in; the name is shown in the app's language. */
const COUNTRY_CODES = ["CA", "IN", "PH", "PK", "BD", "NP", "LK", "CN", "VN", "IR", "AE", "SA", "QA", "NG", "GH", "KE", "CM", "MA", "DZ", "TN", "SN", "CI", "EG", "FR", "BE", "CH", "GB", "IE", "US", "MX", "BR", "CO", "PE", "HT", "UA", "TR", "LB", "AU", "NZ"];
function countryList(locale: "en" | "fr"): [string, string][] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale === "fr" ? "fr-CA" : "en-CA"], { type: "region" });
  } catch {}
  const list = COUNTRY_CODES.map((c) => [c, names?.of(c) ?? c] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale));
  return [...list, ["ZZ", locale === "fr" ? "Autre pays" : "Other country"]];
}
const PROVINCES = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];

export default function MePage() {
  const { t, locale, setLocale } = useI18n();
  const { profile, entitlement, setProfile, signOut } = useAuth();
  const [draft, setDraft] = useState<Profile | null>(profile);
  const [saving, setSaving] = useState(false);
  // a field only turns red after the learner has touched it (never on a fresh page)
  const [touched, setTouched] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { goal, setGoal } = useActiveGoal();

  useEffect(() => setDraft(profile), [profile]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  if (!draft || !profile) return null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setDraft({ ...draft, [k]: v });
    setTouched((x) => (x.includes(k) ? x : [...x, k]));
  };

  async function save() {
    if (!draft) return;
    setSaving(true);
    const { id: _id, email: _e, role: _r, created_at: _c, ...patch } = draft;
    const next = await data.updateMe(patch);
    setProfile(next);
    setLocale(next.ui_locale);
    setSaving(false);
    setToast(t({ en: "Saved", fr: "Enregistré" }));
  }

  async function deleteAudio() {
    setDeleting(true);
    await data.deleteMyAudio();
    setDeleting(false);
    setToast(t({ en: "All recordings deleted", fr: "Tous les enregistrements supprimés" }));
  }


  const missing = {
    display_name: !(draft.display_name ?? "").trim(),
    l1: !draft.l1,
    birth_year: !draft.birth_year || draft.birth_year < 1920 || draft.birth_year > new Date().getFullYear(),
  };
  const incomplete = Object.values(missing).some(Boolean);
  const paid = entitlement?.tier && entitlement.tier !== "free";
  const tier = entitlement?.tier === "pro" ? "Pro" : paid ? "Premium" : null;
  const countries = countryList(locale);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="flex items-center gap-4 px-1 pb-1 pt-2">
        <Avatar name={profile.display_name ?? profile.email} className="h-14 w-14 text-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="flex min-w-0 items-baseline text-[1.5rem] font-bold leading-tight text-navy">
            <span className="truncate">{profile.display_name || t({ en: "Profile", fr: "Profil" })}</span>
            <PlanTag tier={tier} />
          </h1>
          <div className="truncate text-[14px] text-slate-ink">{profile.email}</div>
        </div>
        <Link href={paid ? "/app/billing" : "/app/plans"} className="shrink-0 rounded-full border border-navy/15 px-3.5 py-1.5 text-[13.5px] font-semibold text-navy hover:border-navy/35" data-testid="plan-chip">
          {paid ? t({ en: "Billing", fr: "Facturation" }) : t({ en: "Free plan", fr: "Gratuit" })}
        </Link>
      </section>

      <Card title={t({ en: "About you", fr: "À propos de vous" })}>
        {incomplete && (
          <p className="text-[13.5px] text-slate-ink" role="status" data-testid="profile-incomplete">
            {t({ en: "Add your name, first language and birth year.", fr: "Ajoutez votre nom, votre langue maternelle et votre année de naissance." })}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t({ en: "Name", fr: "Nom" })} required missing={missing.display_name && touched.includes("display_name")}>
            <input value={draft.display_name ?? ""} onChange={(e) => set("display_name", e.target.value)} className={inputCls} required aria-required="true" autoComplete="name" />
          </Field>
          <Field label={t({ en: "Country you live in", fr: "Pays de résidence" })}>
            <select
              value={draft.country ?? ""}
              onChange={(e) => setDraft({ ...draft, country: e.target.value || null, province: e.target.value === "CA" ? draft.province : null })}
              className={inputCls}
              data-testid="profile-country"
            >
              <option value="">{t({ en: "Choose…", fr: "Choisir…" })}</option>
              {countries.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {draft.country === "CA" && (
            <Field label={t({ en: "Province", fr: "Province" })}>
              <select value={draft.province ?? ""} onChange={(e) => set("province", e.target.value || null)} className={inputCls}>
                <option value="">{t({ en: "Choose…", fr: "Choisir…" })}</option>
                {PROVINCES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t({ en: "First language", fr: "Langue maternelle" })} required missing={missing.l1 && touched.includes("l1")}>
            <select value={draft.l1 ?? ""} onChange={(e) => set("l1", e.target.value || null)} className={inputCls} required aria-required="true">
              <option value="">{t({ en: "Choose…", fr: "Choisir…" })}</option>
              {L1_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t({ en: "Birth year", fr: "Année de naissance" })} required missing={missing.birth_year && touched.includes("birth_year")}>
            <input
              inputMode="numeric"
              value={draft.birth_year ?? ""}
              onChange={(e) => set("birth_year", e.target.value ? parseInt(e.target.value.replace(/\D/g, "").slice(0, 4)) || null : null)}
              placeholder="1995"
              className={inputCls}
              required
              aria-required="true"
            />
          </Field>
          <Field label={t({ en: "App language", fr: "Langue de l’appli" })}>
            <Segmented value={draft.ui_locale} options={[["en", "English"], ["fr", "Français"]]} onChange={(v) => set("ui_locale", v as "en" | "fr")} />
          </Field>
        </div>
        {draft.birth_year && new Date().getFullYear() - draft.birth_year < 18 && (
          <p className="text-[13.5px] text-maple">{t({ en: "Parlé 7 is for people 18 and over.", fr: "Parlé 7 est réservé aux 18 ans et plus." })}</p>
        )}
      </Card>

      {goal && <ExamSettings goal={goal} onSaved={setGoal} />}

      <NotificationSettings />

      <Card title={t({ en: "Privacy", fr: "Confidentialité" })}>
        <Toggle icon={<Mic size={17} />} label={t({ en: "Voice recording for speaking", fr: "Enregistrement vocal pour l’oral" })} on={draft.consent_voice} onChange={(v) => set("consent_voice", v)} />
        <Toggle icon={<FlaskConical size={17} />} label={t({ en: "Share anonymous samples to improve scoring", fr: "Partager des échantillons anonymes pour la notation" })} on={draft.consent_research} onChange={(v) => set("consent_research", v)} />
        <Toggle icon={<Megaphone size={17} />} label={t({ en: "News by e-mail", fr: "Nouvelles par courriel" })} on={draft.consent_marketing} onChange={(v) => set("consent_marketing", v)} />
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-[14px] text-navy">
            {t({ en: "Keep recordings", fr: "Garder les enregistrements" })}
            <select value={String(draft.audio_retention_days)} onChange={(e) => set("audio_retention_days", parseInt(e.target.value))} className="h-10 rounded-lg border border-navy/15 bg-white px-2 text-[14px] text-navy">
              <option value="30">{t({ en: "30 days", fr: "30 jours" })}</option>
              <option value="90">{t({ en: "90 days", fr: "90 jours" })}</option>
              <option value="365">{t({ en: "1 year", fr: "1 an" })}</option>
            </select>
          </label>
          <button onClick={deleteAudio} disabled={deleting} className="inline-flex items-center gap-2 text-[14px] font-medium text-maple hover:underline">
            {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
            {t({ en: "Delete recordings", fr: "Supprimer les enregistrements" })}
          </button>
        </div>
      </Card>

      <ConsultantCard />

      <nav className="overflow-hidden rounded-[20px] border border-navy/[0.06] bg-white" aria-label={t({ en: "More", fr: "Plus" })} data-testid="profile-legal">
        {[
          { href: "/app/billing", label: t({ en: "Plan and billing", fr: "Forfait et paiement" }) },
          { href: "/app/results", label: t({ en: "Official exam results", fr: "Résultats officiels" }) },
          { href: "/privacy", label: t({ en: "Privacy", fr: "Confidentialité" }) },
          { href: "/terms", label: t({ en: "Terms", fr: "Conditions" }) },
          { href: "/ai-disclosure", label: t({ en: "How we use AI", fr: "Notre usage de l’IA" }) },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="flex min-h-12 items-center justify-between border-b border-navy/[0.06] px-5 py-3 text-[15px] font-medium text-navy hover:bg-light/60">
            {x.label} <ChevronRight size={17} className="text-slate-ink" />
          </Link>
        ))}
        <button type="button" onClick={openReview} data-testid="profile-rate" className="flex min-h-12 w-full items-center justify-between px-5 py-3 text-left text-[15px] font-medium text-navy hover:bg-light/60">
          {t({ en: "Rate Parlé 7", fr: "Noter Parlé 7" })} <ChevronRight size={17} className="text-slate-ink" />
        </button>
      </nav>

      <button onClick={signOut} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-navy/10 bg-white py-3.5 text-[15px] font-semibold text-navy transition hover:border-navy/25">
        <LogOut size={17} /> {t({ en: "Sign out", fr: "Se déconnecter" })}
      </button>

      <DeleteAccount />

      {/* Save bar */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink-900 p-2 pl-5 text-white shadow-2xl lg:bottom-6 lg:left-64"
          >
            <span className="text-[14px]">{incomplete ? t({ en: "Fill in the required fields", fr: "Remplissez les champs requis" }) : t({ en: "Unsaved changes", fr: "Modifications non enregistrées" })}</span>
            <div className="flex gap-1.5">
              <button onClick={() => setDraft(profile)} className="rounded-xl px-3 py-2 text-[13.5px] text-white/75 hover:text-white">
                {t({ en: "Reset", fr: "Annuler" })}
              </button>
              <button onClick={save} disabled={saving || incomplete} className="flex items-center gap-1.5 rounded-xl bg-maple px-4 py-2 text-[13.5px] font-semibold disabled:opacity-40">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t({ en: "Save", fr: "Enregistrer" })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="fixed left-1/2 top-4 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13.5px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const inputCls = "h-12 w-full rounded-xl border border-navy/15 bg-white px-3.5 text-[15px] text-navy outline-none transition focus:border-navy-600 focus:ring-4 focus:ring-navy-600/10";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6">
      <h2 className="text-[17px] font-semibold text-navy">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children, required, missing }: { label: string; children: React.ReactNode; required?: boolean; missing?: boolean }) {
  const { t } = useI18n();
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1 text-[13.5px] font-medium text-navy">
        {label}
        {required && (
          <span className="text-maple" aria-hidden>
            *
          </span>
        )}
      </span>
      {children}
      {missing && <span className="mt-1 block text-[12.5px] text-maple">{t({ en: "Required", fr: "Requis" })}</span>}
    </label>
  );
}

function Segmented({ value, options, onChange }: { value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  const id = options.map((o) => o[0]).join("-");
  return (
    <div className="flex flex-wrap rounded-xl bg-light p-1">
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={cn("relative min-w-[4.5rem] flex-1 rounded-lg px-2 py-2 text-[13px] font-medium transition-colors", value === v ? "text-white" : "text-navy/80 hover:text-navy")}>
          {value === v && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-navy" transition={{ type: "spring", stiffness: 450, damping: 34 }} />}
          <span className="relative">{l}</span>
        </button>
      ))}
    </div>
  );
}

function Toggle({ icon, label, hint, on, onChange }: { icon: React.ReactNode; label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 text-left">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors", on ? "bg-teal/10 text-teal" : "bg-light text-slate-ink")}>{icon}</span>
      <span className="flex-1">
        <span className="block text-[14px] font-medium text-navy">{label}</span>
        {hint && <span className="block text-[12px] text-slate-ink">{hint}</span>}
      </span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300", on ? "bg-teal" : "bg-navy/15")}>
        <motion.span className="absolute top-1 h-5 w-5 rounded-full bg-white shadow" animate={{ left: on ? 24 : 4 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
      </span>
    </button>
  );
}
