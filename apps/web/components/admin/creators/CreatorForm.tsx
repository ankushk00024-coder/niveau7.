"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Percent, Sparkles, Tag, User, Wallet } from "lucide-react";
import { data } from "@/lib/data";
import { cn } from "@/lib/cn";
import {
  cleanCode,
  errorText,
  offerSentence,
  slugify,
  suggestCode,
  validateCode,
  SLUG_RE,
  type AppliesTo,
  type CommissionType,
  type CodeInput,
  type DiscountType,
  type Duration,
  type Offer,
} from "@/lib/referral/shared";
import { btnGhost, btnPrimary, inputCls, Spinner } from "@/components/admin/control/ui";

const label = "block text-[13px] font-semibold text-navy";
const hint = "mt-1 text-[12.5px] text-slate-ink";

function Seg<T extends string>({ value, options, onChange, name }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-10 rounded-xl border px-3.5 text-[13.5px] font-semibold transition",
            value === o.value ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 bg-white text-navy hover:border-navy/35",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3.5">
      <legend className="mb-1 flex items-center gap-2 text-[14px] font-semibold text-navy">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-light text-navy-600">{icon}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

const PRESETS = [10, 15, 20, 25, 30, 50];

/** Local "YYYY-MM-DD" → ISO at local midnight (start) or end of day (end). */
const dayToIso = (d: string, end = false) => (d ? new Date(`${d}T${end ? "23:59:59" : "00:00:00"}`).toISOString() : null);

/**
 * The + form. mode "create": the creator and their first code together. mode "code": a new code for an existing creator.
 * Calls onDone with the creator id once the code exists in Stripe.
 */
export function CreatorForm({
  mode,
  creator,
  onDone,
  onCancel,
}: {
  mode: "create" | "code";
  creator?: { id: string; name: string };
  onDone: (creatorId: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(creator?.name ?? "");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [notes, setNotes] = useState("");
  const [ctype, setCtype] = useState<"none" | CommissionType>("none");
  const [cvalue, setCvalue] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);

  const [dtype, setDtype] = useState<DiscountType>("percent");
  const [percent, setPercent] = useState("20");
  const [amount, setAmount] = useState("10");
  const [code, setCode] = useState("");
  const [codeEdited, setCodeEdited] = useState(false);
  const [applies, setApplies] = useState<AppliesTo>("both");
  const [duration, setDuration] = useState<Duration>("once");
  const [months, setMonths] = useState("3");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [limit, setLimit] = useState("");
  const [firstOnly, setFirstOnly] = useState(true);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const value = dtype === "percent" ? Number(percent) : Number(amount);
  useEffect(() => {
    if (!slugEdited && mode === "create") setSlug(slugify(handle || name));
  }, [name, handle, slugEdited, mode]);
  useEffect(() => {
    if (!codeEdited) setCode(suggestCode(handle || name || "PARLE", { type: dtype, value: Number.isFinite(value) ? value : null }));
  }, [name, handle, dtype, value, codeEdited]);

  const input: CodeInput = {
    creator_id: creator?.id ?? "",
    code,
    discount_type: dtype,
    percent_off: dtype === "percent" ? Number(percent) : null,
    amount_off_cents: dtype === "amount" ? Math.round(Number(amount) * 100) : null,
    applies_to: applies,
    duration,
    duration_months: duration === "repeating" ? Number(months) : null,
    starts_at: dayToIso(start),
    expires_at: dayToIso(end, true),
    max_redemptions: limit ? Number(limit) : null,
    first_time_only: firstOnly,
  };
  const codeErr = validateCode(input);
  const nameErr = mode === "create" && name.trim().length < 2 ? "name_required" : null;
  const slugErr = mode === "create" && !SLUG_RE.test(slug) ? "bad_slug" : null;
  const commErr = mode === "create" && ctype !== "none" && !commissionOk(ctype, cvalue) ? "bad_commission" : null;
  const blocking = nameErr ?? slugErr ?? commErr ?? codeErr;

  const preview: Offer = useMemo(
    () => ({
      creator: name || "Creator",
      code: code || "CODE",
      discount_type: dtype,
      percent_off: Number(percent) || 0,
      amount_off_cents: Math.round((Number(amount) || 0) * 100),
      currency: "cad",
      applies_to: applies,
      duration,
      duration_months: Number(months) || 1,
      expires_at: null,
      first_time_only: firstOnly,
    }),
    [name, code, dtype, percent, amount, applies, duration, months, firstOnly],
  );
  const example = (() => {
    const base = applies === "pro" ? 5900 : 2900;
    const off = dtype === "percent" ? Math.round((base * Math.min(100, Number(percent) || 0)) / 100) : Math.min(base, Math.round((Number(amount) || 0) * 100));
    return { plan: applies === "pro" ? "Pro" : "Premium", base: base / 100, pay: (base - off) / 100 };
  })();

  async function save() {
    setTried(true);
    if (blocking) {
      setErr(blocking);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const { creator_id: _ignored, ...codeOnly } = input;
      void _ignored;
      if (mode === "create" && !savedId) {
        const r = await data.admin.createCreator({ name: name.trim(), slug, bio, handle, email, notes, ...commissionFields(ctype, cvalue) }, codeOnly);
        onDone(r.creator_id);
      } else {
        const id = savedId ?? creator!.id;
        await data.admin.addCode({ ...input, creator_id: id });
        onDone(id);
      }
    } catch (e) {
      const k = (e as Error).message;
      // the creator may already be saved while only the code failed: keep it and let the next try add the code only
      if (mode === "create" && !savedId && !["name_required", "bad_slug", "slug_taken", "forbidden", "unauthenticated"].includes(k)) {
        const found = await data.admin.creators().then((l) => l.creators.find((c) => c.slug === slug)).catch(() => undefined);
        if (found) setSavedId(found.id);
      }
      setErr(k);
    } finally {
      setBusy(false);
    }
  }

  const fieldErr = (k: string | null) => (tried && k ? <p className="mt-1 text-[12.5px] font-medium text-maple">{errorText(k)}</p> : null);

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      data-testid="creator-form"
    >
      {mode === "create" && (
        <Section icon={<User size={15} />} title="Creator">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="cr-name" className={label}>
                Name
              </label>
              <input id="cr-name" className={cn(inputCls, "mt-1.5 w-full")} value={name} onChange={(e) => setName(e.target.value)} placeholder="Sarah Tremblay" autoComplete="off" maxLength={80} required />
              {fieldErr(nameErr)}
            </div>
            <div>
              <label htmlFor="cr-handle" className={label}>
                Social handle <span className="font-normal text-slate-ink">(optional)</span>
              </label>
              <input id="cr-handle" className={cn(inputCls, "mt-1.5 w-full")} value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@frenchwithsarah" autoComplete="off" maxLength={60} />
            </div>
          </div>
          <div>
            <label htmlFor="cr-bio" className={label}>
              About the creator <span className="font-normal text-slate-ink">(optional)</span>
            </label>
            <textarea
              id="cr-bio"
              className={cn(inputCls, "mt-1.5 h-auto min-h-[76px] w-full py-2.5")}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="YouTube channel about moving to Canada, 40k followers, mostly Indian students…"
              maxLength={600}
            />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="cr-email" className={label}>
                E-mail <span className="font-normal text-slate-ink">(optional, staff only)</span>
              </label>
              <input id="cr-email" type="email" className={cn(inputCls, "mt-1.5 w-full")} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sarah@example.com" autoComplete="off" maxLength={120} />
            </div>
            <div>
              <label htmlFor="cr-slug" className={label}>
                Link name
              </label>
              <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-navy/15 bg-white focus-within:border-navy-600 focus-within:ring-4 focus-within:ring-navy-600/10">
                <span className="pl-3 text-[13.5px] text-slate-ink">parle7.com/r/</span>
                <input
                  id="cr-slug"
                  className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-[14.5px] text-navy outline-none"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40));
                  }}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              {fieldErr(slugErr) ?? <p className={hint}>Can&apos;t be changed later, so people&apos;s links keep working.</p>}
            </div>
          </div>
          <div>
            <label htmlFor="cr-notes" className={label}>
              Private notes <span className="font-normal text-slate-ink">(optional)</span>
            </label>
            <input id="cr-notes" className={cn(inputCls, "mt-1.5 w-full")} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Agreed on 15 Dec · 2 reels + 1 story" maxLength={300} />
          </div>
        </Section>
      )}

      {mode === "create" && (
        <Section icon={<Wallet size={15} />} title="Commission">
          <CommissionInput type={ctype} value={cvalue} onType={setCtype} onValue={setCvalue} />
          {fieldErr(commErr) ?? <p className={hint}>Shown on the creator&apos;s own dashboard as what they have earned. Nothing is paid automatically.</p>}
        </Section>
      )}

      <Section icon={<Percent size={15} />} title="Discount">
        <div className="flex flex-wrap items-end gap-3">
          <Seg
            name="Discount type"
            value={dtype}
            onChange={setDtype}
            options={[
              { value: "percent", label: "% off" },
              { value: "amount", label: "$ off" },
            ]}
          />
          {dtype === "percent" ? (
            <div className="flex items-center gap-2">
              <label htmlFor="cr-pct" className="sr-only">
                Percent off
              </label>
              <div className="relative">
                <input id="cr-pct" inputMode="decimal" className={cn(inputCls, "w-24 pr-8")} value={percent} onChange={(e) => setPercent(e.target.value.replace(/[^0-9.]/g, "").slice(0, 5))} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[14px] text-slate-ink">%</span>
              </div>
              <div className="hidden flex-wrap gap-1 sm:flex">
                {PRESETS.map((p) => (
                  <button key={p} type="button" onClick={() => setPercent(String(p))} className={cn("h-8 rounded-lg px-2.5 text-[12.5px] font-semibold", Number(percent) === p ? "bg-navy/10 text-navy" : "text-slate-ink hover:bg-light")}>
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="relative">
              <label htmlFor="cr-amt" className="sr-only">
                Dollars off
              </label>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-slate-ink">$</span>
              <input id="cr-amt" inputMode="decimal" className={cn(inputCls, "w-28 pl-7 pr-12")} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 7))} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] font-semibold text-slate-ink">CAD</span>
            </div>
          )}
        </div>

        <div>
          <p className={label}>Plans</p>
          <div className="mt-1.5">
            <Seg
              name="Plans"
              value={applies}
              onChange={setApplies}
              options={[
                { value: "both", label: "Premium + Pro" },
                { value: "premium", label: "Premium only" },
                { value: "pro", label: "Pro only" },
              ]}
            />
          </div>
        </div>

        <div>
          <p className={label}>How long the discount lasts</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Seg
              name="Duration"
              value={duration}
              onChange={setDuration}
              options={[
                { value: "once", label: "First payment" },
                { value: "repeating", label: "Several months" },
                { value: "forever", label: "Every payment" },
              ]}
            />
            {duration === "repeating" && (
              <label className="flex items-center gap-2 text-[13.5px] text-navy">
                <input aria-label="Number of months" inputMode="numeric" className={cn(inputCls, "w-20")} value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                months
              </label>
            )}
          </div>
        </div>
        {fieldErr(codeErr === "bad_discount" || codeErr === "bad_duration" ? codeErr : null)}
      </Section>

      <Section icon={<Tag size={15} />} title="Promo code">
        <div className="grid gap-3.5 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="cr-code" className={label}>
              Code people type at checkout
            </label>
            <input
              id="cr-code"
              className={cn(inputCls, "mt-1.5 w-full font-mono uppercase tracking-wider")}
              value={code}
              onChange={(e) => {
                setCodeEdited(true);
                setCode(cleanCode(e.target.value));
              }}
              autoComplete="off"
              spellCheck={false}
              data-testid="code-input"
            />
            {fieldErr(codeErr === "bad_code" ? codeErr : null) ?? <p className={hint}>Capital letters and numbers. Suggested from the name and discount.</p>}
          </div>
          <div>
            <label htmlFor="cr-limit" className={label}>
              Use limit <span className="font-normal text-slate-ink">(optional)</span>
            </label>
            <input id="cr-limit" inputMode="numeric" className={cn(inputCls, "mt-1.5 w-full sm:w-36")} value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="No limit" />
          </div>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-navy/10 bg-white p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#002654]" checked={firstOnly} onChange={(e) => setFirstOnly(e.target.checked)} />
          <span className="text-[13.5px] text-navy">
            New subscribers only
            <span className="block text-[12.5px] text-slate-ink">People who already paid Parlé 7 before can&apos;t use it (recommended).</span>
          </span>
        </label>
      </Section>

      <Section icon={<CalendarClock size={15} />} title="Timeline">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="cr-start" className={label}>
              Starts
            </label>
            <input id="cr-start" type="date" className={cn(inputCls, "mt-1.5 w-full")} value={start} onChange={(e) => setStart(e.target.value)} />
            <p className={hint}>Empty = works right away.</p>
          </div>
          <div>
            <label htmlFor="cr-end" className={label}>
              Ends
            </label>
            <input id="cr-end" type="date" className={cn(inputCls, "mt-1.5 w-full")} value={end} onChange={(e) => setEnd(e.target.value)} />
            {fieldErr(codeErr === "bad_dates" || codeErr === "bad_limit" ? codeErr : null) ?? <p className={hint}>Empty = no end date. Ends at 23:59 that day.</p>}
          </div>
        </div>
      </Section>

      <div className="rounded-2xl border border-navy/[0.08] bg-light/70 p-4" data-testid="offer-preview">
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-ink">
          <Sparkles size={13} /> What learners see
        </p>
        <p className="mt-1.5 text-[15px] font-semibold text-navy">
          {name || "The creator"} gave you {offerSentence(preview)}.
        </p>
        {value > 0 && (
          <p className="mt-1 text-[13px] text-slate-ink">
            Example: {example.plan} monthly ${example.base} → <span className="font-semibold text-navy">${example.pay.toFixed(2).replace(/\.00$/, "")}</span>
            {duration === "once" ? " on the first payment" : duration === "repeating" ? ` for ${Number(months) || 1} month${Number(months) === 1 ? "" : "s"}` : " every month"}.
          </p>
        )}
      </div>

      {err && (
        <p className="rounded-xl bg-maple/10 px-3.5 py-2.5 text-[13.5px] font-medium text-maple" role="alert" data-testid="form-error">
          {errorText(err)}
          {savedId && " The creator is saved; fix the code details and press the button again."}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-navy/[0.06] pt-4 sm:flex-row sm:justify-end">
        <button type="button" className={btnGhost} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={busy} data-testid="save-creator">
          {busy ? (
            <>
              <Spinner /> Creating the code in Stripe…
            </>
          ) : mode === "create" && !savedId ? (
            "Save and create link"
          ) : (
            "Create code"
          )}
        </button>
      </div>
    </form>
  );
}

/** Commission as the database wants it: percent, or cents per paying learner, or nothing. */
export function commissionFields(type: "none" | CommissionType, value: string) {
  const n = Number(value);
  if (type === "percent") return { commission_type: "percent" as const, commission_percent: n, commission_flat_cents: null };
  if (type === "flat") return { commission_type: "flat" as const, commission_percent: null, commission_flat_cents: Math.round(n * 100) };
  return { commission_type: null, commission_percent: null, commission_flat_cents: null };
}
export function commissionOk(type: "none" | CommissionType, value: string) {
  if (type === "none") return true;
  const n = Number(value);
  if (value.trim() === "" || !Number.isFinite(n) || n < 0) return false;
  return type === "percent" ? n <= 100 : n <= 1000;
}

/** None / % of what their learners pay / $ per paying learner. */
export function CommissionInput({ type, value, onType, onValue }: { type: "none" | CommissionType; value: string; onType: (t: "none" | CommissionType) => void; onValue: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Seg
        name="Commission"
        value={type}
        onChange={onType}
        options={[
          { value: "none", label: "None" },
          { value: "percent", label: "% of sales" },
          { value: "flat", label: "$ per paying learner" },
        ]}
      />
      {type !== "none" && (
        <div className="relative">
          {type === "flat" && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-slate-ink">$</span>}
          <input
            aria-label={type === "percent" ? "Commission percent" : "Commission per paying learner, in CAD"}
            inputMode="decimal"
            className={cn(inputCls, "w-28", type === "flat" ? "pl-7 pr-12" : "pr-8")}
            value={value}
            onChange={(e) => onValue(e.target.value.replace(/[^0-9.]/g, "").slice(0, 7))}
            placeholder={type === "percent" ? "20" : "10"}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] font-semibold text-slate-ink">{type === "percent" ? "%" : "CAD"}</span>
        </div>
      )}
    </div>
  );
}
