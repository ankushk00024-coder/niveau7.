"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { cn } from "@/lib/cn";
import { lastDay, useNewYear } from "@/lib/loyalty/useNewYear";
import { linkFor, SOURCES } from "@/lib/referral/shared";

/** Copies text and shows "Copied" for 1.6 s. */
export function CopyButton({ text, label = "Copy", className, testId }: { text: string; label?: string; className?: string; testId?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const t = document.createElement("textarea");
          t.value = text;
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition",
        done ? "bg-mint/15 text-emerald-800" : "bg-ink-900 text-white hover:bg-navy",
        className,
      )}
      aria-live="polite"
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
      {done ? "Copied" : label}
    </button>
  );
}

function useQr(text: string, size: number) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0A1A50", light: "#ffffff" }, width: size })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [text, size]);
  return svg;
}

async function downloadQr(text: string, name: string) {
  const url = await QRCode.toDataURL(text, { margin: 2, width: 1024, errorCorrectionLevel: "M", color: { dark: "#0A1A50", light: "#ffffff" } });
  const a = document.createElement("a");
  a.href = url;
  a.download = `parle7-${name}-qr.png`;
  a.click();
}

/** The creator's link: big, copyable, with a QR code and ready-made links per platform (?s=insta …). */
export function LinkCard({ slug, code, compact = false }: { slug: string; code?: string | null; compact?: boolean }) {
  const week = useNewYear();
  const [source, setSource] = useState<string>("");
  const link = linkFor(slug, source || null);
  const svg = useQr(link, 168);

  return (
    <div className="rounded-2xl border border-navy/[0.08] bg-light/60 p-4 sm:p-5" data-testid="creator-link">
      <div className={cn("flex gap-5", compact ? "flex-col sm:flex-row" : "flex-col md:flex-row")}>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-slate-ink">Tracking link</p>
          <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-navy/10 bg-white py-1.5 pl-3 pr-1.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[14px] text-navy" data-testid="creator-link-url">
              {link.replace(/^https:\/\//, "")}
            </span>
            <a href={link} target="_blank" rel="noreferrer" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-ink hover:bg-light hover:text-navy" aria-label="Open the link">
              <ExternalLink size={15} />
            </a>
            <CopyButton text={link} testId="copy-link" />
          </div>

          <p className="mt-3.5 text-[12.5px] font-semibold text-slate-ink">Where will it be posted?</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Link for a platform">
            {[{ id: "", label: "Any" }, ...SOURCES].map((s) => (
              <button
                key={s.id || "any"}
                type="button"
                onClick={() => setSource(s.id)}
                aria-pressed={source === s.id}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12.5px] font-semibold transition",
                  source === s.id ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 bg-white text-navy hover:border-navy/35",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-slate-ink">
            Each platform gets its own link, so you can see which one brings people. Anyone can also type the code
            {code ? (
              <>
                {" "}
                <span className="rounded-md bg-white px-1.5 py-0.5 font-mono font-semibold text-navy">{code}</span>
              </>
            ) : null}{" "}
            at checkout, for monthly payment only (longer plans already cost less).
            {week && <strong className="font-semibold text-navy"> Closed until the end of {lastDay(week, "en")}: no creator code works during the New Year price. They reopen by themselves.</strong>}
          </p>
          {code && (
            <div className="mt-2.5">
              <CopyButton text={code} label="Copy code" className="border border-navy/15 bg-white !text-navy hover:!bg-light" testId="copy-code" />
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-2">
          <div className="grid h-[168px] w-[168px] place-items-center overflow-hidden rounded-xl border border-navy/10 bg-white" aria-label={`QR code for ${link}`} role="img">
            {svg ? <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="text-[12px] text-slate-ink">QR code…</span>}
          </div>
          <button type="button" onClick={() => downloadQr(link, slug + (source ? `-${source}` : ""))} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-navy-600 hover:text-navy">
            <Download size={13} /> Download QR (PNG)
          </button>
        </div>
      </div>
    </div>
  );
}
