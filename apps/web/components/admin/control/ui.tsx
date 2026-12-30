"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Inbox, Loader2, X } from "lucide-react";
import { RANGE_LABEL, rangeFor, type RangeKey } from "@/lib/admin/format";
import { cn } from "@/lib/cn";

// ── surfaces ──────────────────────────────────────────────────────────────────────────────────────
export function Card({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("rounded-2xl border border-navy/[0.07] bg-white", className)} {...rest}>
      {children}
    </section>
  );
}
export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy/[0.06] px-4 py-3.5 sm:px-5 sm:py-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-navy">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-slate-ink">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/**
 * Cards side by side on a laptop; on a phone they become one row you swipe left and right (the next card peeks in),
 * so the page stays short. `cols` = the laptop grid, e.g. "lg:grid-cols-3"; `item` = a card's width on phones.
 */
export function SwipeRow({ children, cols = "lg:grid-cols-3", item = "w-[86%] sm:w-[60%]", className, label }: { children: ReactNode[] | ReactNode; cols?: string; item?: string; className?: string; label?: string }) {
  const list = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <div
      className={cn("no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-3 px-3 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:snap-none lg:overflow-visible lg:px-0 lg:pb-0", cols, className)}
      role={label ? "region" : undefined}
      aria-label={label}
    >
      {list.map((c, i) => (
        <div key={i} className={cn("shrink-0 snap-start lg:w-auto lg:min-w-0", item)}>
          {c}
        </div>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, tone = "navy", testId }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "navy" | "maple" | "mint" | "gold" | "slate"; testId?: string }) {
  const dot = { navy: "bg-navy-600", maple: "bg-maple", mint: "bg-mint", gold: "bg-gold", slate: "bg-slate-ink/50" }[tone];
  return (
    <div className="min-w-0 rounded-2xl border border-navy/[0.07] bg-white px-3 py-3 sm:px-4 sm:py-3.5" data-testid={testId}>
      <div className="flex items-center gap-2 text-[12px] font-medium leading-tight text-slate-ink sm:text-[12.5px]">
        <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden /> {label}
      </div>
      <div className="mt-1 truncate text-[1.3rem] font-semibold leading-tight tabular-nums text-navy sm:mt-1.5 sm:text-[1.55rem]">{value}</div>
      {sub && <div className="mt-0.5 text-[11.5px] leading-snug text-slate-ink sm:text-[12.5px]">{sub}</div>}
    </div>
  );
}

const BADGE = {
  navy: "bg-navy/[0.07] text-navy",
  mint: "bg-mint/15 text-emerald-800",
  maple: "bg-maple/10 text-maple",
  gold: "bg-gold/20 text-[#7a5600]",
  slate: "bg-slate-ink/10 text-slate-ink",
  ink: "bg-ink-900 text-white",
} as const;
export function Badge({ children, tone = "navy", className }: { children: ReactNode; tone?: keyof typeof BADGE; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold", BADGE[tone], className)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-navy/[0.05]", className)} />;
}

export function Empty({ title, sub, icon }: { title: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-light text-slate-ink">{icon ?? <Inbox size={20} />}</span>
      <p className="mt-3 text-[14.5px] font-semibold text-navy">{title}</p>
      {sub && <p className="mt-1 max-w-sm text-[13.5px] text-slate-ink">{sub}</p>}
    </div>
  );
}

export const ERROR_TEXT: Record<string, string> = {
  bad_timezone: "Choose a time zone from the list.",
  incomplete: "Add a photo, headline, bio and years teaching before publishing.",
  unsigned: "They haven’t signed the agreement yet. Only they can do that, from their account.",
  profile_problem: "Something on this profile isn’t allowed: contact details, an outside link, or a price outside $5 to $3,000.",
  no_email: "Add their e-mail address first.",
  no_payout_details: "They haven’t said how they want to be paid yet.",
  bad_file: "That file type isn’t accepted (photo: JPG, PNG or WebP; résumé: PDF).",
  too_big: "That file is too big (photo up to 5 MB, résumé up to 10 MB).",
  upload_failed: "The upload didn’t work. Try again.",
  email_not_configured: "E-mail sending isn’t set up on this server.",
  email_failed: "The e-mail couldn’t be sent.",
  forbidden: "Your role doesn't allow this.",
  forbidden_target: "You can't do this to an account with an equal or higher role.",
  unauthenticated: "Your session ended. Sign in again.",
  user_not_found: "No Parlé 7 account matches. The person needs to sign up first.",
  reason_required: "Add a reason (at least 3 characters).",
  invalid_duration: "Pick one of the listed durations.",
  lifetime_super_admin_only: "Only a super admin can grant lifetime access.",
  invalid_start: "The start date must be within the next year.",
  invalid_end: "The end date must be after the start.",
  not_on_yourself: "You can't do this to your own account.",
  not_complimentary: "Only complimentary grants can be revoked here. Paid subscriptions are managed in Stripe.",
  already_inactive: "This grant is no longer active.",
  not_blocked: "This account isn't suspended.",
  confirmation_mismatch: "The e-mail doesn't match the account.",
  active_subscription: "This person has a live paid subscription. Cancel it in Stripe first.",
  last_super_admin: "There must always be at least one super admin.",
  rate_limited: "Too many of these in a minute. Wait a moment.",
  backend_required: "The admin console needs the live database (Supabase). It isn't available in the offline preview.",
  server_key_missing: "The server's Supabase secret key isn't configured, so this step couldn't run.",
  payment_not_found: "This payment can't be found.",
  refund_too_much: "That is more than what's left to refund on this payment.",
  refund_closed: "This request was refused earlier. Close this window and start again.",
  payment_disputed: "The learner opened a dispute with their bank for this payment. Answer it in Stripe: the bank decides, and a refund can't be sent.",
  already_refunded: "Stripe says this payment is already refunded.",
  balance_low: "There isn't enough money in your Stripe balance for this refund. Add funds in Stripe, then try again. Nothing was sent.",
  wrong_mode: "This is a test payment, or it belongs to another Stripe account. Nothing was sent.",
  stripe_not_allowed: "Stripe didn't allow our key to make refunds. In Stripe, give the key write access to Refunds. Nothing was sent.",
  stripe_refused: "Stripe refused this refund. Nothing was sent. Open the payment in Stripe to see why.",
  stripe_unsure: "Stripe didn't answer in time. Press the button again: it can't be sent twice.",
  refund_failed: "The bank refused this refund and the money stayed with you. The payment in Stripe shows why.",
  billing_not_configured: "Stripe isn't set up on this server.",
  not_found: "This isn't there any more. Reload the page.",
  validation: "Some values aren't valid.",
};
export const errorText = (code: string | null | undefined) => (code ? (ERROR_TEXT[code] ?? "Something went wrong. Try again.") : null);

export function ErrorBox({ code, onRetry }: { code: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-maple/20 bg-maple/[0.05] px-4 py-3 text-[14px] text-navy" data-testid="admin-error">
      <AlertTriangle size={17} className="shrink-0 text-maple" />
      <span className="flex-1">{errorText(code)}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-full border border-navy/15 bg-white px-3 py-1 text-[13px] font-semibold text-navy hover:border-navy/30">
          Try again
        </button>
      )}
    </div>
  );
}

// ── controls ──────────────────────────────────────────────────────────────────────────────────────
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="no-scrollbar inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-navy/[0.05] p-0.5" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("shrink-0 whitespace-nowrap rounded-[10px] px-3 py-1.5 text-[13px] font-semibold transition", value === o.value ? "bg-white text-navy shadow-sm" : "text-slate-ink hover:text-navy")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export type Range = { key: RangeKey; from: string; to: string };
export function useRange(initial: RangeKey = "30d") {
  const [range, setRange] = useState<Range>(() => ({ key: initial, ...rangeFor(initial) }));
  return [range, setRange] as const;
}
export function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const keys: RangeKey[] = ["today", "7d", "30d", "90d", "year", "custom"];
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="range-picker">
      <Segmented
        label="Date range"
        value={value.key}
        options={keys.map((k) => ({ value: k, label: RANGE_LABEL[k] }))}
        onChange={(k) => onChange({ key: k, ...rangeFor(k, new Date(), k === "custom" ? { from: value.from, to: value.to } : undefined) })}
      />
      {value.key === "custom" && (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-ink">
          <label className="sr-only" htmlFor="range-from">From</label>
          <input id="range-from" type="date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} className="h-9 rounded-lg border border-navy/15 bg-white px-2 text-[13px] text-navy" />
          –
          <label className="sr-only" htmlFor="range-to">To</label>
          <input id="range-to" type="date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} className="h-9 rounded-lg border border-navy/15 bg-white px-2 text-[13px] text-navy" />
        </span>
      )}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-navy">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[12.5px] text-slate-ink">{hint}</p>}
    </div>
  );
}
export const inputCls = "h-11 rounded-xl border border-navy/15 bg-white px-3 text-[14.5px] text-navy outline-none transition focus:border-navy-600 focus:ring-4 focus:ring-navy-600/10";
export const btnPrimary = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 text-[14.5px] font-semibold text-white transition hover:bg-navy disabled:opacity-50";
export const btnDanger = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-maple px-5 text-[14.5px] font-semibold text-white transition hover:bg-[#b00f17] disabled:opacity-50";
export const btnGhost = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-navy/15 bg-white px-4 text-[14px] font-semibold text-navy transition hover:border-navy/35 disabled:opacity-50";

// ── dialog ────────────────────────────────────────────────────────────────────────────────────────
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    setTimeout(() => ref.current?.querySelector<HTMLElement>("input,select,textarea,button")?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", k);
      prev?.focus?.();
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] grid place-items-center bg-ink/40 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 16, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 10 }}
            className={cn("max-h-[90dvh] w-full overflow-y-auto rounded-2xl bg-white shadow-[0_40px_120px_-30px_rgba(10,26,80,0.55)]", wide ? "max-w-2xl" : "max-w-lg")}
          >
            <div className="flex items-center justify-between gap-3 border-b border-navy/[0.06] px-5 py-4">
              <h2 className="text-[16px] font-semibold text-navy">{title}</h2>
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-ink hover:bg-light hover:text-navy" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── toasts ────────────────────────────────────────────────────────────────────────────────────────
type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {list.map((t) => (
            <motion.div key={t.id} initial={{ y: 20 }} animate={{ y: 0 }} exit={{ y: 20, opacity: 0 }} className="pointer-events-auto flex items-start gap-2.5 rounded-xl bg-ink-900 px-4 py-3 text-[14px] text-white shadow-lg" role="status" data-testid="toast">
              {t.tone === "ok" ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-mint" /> : <AlertTriangle size={17} className="mt-0.5 shrink-0 text-maple-300" />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Spinner() {
  return <Loader2 size={16} className="animate-spin" />;
}

/** Avatar from a profile picture URL (Google) or initials. */
export function UserAvatar({ name, email, src, size = 36 }: { name?: string | null; email?: string | null; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const label = (name || email || "?").trim();
  const initials = label.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");
  if (src && !broken)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-ink-900 font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {initials}
    </span>
  );
}
