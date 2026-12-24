"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, CircleDashed, Copy, Database, HardDrive, KeyRound, Loader2, Lock, RefreshCw, Search, ShieldCheck, Sparkles } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { backendMode, data, type BackendStatus } from "@/lib/data";
import { SUPABASE_URL } from "@/lib/supabase/client";
import { cn } from "@/lib/cn";

const PROD = "https://niveau7-eight.vercel.app";

function CopyField({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-ink">{label}</div>
      <div className="flex items-center gap-2 rounded-xl border border-navy/10 bg-light/60 py-1.5 pl-3 pr-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-navy" title={value}>
          {value}
        </code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setDone(true);
              setTimeout(() => setDone(false), 1400);
            } catch {}
          }}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-[12px] font-medium text-navy shadow-sm ring-1 ring-navy/10 transition hover:bg-navy hover:text-white"
          aria-label={`Copy ${label}`}
        >
          {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-4 rounded-2xl bg-light/50 p-4">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-[13px] font-semibold text-white">{n}</span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="font-medium text-navy">{title}</div>
        {children}
      </div>
    </li>
  );
}

export default function BackendPage() {
  const [st, setSt] = useState<BackendStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState(PROD);
  const [ai, setAi] = useState<{ configured: boolean; provider: string | null; models: string[]; speech: boolean } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setSt(await data.getBackendStatus());
    } catch (e) {
      setSt({ connected: backendMode === "supabase", project_ref: null, report: null, error: e instanceof Error ? e.message : "error" });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
    void data.getAiStatus().then(setAi);
  }, []);

  const r = st?.report ?? null;
  const tables = useMemo(() => (r?.tables ?? []).filter((t) => t.name.includes(q.trim().toLowerCase())), [r, q]);
  const rlsOn = r ? r.tables.filter((t) => t.rls).length : 0;
  const policies = r ? r.tables.reduce((a, t) => a + t.policies, 0) : 0;
  const supaUrl = SUPABASE_URL || "https://<project-ref>.supabase.co";
  const callback = `${supaUrl}/auth/v1/callback`;
  const origins = Array.from(new Set([PROD, origin, "http://localhost:3000"]));

  return (
    <div>
      <PageHead
        title="Backend"
        sub="Live status of the Supabase project behind Parlé 7, plus the exact values to paste when switching on Google sign-in."
        right={
          <button onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-navy ring-1 ring-navy/10 transition hover:bg-light">
            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Data source" value={backendMode === "supabase" ? "Supabase" : "Mock"} hint={st?.project_ref ?? (backendMode === "mock" ? "env vars not set" : "")} tone={backendMode === "supabase" ? "mint" : "gold"} i={0} />
        <Kpi label="Tables with RLS" value={r ? `${rlsOn}/${r.tables.length}` : "—"} tone={r && rlsOn === r.tables.length ? "teal" : "maple"} i={1} />
        <Kpi label="Policies" value={r ? policies : "—"} hint={r ? `Postgres ${r.postgres.split(" ")[0]}` : undefined} i={2} />
        <Kpi label="Accounts" value={r ? r.users : "—"} hint={r?.profiles_by_role ? Object.entries(r.profiles_by_role).map(([k, v]) => `${v} ${k}`).join(" · ") : undefined} tone="navy" i={3} />
      </div>

      {st?.error && (
        <div className="mb-5 rounded-2xl bg-maple/10 px-4 py-3 text-[14px] text-navy" role="alert">
          {st.error === "forbidden" ? "Connected, but the live report is staff-only — your account needs an editor, examiner or admin role." : `Couldn’t read the live report: ${st.error}`}
        </div>
      )}
      {backendMode === "mock" && (
        <div className="mb-5 rounded-2xl bg-gold/15 px-4 py-3 text-[14px] text-navy">
          This build runs on the in-browser mock. Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in Vercel to connect.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        {/* Google sign-in guide */}
        <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="google-guide">
          <h3 className="mb-1 flex items-center gap-2 font-semibold text-navy">
            <KeyRound size={16} /> Switch on Google sign-in
          </h3>
          <p className="mb-4 text-[13.5px] text-slate-ink">About 5 minutes. Keys go into Supabase only — never into chat, code or this page.</p>
          <ol className="space-y-3">
            <Step n={1} title="Google Cloud Console → APIs & Services → OAuth consent screen">
              <p className="text-[13.5px] text-slate-ink">
                Choose <b>External</b>, app name <b>Parlé 7</b>, your support email, and add <code className="font-mono">niveau7-eight.vercel.app</code> as an authorised domain. Scopes: <code className="font-mono">email</code>, <code className="font-mono">profile</code>, <code className="font-mono">openid</code>. Publish the app when you’re ready for everyone (while in “Testing”, only listed test users can sign in).
              </p>
            </Step>
            <Step n={2} title="Credentials → Create credentials → OAuth client ID → Web application">
              <p className="text-[13.5px] text-slate-ink">Paste these exactly:</p>
              <div className="grid gap-2">
                {origins.map((o, i) => (
                  <CopyField key={o} label={`Authorised JavaScript origin ${i + 1}`} value={o} />
                ))}
                <CopyField label="Authorised redirect URI" value={callback} />
              </div>
            </Step>
            <Step n={3} title="Supabase → Authentication → Sign In / Providers → Google">
              <p className="text-[13.5px] text-slate-ink">Turn Google on and paste the <b>Client ID</b> and <b>Client secret</b> Google just showed you. Save.</p>
            </Step>
            <Step n={4} title="Supabase → Authentication → URL Configuration">
              <div className="grid gap-2">
                <CopyField label="Site URL" value={PROD} />
                <CopyField label="Redirect URL 1" value={`${PROD}/**`} />
                <CopyField label="Redirect URL 2" value="http://localhost:3000/**" />
              </div>
            </Step>
            <Step n={5} title="Supabase → Authentication → Emails → Magic Link (optional but recommended)">
              <p className="text-[13.5px] text-slate-ink">
                Add the 6-digit code to the email so people can type it on their phone: put <code className="font-mono">{"{{ .Token }}"}</code> in the template body, and keep the email OTP length at 8 (the sign-in screen reads the length from /api/auth/email-code). Built-in email is rate-limited — connect Resend SMTP before launch.
              </p>
            </Step>
          </ol>
        </section>

        <div className="space-y-5">
          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
              <ShieldCheck size={16} /> Connection
            </h3>
            <div className="grid gap-2">
              <CopyField label="Project URL" value={supaUrl} />
              <CopyField label="Auth callback" value={callback} />
            </div>
            <ul className="mt-4 space-y-1.5 text-[13.5px] text-navy">
              {[
                ["Email code + magic link", true],
                ["Google", null],
              ].map(([name, on]) => (
                <li key={String(name)} className="flex items-center gap-2">
                  {on ? <CheckCircle2 size={15} className="text-mint" /> : <CircleDashed size={15} className={on === null ? "text-gold" : "text-slate-ink"} />}
                  {name}
                  <span className="text-slate-ink">— {on ? "on" : on === null ? "waiting for the Google client (steps 1–4)" : "off"}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="ai-status">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
              <Sparkles size={16} /> AI (Model Gateway)
            </h3>
            {!ai ? (
              <div className="h-12 animate-pulse rounded-xl bg-light" />
            ) : ai.configured ? (
              <div className="space-y-2 text-[13.5px] text-navy">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-mint" /> On — {ai.provider === "google-gemini" ? "Google Gemini" : ai.provider}
                </div>
                <p className="text-[12.5px] text-slate-ink">Writing + speaking feedback and examiner replies. Busy models are skipped automatically, in this order:</p>
                <div className="flex flex-wrap gap-1.5">
                  {ai.models.map((m) => (
                    <span key={m} className="rounded-full bg-light px-2.5 py-0.5 font-mono text-[11.5px] text-navy">
                      {m}
                    </span>
                  ))}
                </div>
                <p className="text-[12px] text-slate-ink">Daily limit per learner: 20 writing · 20 speaking · 300 examiner turns. Without AI, rule-based preview scoring is used.</p>
                <div className="flex items-center gap-2 border-t border-navy/[0.06] pt-2">
                  {ai.speech ? <CheckCircle2 size={15} className="text-mint" /> : <CircleDashed size={15} className="text-gold" />}
                  Pronunciation by sound — {ai.speech ? "on. AI listener, Lingolix as backup" : "AI listener only (add LINGOLIX_API_KEY for the backup)"}
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-[13.5px] text-navy">
                <CircleDashed size={15} className="text-gold" /> Off — add GEMINI_API_KEY in Vercel (server-only) to switch it on.
              </p>
            )}
          </section>

          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
              <HardDrive size={16} /> Storage &amp; extensions
            </h3>
            {!r && <div className="h-24 animate-pulse rounded-xl bg-light" />}
            {r && (
              <>
                <div className="flex flex-wrap gap-2">
                  {(r.buckets ?? []).map((b) => (
                    <span key={b.id} className="inline-flex items-center gap-1.5 rounded-full bg-light px-3 py-1 text-[12.5px] text-navy">
                      {b.public ? null : <Lock size={11} aria-label="private" />}
                      {b.id} · {b.objects}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-slate-ink">{r.extensions.join(" · ")}</p>
              </>
            )}
          </section>
        </div>
      </div>

      <section className="mt-5 rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="tables">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-semibold text-navy">
            <Database size={16} /> Tables {r && <span className="text-slate-ink">({r.tables.length})</span>}
          </h3>
          <label className="flex h-10 w-full max-w-xs items-center gap-2 rounded-full bg-light px-4 text-sm">
            <Search size={14} className="text-slate-ink" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter tables" aria-label="Filter tables" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-ink" />
          </label>
        </div>
        {!r && !loading && <p className="text-[14px] text-slate-ink">No live report available.</p>}
        {!r && loading && <div className="h-40 animate-pulse rounded-xl bg-light" />}
        {r && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((t, i) => (
              <motion.div key={t.name} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 20) * 0.015 }} className="flex items-center gap-3 rounded-xl bg-light/50 px-3.5 py-2.5">
                <span className={cn("h-2 w-2 shrink-0 rounded-full", t.rls ? "bg-mint" : "bg-maple")} aria-label={t.rls ? "RLS on" : "RLS off"} />
                <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-navy">{t.name}</code>
                <span className="shrink-0 text-[12px] text-slate-ink">
                  {t.policies} pol · ~{t.rows} rows
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
