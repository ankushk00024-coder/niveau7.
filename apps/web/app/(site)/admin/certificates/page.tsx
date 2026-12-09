"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BadgeCheck, FileText, Gift, ImageIcon, Loader2, ScanText, Settings2, Timer, XCircle } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { EXAM_NAME, l1Name, SKILLS4, VerificationPill } from "@/components/trust/bits";
import type { Certificate, ResultPair, TrustSettings } from "@/lib/types";
import { cn } from "@/lib/cn";

const SHORT = { listening: "CO", reading: "CE", writing: "EE", speaking: "EO" } as const;

export default function CertificatesAdminPage() {
  const [list, setList] = useState<Certificate[] | null>(null);
  const [pairs, setPairs] = useState<ResultPair[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [settings, setSettings] = useState<TrustSettings | null>(null);
  const [saved, setSaved] = useState(false);

  async function load() {
    const [l, p, s] = await Promise.all([data.listCertificateQueue(), data.listResultPairs(), data.getTrustSettings()]);
    setList(l);
    setPairs(p);
    setSettings(s);
    setSel((cur) => cur ?? l.find((c) => c.verification === "self_reported")?.id ?? l[0]?.id ?? null);
  }
  useEffect(() => {
    void load();
  }, []);

  const c = list?.find((x) => x.id === sel) ?? null;
  useEffect(() => {
    let url: string | null = null;
    setFileUrl(null);
    setReason("");
    if (c?.file_path)
      data.getCertificateFile(c.id).then((b) => {
        if (b) setFileUrl((url = URL.createObjectURL(b)));
      });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [c?.id, c?.file_path]);

  async function decide(decision: "document_checked" | "rejected") {
    if (!c) return;
    setBusy(decision);
    await data.verifyCertificate(c.id, decision, reason);
    await load();
    setBusy(null);
  }
  async function saveSettings(p: Partial<TrustSettings>) {
    setSettings(await data.saveTrustSettings(p));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const pending = list?.filter((x) => x.verification === "self_reported") ?? [];
  const verified = list?.filter((x) => x.verification === "document_checked") ?? [];
  const times = (list ?? []).map((x) => x.upload_ms).filter((x): x is number => x != null);
  const median = times.length ? [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)] / 1000 : null;

  return (
    <div>
      <PageHead title="Certificates" sub="Verification queue for uploaded TEF/TCF results. Verified certificates feed the Results Loop, Calibrator v2 and the public accuracy report; the reward is applied on verification." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="To check" value={list ? pending.length : "—"} tone="gold" i={0} />
        <Kpi label="Verified" value={list ? verified.length : "—"} tone="mint" i={1} />
        <Kpi label="Linked predictions" value={pairs.filter((p) => p.predicted != null).length} hint="(prediction, actual) pairs" tone="teal" i={2} />
        <Kpi label="Median upload" value={median != null ? `${Math.floor(median / 60)}:${String(Math.round(median % 60)).padStart(2, "0")}` : "—"} hint="target < 2:00" i={3} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        <aside className="h-fit space-y-1 rounded-[22px] border border-navy/[0.06] bg-white p-2" data-testid="cert-queue">
          {!list && <div className="h-40 animate-pulse rounded-xl bg-light" />}
          {list?.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-slate-ink">No certificates yet. They appear here when learners upload results in the app.</p>}
          {list?.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={cn("w-full rounded-xl px-3 py-2.5 text-left transition", sel === x.id ? "bg-navy text-white" : "hover:bg-light")}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-medium">{EXAM_NAME[x.exam]}</span>
                <VerificationPill v={x.verification} className={sel === x.id ? "bg-white/15 text-white" : ""} />
              </div>
              <div className={cn("mt-0.5 text-[11.5px]", sel === x.id ? "text-white/60" : "text-slate-ink")}>
                {x.test_date} · {x.file_path ? "document" : "no document"} · {l1Name(x.l1) ?? "L1 —"}
              </div>
            </button>
          ))}
        </aside>

        <div className="min-w-0 space-y-4">
          <AnimatePresence mode="wait">
            {c && (
              <motion.section key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-4 rounded-[22px] border border-navy/[0.06] bg-white p-5 lg:grid-cols-2" data-testid="cert-detail">
                <div className="min-h-[260px] overflow-hidden rounded-2xl bg-light">
                  {!c.file_path ? (
                    <div className="grid h-full min-h-[260px] place-items-center p-6 text-center text-[13px] text-slate-ink">
                      <div>
                        <FileText className="mx-auto opacity-40" />
                        <p className="mt-2">Self-reported without a document — can’t be verified.</p>
                      </div>
                    </div>
                  ) : !fileUrl ? (
                    <div className="grid h-full min-h-[260px] place-items-center text-[13px] text-slate-ink">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin" /> Loading document…
                      </span>
                    </div>
                  ) : c.file_type === "application/pdf" ? (
                    <object data={fileUrl} type="application/pdf" className="h-[420px] w-full" aria-label="certificate document">
                      <a href={fileUrl} target="_blank" rel="noreferrer" className="block p-6 text-teal">
                        Open PDF
                      </a>
                    </object>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fileUrl} alt="certificate document" className="h-full max-h-[480px] w-full object-contain" />
                  )}
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
                      {c.file_type === "application/pdf" ? <FileText size={13} /> : <ImageIcon size={13} />} {c.file_name ?? "no file"}
                    </div>
                    <h2 className="mt-1 text-xl font-semibold text-navy">
                      {EXAM_NAME[c.exam]} · {c.test_date}
                    </h2>
                  </div>
                  <table className="w-full text-[13px]" data-keep-table>
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                        <th className="pb-1.5 font-medium">Skill</th>
                        <th className="pb-1.5 font-medium">Raw (as printed)</th>
                        <th className="pb-1.5 font-medium">NCLC</th>
                        <th className="pb-1.5 font-medium">Predicted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SKILLS4.filter((s) => c.nclc[s] != null).map((s) => {
                        const p = pairs.find((x) => x.certificate_id === c.id && x.skill === s);
                        return (
                          <tr key={s} className="border-t border-navy/[0.05]">
                            <td className="py-2 font-medium text-navy">{SHORT[s]}</td>
                            <td className="py-2 font-mono">{c.raw_scores[s]}</td>
                            <td className="py-2 font-mono font-semibold text-navy">{c.nclc[s]}</td>
                            <td className="py-2 font-mono text-slate-ink">{p?.predicted != null ? `${p.predicted.toFixed(1)} (±${p.abs_err!.toFixed(1)})` : "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="flex flex-wrap gap-2 text-[11.5px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1 text-slate-ink">
                      <ScanText size={12} /> {c.prefill_fields} field(s) prefilled — learner confirmed
                    </span>
                    {c.upload_ms != null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1 text-slate-ink">
                        <Timer size={12} /> {Math.round(c.upload_ms / 1000)} s
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1 text-slate-ink">
                      <Gift size={12} /> {c.reward_choice === "donation" ? "donation" : c.reward_choice === "free_month" ? "free month" : "none"} · {c.reward_status}
                    </span>
                    {c.consent_research && <span className="rounded-full bg-teal/10 px-2.5 py-1 text-teal">research consent</span>}
                    {c.wall_opt_in && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-[#7a5300]">Results Wall</span>}
                  </div>
                  {c.verification === "self_reported" ? (
                    <div className="space-y-2 rounded-2xl bg-light/60 p-3.5">
                      <p className="text-[12.5px] text-slate-ink">Check the name, exam, date and each score against the document. Use the TEF “ancien score” column.</p>
                      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required to reject) — shown to the learner" aria-label="reject reason" className="h-10 w-full rounded-xl border border-navy/10 bg-white px-3 text-[13px] outline-none focus:border-teal" />
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => decide("document_checked")} disabled={busy != null || !c.file_path} className="inline-flex h-10 items-center gap-2 rounded-xl bg-mint px-4 text-[13px] font-semibold text-white disabled:opacity-35" data-testid="verify">
                          {busy === "document_checked" ? <Loader2 size={14} className="animate-spin" /> : <BadgeCheck size={14} />} Verify & apply reward
                        </button>
                        <button onClick={() => decide("rejected")} disabled={busy != null || !reason.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-maple/30 px-4 text-[13px] font-semibold text-maple disabled:opacity-35">
                          {busy === "rejected" ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />} Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-light/60 px-3.5 py-2.5 text-[12.5px] text-slate-ink">
                      {c.verification === "document_checked" ? "Verified" : "Rejected"} by {c.verified_by} · {c.verified_at?.slice(0, 16).replace("T", " ")}
                      {c.reward_note && <span className="block text-navy">Reward: {c.reward_note}</span>}
                      {c.reject_reason && <span className="block text-maple">Reason: {c.reject_reason}</span>}
                    </p>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {settings && (
            <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="reward-settings">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
                <Settings2 size={16} /> Reward settings {saved && <span className="text-[12px] font-normal text-emerald-800">saved</span>}
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-[12.5px] text-slate-ink">
                  Reward
                  <select value={settings.reward} onChange={(e) => saveSettings({ reward: e.target.value as TrustSettings["reward"] })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2.5 text-[13.5px] text-navy">
                    <option value="choice">Learner chooses</option>
                    <option value="free_month">1 free month</option>
                    <option value="donation">Donation</option>
                  </select>
                </label>
                <label className="text-[12.5px] text-slate-ink">
                  Donation partner
                  <input defaultValue={settings.donation_partner} onBlur={(e) => e.target.value.trim() && saveSettings({ donation_partner: e.target.value.trim() })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2.5 text-[13.5px] text-navy" />
                </label>
                <label className="text-[12.5px] text-slate-ink">
                  Donation (CAD)
                  <input type="number" min={1} max={100} defaultValue={settings.donation_cents / 100} onBlur={(e) => Number(e.target.value) > 0 && saveSettings({ donation_cents: Math.round(Number(e.target.value) * 100) })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2.5 text-[13.5px] text-navy" />
                </label>
              </div>
              <p className="mt-2 text-[11.5px] text-slate-ink">Preview: rewards set the entitlement locally; donations are recorded, no money moves until payments are connected.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
