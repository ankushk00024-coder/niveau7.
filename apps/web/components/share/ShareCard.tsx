"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Check, Clapperboard, Download, Share2, ShieldCheck, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export interface ShareCardData {
  score: number;
  skillEn: string;
  skillFr: string;
  task: string;
  quote: string | null;
  firstName: string | null;
}

const W = 1080;
const H = 1350;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the share card. Only the learner’s own score and sentence — never anyone else’s data. */
export function drawShareCard(canvas: HTMLCanvasElement, d: ShareCardData, fr: boolean, showName: boolean) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0a1022";
  ctx.fillRect(0, 0, W, H);
  const blob = (x: number, y: number, r: number, c: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, "rgba(10,16,34,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  blob(920, 140, 560, "rgba(200,16,46,0.55)");
  blob(120, 1250, 620, "rgba(42,111,151,0.6)");
  blob(700, 900, 380, "rgba(246,196,83,0.18)");
  const sans = "600 40px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
  // logo
  ctx.fillStyle = "#c8102e";
  ctx.beginPath();
  ctx.roundRect(80, 80, 84, 84, 24);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(104, 107);
  ctx.lineTo(140, 107);
  ctx.lineTo(121, 145);
  ctx.stroke();
  ctx.font = sans;
  ctx.fillStyle = "#fff";
  ctx.fillText("Niveau 7", 186, 137);
  // label
  ctx.font = "600 30px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(`${(fr ? d.skillFr : d.skillEn).toUpperCase()} · ${d.task}`, 80, 300);
  // score
  ctx.font = "italic 300px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "#f6c453";
  ctx.fillText(d.score.toFixed(1), 70, 560);
  ctx.font = "500 36px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(fr ? "NCLC (estimation)" : "NCLC (estimate)", 86, 625);
  // quote
  if (d.quote) {
    ctx.font = "italic 52px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "#ffffff";
    const lines = wrap(ctx, `« ${d.quote} »`, W - 180).slice(0, 6);
    lines.forEach((l, i) => ctx.fillText(l, 86, 790 + i * 70));
    ctx.font = "500 30px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText(fr ? (showName && d.firstName ? `— ${d.firstName}, ma meilleure phrase` : "— ma meilleure phrase") : showName && d.firstName ? `— ${d.firstName}, my best sentence` : "— my best sentence", 86, 790 + lines.length * 70 + 20);
  }
  // footer
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(80, H - 150, W - 160, 2);
  ctx.font = "600 32px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(fr ? "En route vers le NCLC 7" : "On the way to NCLC 7", 80, H - 90);
  ctx.textAlign = "right";
  ctx.fillStyle = "#5fd4f4";
  ctx.fillText("@niveau7", W - 80, H - 90);
  ctx.textAlign = "left";
}

export function ShareCardButton({ card, className }: { card: ShareCardData; className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={cn("inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-ink-900 transition hover:scale-[1.03]", className)}>
        <Share2 size={14} /> {t({ en: "Share card", fr: "Carte à partager" })}
      </button>
      <AnimatePresence>{open && <ShareModal card={card} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function ShareModal({ card, onClose }: { card: ShareCardData; onClose: () => void }) {
  const { t, locale } = useI18n();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [showName, setShowName] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const c = canvas.current ?? document.createElement("canvas");
    canvas.current = c;
    drawShareCard(c, card, locale === "fr", showName);
    setUrl(c.toDataURL("image/png"));
  }, [card, locale, showName]);

  async function blob(): Promise<Blob | null> {
    return new Promise((res) => {
      if (!canvas.current) return res(null);
      canvas.current.toBlob((b) => res(b), "image/png");
    });
  }
  async function download() {
    const b = await blob();
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `niveau7-${card.score.toFixed(1)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    data.track({ name: "clip_shared", props: { skill: card.skillEn.toLowerCase(), method: "download" } });
    setDone(t({ en: "Saved to your device", fr: "Enregistrée sur votre appareil" }));
  }
  async function share() {
    const b = await blob();
    if (!b) return;
    const file = new File([b], "niveau7.png", { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], text: locale === "fr" ? "En route vers le NCLC 7 avec Niveau 7" : "On the way to NCLC 7 with Niveau 7" });
        data.track({ name: "clip_shared", props: { skill: card.skillEn.toLowerCase(), method: "native" } });
        setDone(t({ en: "Shared", fr: "Partagée" }));
      } catch {
        /* cancelled */
      }
    } else await download();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] grid place-items-center bg-ink-900/70 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={t({ en: "Share card", fr: "Carte à partager" })}>
      <motion.div initial={{ y: 24, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="grid max-h-[92dvh] w-full max-w-3xl gap-5 overflow-y-auto rounded-[28px] bg-white p-5 sm:grid-cols-[0.9fr_1.1fr] sm:p-6">
        <div className="relative mx-auto w-full max-w-[300px]">
          {url ? <motion.img initial={{ opacity: 0, rotate: -2 }} animate={{ opacity: 1, rotate: 0 }} src={url} alt={t({ en: "Your share card", fr: "Votre carte" })} className="w-full rounded-2xl shadow-[0_30px_60px_-30px_rgba(10,16,34,0.8)]" data-testid="share-preview" /> : <div className="aspect-[4/5] animate-pulse rounded-2xl bg-light" />}
        </div>
        <div className="flex flex-col">
          <div className="flex items-start justify-between">
            <h2 className="text-xl font-semibold text-navy">{t({ en: "Share your progress", fr: "Partager vos progrès" })}</h2>
            <button onClick={onClose} className="text-slate-ink hover:text-navy" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={18} />
            </button>
          </div>
          <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "Your score and your best sentence — nothing else, and nobody else’s data.", fr: "Votre score et votre meilleure phrase — rien d’autre, et aucune donnée d’autrui." })}</p>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-navy/[0.08] p-3 text-[13.5px] text-navy">
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2a6f97]" />
            {t({ en: "Add my first name", fr: "Ajouter mon prénom" })}
          </label>
          <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-teal/25 bg-teal/[0.04] p-3 text-[13.5px] text-navy">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2a6f97]" aria-label="share consent" />
            <span>
              <span className="flex items-center gap-1 font-semibold">
                <ShieldCheck size={14} className="text-teal" /> {t({ en: "I choose to share this", fr: "Je choisis de partager ceci" })}
              </span>
              {t({ en: "Sharing is always optional. The card stays on your device until you post it.", fr: "Le partage est toujours facultatif. La carte reste sur votre appareil jusqu’à ce que vous la publiiez." })}
            </span>
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={share} disabled={!consent} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-35">
              <Share2 size={15} /> {t({ en: "Share", fr: "Partager" })}
            </button>
            <button onClick={download} disabled={!consent} className="inline-flex h-11 items-center gap-2 rounded-2xl border border-navy/10 px-5 text-[14px] font-semibold text-navy disabled:opacity-35">
              <Download size={15} /> {t({ en: "Download PNG", fr: "Télécharger PNG" })}
            </button>
          </div>
          {done && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-700" role="status">
              <Check size={14} /> {done}
            </motion.p>
          )}
          <div className="mt-auto pt-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/[0.05] px-3 py-1.5 text-[12px] text-slate-ink">
              <Clapperboard size={13} /> {t({ en: "20–30 s waveform video · coming later", fr: "Vidéo de 20–30 s avec onde sonore · bientôt" })}
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
