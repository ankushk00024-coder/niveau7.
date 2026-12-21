"use client";

/** Small building blocks shared by the learner pages, the instructor dashboard and the admin. Brand colours only. */
import { CalendarClock, ExternalLink, NotebookPen, ShieldCheck, Star, Video } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { initials, photoUrl, sessionWindow, type ThreadNote, type ThreadSession } from "@/lib/instructors/shared";

export function InstructorPhoto({ name, path, className, rounded = "rounded-2xl", size }: { name: string; path: string | null; className?: string; rounded?: string; size?: number }) {
  const src = photoUrl(path);
  const style = size ? { width: size, height: size } : undefined;
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} loading="lazy" style={style} className={cn("shrink-0 object-cover", rounded, className)} />;
  return (
    <span style={style} className={cn("grid shrink-0 place-items-center bg-ink-900 font-bold text-white", rounded, className)} aria-label={name} role="img">
      <span style={size ? { fontSize: Math.round(size * 0.36) } : undefined}>{initials(name)}</span>
    </span>
  );
}

export function Chips({ items, tone = "light", max }: { items: string[]; tone?: "light" | "dark" | "red"; max?: number }) {
  const list = max ? items.slice(0, max) : items;
  if (!list.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {list.map((x) => (
        <span
          key={x}
          className={cn(
            "rounded-full px-2.5 py-1 text-[12px] font-semibold",
            tone === "dark" ? "bg-white/12 text-white" : tone === "red" ? "bg-maple-400/[0.09] text-maple" : "bg-light text-navy",
          )}
        >
          {x}
        </span>
      ))}
      {max && items.length > max && <span className="rounded-full px-1.5 py-1 text-[12px] font-semibold text-slate-ink">+{items.length - max}</span>}
    </span>
  );
}

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? "text-[#F2B705]" : "text-navy/15"} fill={i <= Math.round(value) ? "#F2B705" : "transparent"} aria-hidden />
      ))}
    </span>
  );
}

/** "Everything stays on Parlé 7" — the promise and the reason (protection), never a threat. */
export function SafetyNote({ compact, who = "learner" }: { compact?: boolean; who?: "learner" | "instructor" }) {
  const { t } = useI18n();
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border border-navy/[0.07] bg-white", compact ? "px-3.5 py-2.5" : "p-4")} data-testid="safety-note">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint/10 text-mint">
        <ShieldCheck size={17} aria-hidden />
      </span>
      <p className={cn("text-navy", compact ? "text-[12.5px]" : "text-[13.5px]")}>
        <b>{t({ en: "Everything stays on Parlé 7.", fr: "Tout reste sur Parlé 7." })}</b>{" "}
        {who === "learner"
          ? t({
              en: "Chat, live sessions, notes and payments happen here, so if anything goes wrong we can help. Phone numbers, e-mails and other apps are hidden automatically.",
              fr: "Discussion, séances en direct, notes et paiements se font ici : en cas de souci, nous pouvons aider. Numéros, courriels et autres applis sont masqués automatiquement.",
            })
          : t({
              en: "Keep chats, sessions, notes and payments on Parlé 7. It protects you and your learners, and it’s how your reviews and ranking grow. Contact details are hidden automatically.",
              fr: "Gardez discussions, séances, notes et paiements sur Parlé 7. Cela vous protège, vous et vos apprenants, et c’est ainsi que vos avis et votre classement progressent. Les coordonnées sont masquées automatiquement.",
            })}
      </p>
    </div>
  );
}

export function fmtWhen(iso: string, locale: string, withDay = true) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    weekday: withDay ? "short" : undefined,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

/** A live session card: title, local time, length, and "Join on Google Meet" from 15 minutes before. */
export function SessionCard({ s, mine, onStatus }: { s: Pick<ThreadSession, "title" | "starts_at" | "minutes" | "meet_url" | "status">; mine?: boolean; onStatus?: (st: "done" | "cancelled") => void }) {
  const { t, locale } = useI18n();
  const w = sessionWindow(s);
  return (
    <div className={cn("w-full max-w-[340px] overflow-hidden rounded-2xl border", mine ? "border-white/15 bg-white/[0.08] text-white" : "border-navy/[0.08] bg-white text-navy")} data-testid="session-card">
      <div className="flex items-center gap-2 px-3.5 pt-3 text-[12px] font-semibold opacity-80">
        <Video size={14} aria-hidden /> {t({ en: "Live session · Google Meet", fr: "Séance en direct · Google Meet" })}
      </div>
      <div className="px-3.5 pb-3 pt-1">
        <p className="text-[15px] font-bold leading-snug">{s.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] opacity-85">
          <CalendarClock size={14} aria-hidden /> {fmtWhen(s.starts_at, locale)} · {s.minutes} min
        </p>
        {w === "cancelled" ? (
          <p className="mt-2.5 rounded-xl bg-navy/[0.06] px-3 py-2 text-center text-[13px] font-semibold opacity-80">{t({ en: "Cancelled", fr: "Annulée" })}</p>
        ) : w === "past" || s.status === "done" ? (
          <p className="mt-2.5 rounded-xl bg-mint/10 px-3 py-2 text-center text-[13px] font-semibold text-mint">{t({ en: "Session finished", fr: "Séance terminée" })}</p>
        ) : (
          <a
            href={s.meet_url}
            target="_blank"
            rel="noreferrer"
            aria-disabled={w !== "open"}
            onClick={(e) => w !== "open" && e.preventDefault()}
            className={cn(
              "mt-2.5 flex h-10 items-center justify-center gap-2 rounded-xl text-[14px] font-bold transition",
              w === "open" ? "bg-maple-400 text-white hover:bg-maple" : mine ? "bg-white/10 text-white/70" : "bg-light text-slate-ink",
            )}
          >
            {w === "open" ? t({ en: "Join on Google Meet", fr: "Rejoindre sur Google Meet" }) : t({ en: "Opens 15 min before", fr: "Ouvre 15 min avant" })}
            {w === "open" && <ExternalLink size={14} aria-hidden />}
          </a>
        )}
        {onStatus && s.status === "scheduled" && w !== "cancelled" && (
          <div className="mt-2 flex gap-2 text-[12px] font-semibold">
            <button type="button" onClick={() => onStatus("done")} className="flex-1 rounded-lg bg-white/10 py-1.5 hover:bg-white/20">
              {t({ en: "Mark done", fr: "Marquer terminée" })}
            </button>
            <button type="button" onClick={() => onStatus("cancelled")} className="flex-1 rounded-lg bg-white/10 py-1.5 hover:bg-white/20">
              {t({ en: "Cancel", fr: "Annuler" })}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function NoteCard({ title, body, mine, onOpen }: { title: string; body?: string; mine?: boolean; onOpen?: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn("w-full max-w-[340px] rounded-2xl border p-3.5 text-left transition", mine ? "border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.12]" : "border-navy/[0.08] bg-white text-navy hover:border-navy/20")}
      data-testid="note-card"
    >
      <span className="flex items-center gap-2 text-[12px] font-semibold opacity-80">
        <NotebookPen size={14} aria-hidden /> {t({ en: "Shared notes", fr: "Notes partagées" })}
      </span>
      <span className="mt-1 block text-[15px] font-bold leading-snug">{title}</span>
      {body && <span className="mt-1 line-clamp-2 block text-[13px] opacity-80">{body}</span>}
      <span className="mt-2 block text-[12.5px] font-semibold underline underline-offset-2 opacity-90">{t({ en: "Open notes", fr: "Ouvrir les notes" })}</span>
    </button>
  );
}

export function NoteSheet({ note, onClose }: { note: Pick<ThreadNote, "title" | "body"> | null; onClose: () => void }) {
  const { t } = useI18n();
  if (!note) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/50 p-0 sm:place-items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={note.title}>
      <div className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[26px] bg-white p-5 sm:max-w-2xl sm:rounded-[26px] sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-ink">
              <NotebookPen size={14} aria-hidden /> {t({ en: "Shared notes", fr: "Notes partagées" })}
            </p>
            <h2 className="mt-1 text-[20px] font-bold text-navy">{note.title}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full bg-light px-3 py-1.5 text-[13px] font-semibold text-navy">
            {t({ en: "Close", fr: "Fermer" })}
          </button>
        </div>
        <div className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-navy">{note.body}</div>
      </div>
    </div>
  );
}
