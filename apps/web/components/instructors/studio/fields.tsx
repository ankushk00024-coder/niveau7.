"use client";

/** Building blocks of the profile editor. The team's editor in the admin uses the same ones, so both sides have the same limits. */
import { useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { comingSoon, MAX_MONTHS, MAX_SESSIONS, monthsIn, monthsText, SERVICE_KINDS, sessionsIn, type DayHours, type Service, type ServiceKind } from "@/lib/instructors/intro";
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, money, split } from "@/lib/instructors/money";
import { photoUrl } from "@/lib/instructors/shared";
import { LIMITS, type ExtraSection, type GalleryImage, type SharedReview } from "@/lib/instructors/teacher";

export const box = "w-full min-w-0 rounded-2xl border border-navy/12 bg-light px-4 text-[16px] text-navy outline-none transition placeholder:text-slate-ink/80 focus:border-navy-600 focus:bg-white disabled:opacity-60";
export const line = cn(box, "h-12");
export const area = cn(box, "resize-y py-3 leading-relaxed");

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block text-[14.5px] font-bold text-navy", className)}>
      {label}
      {hint && <span className="block text-[13.5px] font-normal leading-snug text-slate-ink">{hint}</span>}
      <span className="mt-1.5 block font-normal">{children}</span>
    </label>
  );
}

export function AddRow({ onClick, children, tid }: { onClick: () => void; children: React.ReactNode; tid?: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-11 items-center gap-2 rounded-full bg-light px-5 text-[14.5px] font-bold text-navy transition hover:bg-navy/[0.08]" data-testid={tid}>
      <Plus size={17} aria-hidden /> {children}
    </button>
  );
}
function Remove({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button type="button" onClick={onClick} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-ink transition hover:bg-navy/[0.07] hover:text-maple" aria-label={what}>
      <Trash2 size={17} />
    </button>
  );
}

export function Chips({ label, options, value, onChange, custom = true }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; custom?: boolean }) {
  const { t } = useI18n();
  const [more, setMore] = useState("");
  const add = () => {
    const x = more.trim().slice(0, 40);
    if (x && !value.includes(x)) onChange([...value, x]);
    setMore("");
  };
  return (
    <fieldset>
      <legend className="text-[14.5px] font-bold text-navy">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {[...options, ...value.filter((v) => !options.includes(v))].map((o) => {
          const on = value.includes(o);
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14.5px] font-semibold transition", on ? "bg-ink-900 text-white" : "bg-light text-navy hover:bg-navy/[0.08]")}>
              {on && <Check size={15} aria-hidden />} {o}
            </button>
          );
        })}
        {custom && (
          <input
            value={more}
            onChange={(e) => setMore(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              add();
            }}
            placeholder={t({ en: "Add your own", fr: "Ajouter" })}
            aria-label={t({ en: `${label}: add your own`, fr: `${label} : ajouter` })}
            className="h-10 w-36 rounded-full border border-dashed border-navy/25 bg-white px-4 text-[16px] outline-none focus:border-navy-600 sm:text-[14.5px]"
          />
        )}
      </div>
    </fieldset>
  );
}

/** Short rows with one to three boxes (qualifications, results, highlights). */
export function Rows({ label, hint, rows, holders, max, onChange }: { label: string; hint?: string; rows: string[][]; holders: string[]; max: number; onChange: (r: string[][]) => void }) {
  const { t } = useI18n();
  return (
    <div>
      <p className="text-[14.5px] font-bold text-navy">{label}</p>
      {hint && <p className="text-[13.5px] leading-snug text-slate-ink">{hint}</p>}
      <div className="mt-2 space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="flex items-start gap-1">
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
              {holders.map((h, j) => (
                <input key={j} value={r[j] ?? ""} placeholder={h} aria-label={`${label}, ${h}`} onChange={(e) => onChange(rows.map((x, k) => (k === i ? holders.map((_, m) => (m === j ? e.target.value : x[m] ?? "")) : x)))} className={cn(line, j === 0 ? "sm:flex-[2]" : "sm:flex-1")} />
              ))}
            </div>
            <Remove onClick={() => onChange(rows.filter((_, k) => k !== i))} what={t({ en: "Remove", fr: "Supprimer" })} />
          </div>
        ))}
        {rows.length < max && <AddRow onClick={() => onChange([...rows, holders.map(() => "")])}>{rows.length ? t({ en: "Add another", fr: "Ajouter" }) : t({ en: "Add", fr: "Ajouter" })}</AddRow>}
      </div>
    </div>
  );
}

const dollars = (s: string) => Math.round(Number(s.replace(",", ".")) * 100) || 0;
/** A price box that lets people type "49,50" without fighting them. */
function Price({ cents, onChange, label }: { cents: number; onChange: (c: number) => void; label: string }) {
  const [txt, setTxt] = useState(cents ? String(cents / 100) : "");
  if (dollars(txt) !== cents) setTxt(cents ? String(cents / 100) : "");
  return (
    <span className="relative block">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[16px] text-slate-ink" aria-hidden>$</span>
      <input inputMode="decimal" value={txt} aria-label={label} onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, "").slice(0, 8); setTxt(v); onChange(dollars(v)); }} className={cn(line, "bg-white pl-8 font-bold")} data-testid="svc-price" />
    </span>
  );
}

export function ServicesField({ value, onChange, pct, staff }: { value: Service[]; onChange: (v: Service[]) => void; pct: number; staff?: boolean }) {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const put = (i: number, x: Partial<Service>) => onChange(value.map((s, k) => (k === i ? { ...s, ...x } : s)));
  const num = (s: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(s) || 0)));
  return (
    <div className="space-y-4" data-testid="services-editor">
      {value.map((s, i) => {
        const soon = comingSoon(s);
        const kind = s.kind ?? "one_on_one";
        const months = monthsIn(s);
        const classy = kind === "group" || kind === "live" || months > 0;
        const priced = s.price_cents >= MIN_PRICE_CENTS && s.price_cents <= MAX_PRICE_CENTS;
        return (
          <div key={i} className={cn("rounded-[24px] bg-light p-4 sm:p-5", s.hidden && "ring-2 ring-maple/40")} data-testid="service-row">
            <div className="flex items-start gap-1">
              <div className="flex min-w-0 flex-1 flex-wrap gap-1.5" role="radiogroup" aria-label={t({ en: "Type", fr: "Type" })}>
                {(Object.keys(SERVICE_KINDS) as ServiceKind[]).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => put(i, { kind: k })} className={cn("h-10 rounded-full px-3.5 text-[14px] font-semibold transition", kind === k ? "bg-ink-900 text-white" : "bg-white text-navy hover:bg-navy/[0.06]")}>
                    {SERVICE_KINDS[k][fr ? "fr" : "en"]}
                  </button>
                ))}
              </div>
              <Remove onClick={() => onChange(value.filter((_, k) => k !== i))} what={t({ en: "Remove this service", fr: "Supprimer ce service" })} />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-6">
              {kind === "other" && (
                <Field label={t({ en: "What kind of service?", fr: "Quel type de service ?" })} className="sm:col-span-6">
                  <input value={s.kind_name ?? ""} onChange={(e) => put(i, { kind_name: e.target.value.slice(0, 40) })} placeholder={t({ en: "e.g. Writing correction", fr: "ex. Correction écrite" })} className={cn(line, "bg-white")} />
                </Field>
              )}
              <Field label={t({ en: "Name", fr: "Nom" })} className="sm:col-span-6">
                <input value={s.title} onChange={(e) => put(i, { title: e.target.value.slice(0, 80) })} placeholder={t({ en: "e.g. TEF speaking session", fr: "ex. Séance TEF expression orale" })} className={cn(line, "bg-white")} data-testid="svc-title" />
              </Field>
              <Field label={t({ en: "What’s included", fr: "Ce qui est inclus" })} className="sm:col-span-6">
                <input value={s.detail ?? ""} onChange={(e) => put(i, { detail: e.target.value.slice(0, 200) })} placeholder={t({ en: "One line, e.g. a full exam and written feedback", fr: "Une ligne, ex. un examen complet et des commentaires écrits" })} className={cn(line, "bg-white")} />
              </Field>
              {soon ? (
                <p className="rounded-2xl bg-white p-4 text-[14.5px] leading-relaxed text-navy sm:col-span-6">{t({ en: "Recorded courses open soon. Yours shows as “Coming soon” until then, without a price.", fr: "Les cours enregistrés arrivent bientôt. Le vôtre s’affiche « Bientôt » d’ici là, sans prix." })}</p>
              ) : (
                <>
                  <Field label={t({ en: "What does the price cover?", fr: "Que couvre le prix ?" })} className="sm:col-span-6">
                    <div className="grid gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label={t({ en: "What does the price cover?", fr: "Que couvre le prix ?" })}>
                      {([false, true] as const).map((m) => (
                        <button key={String(m)} type="button" role="radio" aria-checked={months > 0 === m} onClick={() => months > 0 !== m && put(i, m ? { months: 3, sessions: undefined } : { months: undefined, sessions: 1 })} className={cn("rounded-2xl px-4 py-3 text-left transition", months > 0 === m ? "bg-ink-900 text-white" : "bg-white text-navy hover:bg-navy/[0.06]")} data-testid={m ? "svc-by-month" : "svc-by-session"}>
                          <span className="block text-[15px] font-bold">{m ? t({ en: "A full course", fr: "Un cours complet" }) : t({ en: "Sessions", fr: "Des séances" })}</span>
                          <span className={cn("mt-0.5 block text-[13.5px] font-normal", months > 0 === m ? "text-white/80" : "text-slate-ink")}>{m ? t({ en: "A number of months, no session count", fr: "Un nombre de mois, sans compter les séances" }) : t({ en: "One session, or a set number of them", fr: "Une séance, ou un nombre précis" })}</span>
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label={t({ en: "Price (CAD)", fr: "Prix (CAD)" })} className={months ? "sm:col-span-3" : "sm:col-span-2"}>
                    <Price cents={s.price_cents} onChange={(price_cents) => put(i, { price_cents })} label={t({ en: "Price in Canadian dollars", fr: "Prix en dollars canadiens" })} />
                  </Field>
                  {months ? (
                    <Field label={t({ en: "Length of the course", fr: "Durée du cours" })} className="sm:col-span-3">
                      <select value={months} onChange={(e) => put(i, { months: Number(e.target.value) })} className={cn(line, "bg-white")} data-testid="svc-months">
                        {Array.from({ length: MAX_MONTHS }, (_, k) => <option key={k} value={k + 1}>{monthsText(k + 1, fr)}</option>)}
                      </select>
                    </Field>
                  ) : (<>
                  <Field label={t({ en: "Sessions included", fr: "Séances incluses" })} className="sm:col-span-2">
                    <input inputMode="numeric" value={sessionsIn(s)} onChange={(e) => put(i, { sessions: num(e.target.value, MAX_SESSIONS) || 1 })} onFocus={(e) => e.target.select()} className={cn(line, "bg-white")} data-testid="svc-sessions" />
                  </Field>
                  <Field label={t({ en: "Minutes each", fr: "Minutes chacune" })} className="sm:col-span-2">
                    <input inputMode="numeric" value={s.minutes || ""} onChange={(e) => put(i, { minutes: num(e.target.value, 600) })} className={cn(line, "bg-white")} />
                  </Field>
                  </>)}
                  {classy && (
                    <Field label={t({ en: "When it runs", fr: "Quand" })} className="sm:col-span-6">
                      <input value={s.when ?? ""} onChange={(e) => put(i, { when: e.target.value.slice(0, 100) })} placeholder={t({ en: "e.g. Saturdays at 10 am, from January 10", fr: "ex. Samedis à 10 h, dès le 10 janvier" })} className={cn(line, "bg-white")} />
                    </Field>
                  )}
                  <p className={cn("text-[14px] sm:col-span-6", priced || !s.price_cents ? "text-slate-ink" : "font-semibold text-maple")} data-testid="svc-split">
                    {priced
                      ? t({ en: `The learner pays ${money(s.price_cents, locale)}. You receive ${money(split(s.price_cents, pct).instructor, locale)}, Parlé 7 keeps ${money(split(s.price_cents, pct).commission, locale)} and covers the card fee.`, fr: `L’apprenant paie ${money(s.price_cents, locale)}. Vous recevez ${money(split(s.price_cents, pct).instructor, locale)}, Parlé 7 garde ${money(split(s.price_cents, pct).commission, locale)} et couvre les frais de carte.` })
                      : t({ en: `From ${money(MIN_PRICE_CENTS, locale)} to ${money(MAX_PRICE_CENTS, locale)}, and never more than you charge elsewhere.`, fr: `De ${money(MIN_PRICE_CENTS, locale)} à ${money(MAX_PRICE_CENTS, locale)}, et jamais plus que vos prix ailleurs.` })}
                  </p>
                  {months > 0 && (
                    <p className="text-[14px] leading-relaxed text-slate-ink sm:col-span-6" data-testid="svc-month-rule">
                      {t({ en: `Plan as many sessions as the course needs. The learner pays in full at the start and Parlé 7 holds the money. ${months > 1 ? "Your share comes in equal parts, one after each month of the course. If the learner stops, the months that haven’t started are refunded." : "You are paid after the month."}`, fr: `Planifiez autant de séances que le cours en demande. L’apprenant paie tout au début et Parlé 7 garde l’argent. ${months > 1 ? "Votre part est versée en montants égaux, après chaque mois de cours. Si l’apprenant arrête, les mois non commencés sont remboursés." : "Vous êtes payé après le mois."}` })}
                    </p>
                  )}
                </>
              )}
              {staff ? (
                <label className="flex items-center gap-3 text-[14px] font-semibold text-navy sm:col-span-6">
                  <input type="checkbox" checked={!!s.hidden} onChange={(e) => put(i, { hidden: e.target.checked })} className="h-5 w-5 accent-[#d3121c]" data-testid="svc-hide" /> Hide this service from learners (for example, its price is higher than elsewhere). The instructor can’t undo it.
                </label>
              ) : (
                s.hidden && <p className="text-[14px] font-semibold text-maple sm:col-span-6">{t({ en: "The Parlé 7 team has hidden this service. Write to us in the Parlé 7 team tab.", fr: "L’équipe Parlé 7 a masqué ce service. Écrivez-nous dans l’onglet Équipe Parlé 7." })}</p>
              )}
            </div>
          </div>
        );
      })}
      {value.length < LIMITS.services && (
        <AddRow tid="add-service" onClick={() => onChange([...value, { title: "", detail: "", minutes: 60, sessions: 1, price_cents: 0, kind: "one_on_one" }])}>
          {value.length ? t({ en: "Add another service", fr: "Ajouter un service" }) : t({ en: "Add a service", fr: "Ajouter un service" })}
        </AddRow>
      )}
    </div>
  );
}

const DAYS = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], fr: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"] };
export function HoursField({ value, onChange }: { value: DayHours[]; onChange: (v: DayHours[]) => void }) {
  const { t, locale } = useI18n();
  const names = DAYS[locale === "fr" ? "fr" : "en"];
  return (
    <ul className="divide-y divide-navy/[0.07]">
      {[1, 2, 3, 4, 5, 6, 0].map((day) => {
        const rows = value.map((h, i) => ({ h, i })).filter((x) => x.h.day === day);
        return (
          <li key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
            <label className="flex h-11 w-36 items-center gap-3 text-[16px] font-semibold text-navy">
              <input type="checkbox" checked={rows.length > 0} onChange={(e) => onChange(e.target.checked ? [...value, { day, from: "18:00", to: "21:00" }] : value.filter((h) => h.day !== day))} className="h-5 w-5 accent-[#002654]" /> {names[day]}
            </label>
            {rows.map(({ h, i }) => (
              <span key={i} className="flex items-center gap-2 text-[15px] text-slate-ink">
                {(["from", "to"] as const).map((k) => (
                  <span key={k} className="contents">
                    {k === "to" && t({ en: "to", fr: "à" })}
                    <input type="time" value={h[k]} aria-label={`${names[day]}, ${k === "from" ? t({ en: "from", fr: "de" }) : t({ en: "to", fr: "à" })}`} onChange={(e) => onChange(value.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)))} className={cn(line, "w-[124px] px-3", h.to <= h.from && "border-maple")} />
                  </span>
                ))}
              </span>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

export function GalleryField({ value, onChange, upload }: { value: GalleryImage[]; onChange: (v: GalleryImage[]) => void; upload: (f: File) => Promise<string> }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr(false);
    const out = [...value];
    for (const f of [...files].slice(0, LIMITS.gallery - value.length))
      try {
        out.push({ path: await upload(f), caption: "" });
      } catch {
        setErr(true);
      }
    onChange(out);
    setBusy(false);
  };
  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {value.map((g, i) => (
          <li key={i} className="min-w-0">
            <span className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(g.path)!} alt={g.caption || t({ en: `Picture ${i + 1}`, fr: `Image ${i + 1}` })} className="aspect-[4/3] w-full rounded-[20px] object-cover" />
              <span className="absolute right-1.5 top-1.5 rounded-full bg-white">
                <Remove onClick={() => onChange(value.filter((_, k) => k !== i))} what={t({ en: `Remove picture ${i + 1}`, fr: `Supprimer l’image ${i + 1}` })} />
              </span>
            </span>
            <input value={g.caption ?? ""} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, caption: e.target.value.slice(0, 120) } : x)))} placeholder={t({ en: "Caption (optional)", fr: "Légende (facultatif)" })} aria-label={t({ en: `Caption of picture ${i + 1}`, fr: `Légende de l’image ${i + 1}` })} className={cn(line, "mt-2")} />
          </li>
        ))}
        {value.length < LIMITS.gallery && (
          <li>
            <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="grid aspect-[4/3] w-full place-items-center rounded-[20px] border-2 border-dashed border-navy/20 text-[14.5px] font-bold text-navy transition hover:border-navy/40 hover:bg-light">
              <span className="grid justify-items-center gap-2">
                {busy ? <Loader2 size={24} className="animate-spin" /> : <ImagePlus size={24} aria-hidden />} {t({ en: "Add pictures", fr: "Ajouter des images" })}
              </span>
            </button>
          </li>
        )}
      </ul>
      {err && <p className="mt-2 text-[14px] font-semibold text-maple" role="alert">{t({ en: "One file couldn’t be added. Use JPG, PNG or WebP.", fr: "Un fichier n’a pas pu être ajouté. Utilisez JPG, PNG ou WebP." })}</p>}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} data-testid="gallery-file" />
    </div>
  );
}

/** A title with a longer text (own sections), or a name with a text (student reviews). */
export function TextCards<K extends "title" | "name">({ k, value, onChange, max, holders, add, tid }: { k: K; value: (K extends "title" ? ExtraSection : SharedReview)[]; onChange: (v: (K extends "title" ? ExtraSection : SharedReview)[]) => void; max: number; holders: [string, string]; add: string; tid: string }) {
  const { t } = useI18n();
  type Item = (typeof value)[number];
  const put = (i: number, x: Partial<Record<string, string>>) => onChange(value.map((v, n) => (n === i ? ({ ...v, ...x } as Item) : v)));
  return (
    <div className="space-y-3">
      {value.map((v, i) => (
        <div key={i} className="rounded-[24px] bg-light p-4">
          <div className="flex gap-1">
            <input value={(v as unknown as Record<string, string>)[k]} onChange={(e) => put(i, { [k]: e.target.value.slice(0, 80) })} placeholder={holders[0]} aria-label={holders[0]} className={cn(line, "bg-white font-bold")} />
            <Remove onClick={() => onChange(value.filter((_, n) => n !== i))} what={t({ en: "Remove", fr: "Supprimer" })} />
          </div>
          <textarea value={v.body} onChange={(e) => put(i, { body: e.target.value.slice(0, k === "title" ? 2000 : 600) })} placeholder={holders[1]} aria-label={holders[1]} rows={3} className={cn(area, "mt-2 bg-white")} />
        </div>
      ))}
      {value.length < max && <AddRow tid={tid} onClick={() => onChange([...value, { [k]: "", body: "" } as unknown as Item])}>{add}</AddRow>}
    </div>
  );
}
