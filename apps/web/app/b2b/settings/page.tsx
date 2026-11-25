"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, ImagePlus, Link2, Loader2, Mail, Palette, Trash2, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { contrast, isHex, onBrand, seatUsage } from "@/lib/b2b/cohort";
import { useOrg } from "@/components/b2b/B2BShell";
import type { OrgInvite } from "@/lib/types";
import { cn } from "@/lib/cn";

const SWATCHES = ["#14213d", "#c8102e", "#2a6f97", "#0f766e", "#7c3aed", "#b45309", "#f6c453", "#0b0b0f"];

export default function B2BSettingsPage() {
  const { t } = useI18n();
  const { org, setOrg } = useOrg();
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [clients, setClients] = useState(0);
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [color, setColor] = useState(org.brand_color);
  const [name, setName] = useState(org.name);
  const [seats, setSeats] = useState(org.seats);
  const [saved, setSaved] = useState(false);

  async function load() {
    const [i, c] = await Promise.all([data.listInvites(), data.listClients()]);
    setInvites(i);
    setClients(c.length);
  }
  useEffect(() => {
    void load();
  }, []);

  const pending = invites.filter((i) => i.status === "pending");
  const usage = seatUsage(org.seats, clients, pending.length);
  const link = (i: OrgInvite) => `${typeof window !== "undefined" ? window.location.origin : ""}/join/${i.token}`;

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await data.createInvite(email);
      setEmail("");
      await load();
    } catch (x) {
      const m = (x as Error).message;
      setErr(m === "SEATS_FULL" ? t({ en: "All seats are taken — add seats below first.", fr: "Toutes les places sont prises — ajoutez-en d’abord." }) : m === "DUPLICATE" ? t({ en: "There’s already a pending invite for this email.", fr: "Une invitation est déjà en attente pour ce courriel." }) : t({ en: "Enter a valid email.", fr: "Entrez un courriel valide." }));
    }
    setBusy(false);
  }
  async function save(p: Parameters<typeof data.updateOrg>[0]) {
    try {
      setOrg(await data.updateOrg(p));
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (x) {
      setErr((x as Error).message === "SEATS" ? t({ en: "You can’t go below the number of clients you already have.", fr: "Impossible de descendre sous le nombre de clients actuels." }) : (x as Error).message === "TOO_LARGE" ? t({ en: "That logo is too large (max ~300 KB).", fr: "Logo trop lourd (max ~300 Ko)." }) : t({ en: "Couldn’t save.", fr: "Enregistrement impossible." }));
    }
  }
  async function logo(f: File | null) {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 300_000) return setErr(t({ en: "Use a PNG, JPG or SVG under 300 KB.", fr: "Utilisez un PNG, JPG ou SVG de moins de 300 Ko." }));
    const url = await new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.readAsDataURL(f);
    });
    await save({ logo_data_url: url });
  }

  const fg = isHex(color) ? onBrand(color) : "#ffffff";
  const ratio = isHex(color) ? contrast(color, fg) : 0;
  return (
    <div className="space-y-5">
      <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Seats & brand", fr: "Places et marque" })}</h1>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="invites">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <Mail size={16} /> {t({ en: "Invite clients", fr: "Inviter des clients" })}
          </h2>
          <span className="text-[13px] text-slate-ink">
            <b className="font-mono text-navy">{usage.used}</b> / {org.seats} {t({ en: "seats used", fr: "places utilisées" })}
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-light">
          <motion.div className={cn("h-full rounded-full", usage.full ? "bg-maple" : "bg-teal")} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (usage.used / org.seats) * 100)}%` }} />
        </div>
        <form onSubmit={invite} noValidate className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@example.com" aria-label="client email" className="h-11 flex-1 rounded-xl border border-navy/10 px-3 text-[14px] outline-none focus:border-teal" />
          <button disabled={busy || !email.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-40" data-testid="send-invite">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} {t({ en: "Create magic link", fr: "Créer le lien magique" })}
          </button>
        </form>
        {err && <p className="mt-2 text-[13px] text-maple">{err}</p>}
        <p className="mt-2 text-[12px] text-slate-ink">{t({ en: "Preview: copy the link and send it yourself — email delivery arrives with the backend. The client chooses what you can see before joining.", fr: "Aperçu : copiez le lien et envoyez-le vous-même — l’envoi par courriel arrivera avec le serveur. Le client choisit ce que vous voyez avant de rejoindre." })}</p>
        <ul className="mt-4 space-y-2">
          <AnimatePresence>
            {invites.map((i) => (
              <motion.li key={i.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-3 rounded-2xl bg-light/60 px-4 py-3 text-[13.5px]" data-testid="invite-row">
                <span className="min-w-0 flex-1 truncate font-medium text-navy">{i.email}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", i.status === "pending" ? "bg-gold/20 text-[#7a5300]" : i.status === "accepted" ? "bg-mint/15 text-emerald-700" : "bg-navy/10 text-slate-ink")}>{i.status === "pending" ? t({ en: "pending", fr: "en attente" }) : i.status === "accepted" ? t({ en: "joined", fr: "inscrit" }) : t({ en: "revoked", fr: "révoqué" })}</span>
                {i.status === "pending" && (
                  <>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link(i));
                        } catch {}
                        setCopied(i.id);
                        setTimeout(() => setCopied(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-teal"
                      data-link={`/join/${i.token}`}
                      data-testid="copy-link"
                    >
                      {copied === i.id ? <Check size={13} /> : <Copy size={13} />} {copied === i.id ? t({ en: "Copied", fr: "Copié" }) : t({ en: "Copy link", fr: "Copier le lien" })}
                    </button>
                    <button onClick={async () => (await data.revokeInvite(i.id), load())} aria-label={`revoke ${i.email}`} className="grid h-8 w-8 place-items-center rounded-lg text-slate-ink hover:bg-white hover:text-maple">
                      <X size={14} />
                    </button>
                  </>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>

      <section className="grid gap-5 rounded-[24px] border border-navy/[0.06] bg-white p-6 lg:grid-cols-[1fr_340px]" data-testid="brand">
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <Palette size={16} /> {t({ en: "White label", fr: "Marque blanche" })} {saved && <span className="text-[12px] font-normal text-emerald-700">{t({ en: "saved", fr: "enregistré" })}</span>}
          </h2>
          <label className="block text-[13px] text-slate-ink">
            {t({ en: "Organisation name", fr: "Nom de l’organisation" })}
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== org.name && save({ name })} className="mt-1 h-11 w-full rounded-xl border border-navy/10 px-3 text-[14px] text-navy outline-none focus:border-teal" />
          </label>
          <div>
            <div className="text-[13px] text-slate-ink">{t({ en: "Brand colour", fr: "Couleur de marque" })}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {SWATCHES.map((c) => (
                <button key={c} onClick={() => (setColor(c), save({ brand_color: c }))} aria-label={`colour ${c}`} className={cn("h-9 w-9 rounded-xl ring-2 ring-offset-2 transition", color === c ? "ring-navy" : "ring-transparent")} style={{ background: c }} />
              ))}
              <input value={color} onChange={(e) => setColor(e.target.value)} onBlur={() => isHex(color) && color !== org.brand_color && save({ brand_color: color })} aria-label="brand colour hex" className="h-9 w-28 rounded-xl border border-navy/10 px-2.5 font-mono text-[13px] text-navy outline-none focus:border-teal" />
            </div>
            {isHex(color) && ratio < 4.5 && (
              <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#7a5300]">
                <AlertTriangle size={13} /> {t({ en: `Text contrast ${ratio.toFixed(1)}:1 — below 4.5:1, pick a deeper colour.`, fr: `Contraste ${ratio.toFixed(1)}:1 — sous 4,5:1, choisissez une couleur plus foncée.` })}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-navy/10 px-4 text-[13.5px] font-medium text-navy hover:bg-light">
              <ImagePlus size={15} /> {t({ en: "Upload logo", fr: "Téléverser un logo" })}
              <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="sr-only" aria-label="logo file" onChange={(e) => void logo(e.target.files?.[0] ?? null)} />
            </label>
            {org.logo_data_url && (
              <button onClick={() => save({ logo_data_url: null })} className="inline-flex items-center gap-1 text-[13px] text-slate-ink hover:text-maple">
                <Trash2 size={13} /> {t({ en: "Remove", fr: "Retirer" })}
              </button>
            )}
          </div>
          <label className="block text-[13px] text-slate-ink">
            {t({ en: "Seats", fr: "Places" })}
            <div className="mt-1 flex gap-2">
              <input type="number" min={1} max={500} value={seats} onChange={(e) => setSeats(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} aria-label="seat count" className="h-11 w-32 rounded-xl border border-navy/10 px-3 text-[14px] text-navy outline-none focus:border-teal" />
              <button onClick={() => save({ seats })} disabled={seats === org.seats} className="h-11 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white disabled:opacity-35">
                {t({ en: "Update seats", fr: "Mettre à jour" })}
              </button>
            </div>
          </label>
        </div>
        <div>
          <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "What clients see", fr: "Ce que voient les clients" })}</div>
          <motion.div layout className="overflow-hidden rounded-2xl ring-1 ring-navy/10">
            <div className="flex items-center gap-2.5 px-4 py-3" style={{ background: isHex(color) ? color : org.brand_color, color: fg }}>
              {org.logo_data_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logo_data_url} alt="" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />
              ) : (
                <span className="h-8 w-8 rounded-lg" style={{ background: fg === "#ffffff" ? "rgba(255,255,255,0.2)" : "rgba(20,33,61,0.1)" }} />
              )}
              <span className="text-[14px] font-semibold">{name || org.name}</span>
            </div>
            <div className="space-y-2 bg-white p-4 text-[12.5px] text-slate-ink">
              <div className="h-2 w-3/4 rounded bg-light" />
              <div className="h-2 w-1/2 rounded bg-light" />
              <div className="mt-3 inline-block rounded-lg px-3 py-1.5 text-[12px] font-semibold" style={{ background: isHex(color) ? color : org.brand_color, color: fg }}>
                {t({ en: "Join", fr: "Rejoindre" })}
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
