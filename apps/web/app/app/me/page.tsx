"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Award, Briefcase, Check, ChevronRight, Crown, GraduationCap, Loader2, LogOut, Mic, Trash2, FlaskConical, Megaphone, Shield } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/app/AppShell";
import { ExperimentOverride, NotificationSettings } from "@/components/engage/NotificationSettings";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import type { Profile, UserRole } from "@/lib/types";
import { cn } from "@/lib/cn";
import { ConsultantCard } from "@/components/b2b/ConsultantCard";
import { YourData } from "@/components/privacy/YourData";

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
const PROVINCES = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];

export default function MePage() {
  const { t, setLocale } = useI18n();
  const { profile, entitlement, setProfile, signOut } = useAuth();
  const [draft, setDraft] = useState<Profile | null>(profile);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => setDraft(profile), [profile]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  if (!draft || !profile) return null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft({ ...draft, [k]: v });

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

  async function switchRole(role: UserRole) {
    await data.setDemoRole?.(role);
    const me = await data.getMe();
    setProfile(me.profile);
    setToast(`Role → ${role}`);
  }

  return (
    <div className="space-y-5">
      {/* Profile header */}
      <section className="grain relative isolate flex flex-col gap-5 overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-maple/30 blur-3xl" aria-hidden />
        <Avatar name={profile.display_name ?? profile.email} className="relative h-16 w-16 text-xl" />
        <div className="relative flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{profile.display_name}</h1>
          <div className="text-[14px] text-white/55">{profile.email}</div>
        </div>
        <Link href="/app/billing" className="relative flex items-center gap-2 self-start rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] transition hover:bg-white/20 sm:self-center">
          <Crown size={15} className="text-gold" />
          <span className="capitalize">{(entitlement?.tier ?? "free").replace("_", " ")}</span>
          <span className="text-white/40">·</span>
          <span className="text-white/70">{t({ en: "Plan & billing", fr: "Forfait et paiement" })}</span>
        </Link>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/app/results", icon: Award, grad: "from-gold to-maple", title: t({ en: "Your results", fr: "Vos résultats" }), body: t({ en: "Add your TEF/TCF certificate — see how close we were.", fr: "Ajoutez votre attestation TEF/TCF — voyez si nous étions proches." }) },
          { href: "/app/reviews", icon: GraduationCap, grad: "from-teal to-aqua", title: t({ en: "Examiner reviews", fr: "Corrections d’examinateur" }), body: t({ en: "A certified examiner marks a mock beside the AI.", fr: "Un examinateur certifié corrige un examen blanc à côté de l’IA." }) },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="group flex items-center gap-4 rounded-[22px] border border-navy/[0.06] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(20,33,61,0.35)]">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${x.grad} text-white`}>
              <x.icon size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-navy">{x.title}</span>
              <span className="block text-[13px] text-slate-ink">{x.body}</span>
            </span>
            <ChevronRight size={18} className="text-slate-ink transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <Card title={t({ en: "Profile", fr: "Profil" })}>
          <Field label={t({ en: "Display name", fr: "Nom affiché" })}>
            <input value={draft.display_name ?? ""} onChange={(e) => set("display_name", e.target.value)} className={inputCls} />
          </Field>
          <Field label={t({ en: "Interface language", fr: "Langue de l’interface" })}>
            <Segmented value={draft.ui_locale} options={[["en", "English"], ["fr", "Français"]]} onChange={(v) => set("ui_locale", v as "en" | "fr")} />
          </Field>
          <Field label={t({ en: "First language (for explanations)", fr: "Langue maternelle (pour les explications)" })}>
            <select value={draft.l1 ?? ""} onChange={(e) => set("l1", e.target.value || null)} className={inputCls}>
              <option value="">{t({ en: "Choose…", fr: "Choisir…" })}</option>
              {L1_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t({ en: "Province", fr: "Province" })}>
              <select value={draft.province ?? ""} onChange={(e) => set("province", e.target.value || null)} className={inputCls}>
                <option value="">{t({ en: "Outside Canada", fr: "Hors Canada" })}</option>
                {PROVINCES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label={t({ en: "Birth year", fr: "Année de naissance" })}>
              <input
                inputMode="numeric"
                value={draft.birth_year ?? ""}
                onChange={(e) => set("birth_year", e.target.value ? parseInt(e.target.value.replace(/\D/g, "").slice(0, 4)) || null : null)}
                placeholder="1995"
                className={inputCls}
              />
            </Field>
          </div>
          {draft.birth_year && new Date().getFullYear() - draft.birth_year < 18 && (
            <p className="rounded-xl bg-maple/[0.07] px-3 py-2 text-[12.5px] text-maple">{t({ en: "Niveau 7 is for people 18 and over.", fr: "Niveau 7 est réservé aux 18 ans et plus." })}</p>
          )}
          <Field label={t({ en: "Time zone", fr: "Fuseau horaire" })}>
            <select value={draft.timezone} onChange={(e) => set("timezone", e.target.value)} className={inputCls}>
              {["America/St_Johns", "America/Halifax", "America/Moncton", "America/Toronto", "America/Winnipeg", "America/Regina", "America/Edmonton", "America/Vancouver", "Asia/Kolkata", "Asia/Manila", "Africa/Lagos"].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </Field>
        </Card>

        <div className="space-y-5">
          <Card title={t({ en: "Privacy & consent", fr: "Confidentialité et consentement" })}>
            <Toggle
              icon={<Mic size={16} />}
              label={t({ en: "Voice recording", fr: "Enregistrement vocal" })}
              hint={t({ en: "Required before your first speaking session.", fr: "Requis avant votre première séance orale." })}
              on={draft.consent_voice}
              onChange={(v) => set("consent_voice", v)}
            />
            <Toggle
              icon={<FlaskConical size={16} />}
              label={t({ en: "Help improve scoring", fr: "Aider à améliorer la notation" })}
              hint={t({ en: "Anonymised samples may be marked by certified examiners.", fr: "Des échantillons anonymisés peuvent être notés par des examinateurs certifiés." })}
              on={draft.consent_research}
              onChange={(v) => set("consent_research", v)}
            />
            <Toggle
              icon={<Megaphone size={16} />}
              label={t({ en: "Product news by email", fr: "Nouvelles par courriel" })}
              on={draft.consent_marketing}
              onChange={(v) => set("consent_marketing", v)}
            />
            <Field label={t({ en: "Keep my recordings for", fr: "Conserver mes enregistrements" })}>
              <Segmented
                value={String(draft.audio_retention_days)}
                options={[
                  ["30", t({ en: "30 days", fr: "30 j" })],
                  ["90", t({ en: "90 days", fr: "90 j" })],
                  ["365", t({ en: "1 year", fr: "1 an" })],
                ]}
                onChange={(v) => set("audio_retention_days", parseInt(v))}
              />
            </Field>
            <button onClick={deleteAudio} disabled={deleting} className="flex w-full items-center justify-center gap-2 rounded-xl border border-maple/20 py-2.5 text-[13.5px] font-medium text-maple transition hover:bg-maple/[0.05]">
              {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              {t({ en: "Delete all my recordings", fr: "Supprimer tous mes enregistrements" })}
            </button>
          </Card>

          <NotificationSettings />

          <ConsultantCard />

          <YourData />

          <Card title={t({ en: "Preview tools", fr: "Outils d’aperçu" })}>
            <p className="text-[12.5px] text-slate-ink">
              {t({ en: "Until Supabase is connected, switch your role to preview staff-only screens.", fr: "En attendant Supabase, changez de rôle pour voir les écrans réservés au personnel." })}
            </p>
            <Segmented
              value={profile.role}
              options={[
                ["learner", "learner"],
                ["examiner", "examiner"],
                ["content_editor", "editor"],
                ["admin", "admin"],
                ["b2b_admin", "consultant"],
              ]}
              onChange={(v) => switchRole(v as UserRole)}
            />
            <Link href="/admin" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-navy underline-offset-4 hover:underline">
              <Shield size={14} /> {t({ en: "Open admin", fr: "Ouvrir l’admin" })}
            </Link>
            <Link href="/b2b" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-navy underline-offset-4 hover:underline">
              <Briefcase size={14} /> {t({ en: "Open B2B console", fr: "Ouvrir la console B2B" })}
            </Link>
            <ExperimentOverride />
          </Card>

          <button onClick={signOut} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-navy/10 bg-white py-3.5 text-[14px] font-medium text-navy transition hover:border-navy/25">
            <LogOut size={16} /> {t({ en: "Sign out", fr: "Se déconnecter" })}
          </button>
        </div>
      </div>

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
            <span className="text-[14px]">{t({ en: "Unsaved changes", fr: "Modifications non enregistrées" })}</span>
            <div className="flex gap-1.5">
              <button onClick={() => setDraft(profile)} className="rounded-xl px-3 py-2 text-[13px] text-white/70 hover:text-white">
                {t({ en: "Reset", fr: "Annuler" })}
              </button>
              <button onClick={save} disabled={saving} className="flex items-center gap-1.5 rounded-xl bg-maple px-4 py-2 text-[13px] font-semibold hover:bg-maple-400">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t({ en: "Save", fr: "Enregistrer" })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="fixed left-1/2 top-4 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const inputCls = "h-11 w-full rounded-xl border border-navy/10 bg-light/60 px-3.5 text-[14.5px] text-navy outline-none transition focus:border-teal/50 focus:bg-white focus:ring-4 focus:ring-teal/10";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6">
      <h2 className="text-[15px] font-semibold text-navy">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-medium text-slate-ink">{label}</span>
      {children}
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
