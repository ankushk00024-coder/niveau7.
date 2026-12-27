"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Copy, Download, Eye, LayoutDashboard, Mail, Pause, Pencil, Play, Plus, Power, Square, Users } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Dialog, Empty, ErrorBox, Segmented, Skeleton, btnDanger, btnGhost, btnPrimary, inputCls, useToast } from "@/components/admin/control/ui";
import { BarList, CHART, LineChart } from "@/components/admin/control/charts";
import { CommissionInput, CreatorForm, commissionFields, commissionOk } from "@/components/admin/creators/CreatorForm";
import { CopyButton, LinkCard } from "@/components/admin/creators/LinkCard";
import { Avatar, StateBadge, offerLine } from "@/components/admin/creators/bits";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { fmtAgo, fmtDate, fmtMoney, fmtNum, planLabel, PLAN_LABEL } from "@/lib/admin/format";
import type { AdminCodeRow, AdminCreatorDetail } from "@/lib/admin/types";
import { commissionText, errorText, pct, SOURCES, type CommissionType } from "@/lib/referral/shared";
import { cn } from "@/lib/cn";

export default function CreatorPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Creator />
    </RequirePerm>
  );
}

const sourceLabel = (s: string) => (s === "direct" ? "Link without a platform" : (SOURCES.find((x) => x.id === s)?.label ?? s));

function Creator() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAdmin();
  const manage = can("premium.grant");
  const toast = useToast();
  const [d, setD] = useState<AdminCreatorDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState<AdminCodeRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [who, setWho] = useState<"all" | "paid" | "new">("all");

  const load = useCallback(() => {
    setErr(null);
    data.admin
      .creator(id)
      .then(setD)
      .catch((e: Error) => setErr(e.message));
  }, [id]);
  useEffect(() => load(), [load]);

  async function setStatus(c: AdminCodeRow, status: "active" | "paused" | "ended") {
    setBusy(c.id);
    try {
      await data.admin.setCodeStatus(c.id, status);
      toast(status === "ended" ? `${c.code} ended. It no longer works anywhere.` : status === "paused" ? `${c.code} paused.` : `${c.code} is working again.`);
      load();
    } catch (e) {
      toast(errorText((e as Error).message), "error");
    } finally {
      setBusy(null);
      setConfirmEnd(null);
    }
  }

  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!d)
    return (
      <div className="space-y-4">
        <Skeleton className="h-20" />
        <Skeleton className="h-52" />
        <Skeleton className="h-72" />
      </div>
    );

  const { creator: cr, stats: s } = d;
  const live = d.codes.find((c) => c.state === "active") ?? d.codes.find((c) => c.status !== "ended" && c.status !== "error") ?? null;
  const learners = d.learners.filter((l) => (who === "paid" ? l.paid_total > 0 : who === "new" ? l.new_account : true));

  function exportCsv() {
    downloadCsv(
      `parle7-creator-${cr.slug}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        d!.learners.map((l) => ({
          name: l.name,
          email: l.email,
          joined: l.joined_at.slice(0, 10),
          via: l.via === "code" ? "typed code" : "link",
          platform: l.source ?? "",
          new_account: l.new_account ? "yes" : "no",
          code: l.code ?? "",
          plan: l.plan_id ? planLabel(l.plan_id) : (PLAN_LABEL[l.plan_status ?? ""] ?? l.plan_status ?? ""),
          paid_cad: (l.paid_total / 100).toFixed(2),
          discount_cad: (l.discount / 100).toFixed(2),
          first_payment: l.first_paid_at?.slice(0, 10) ?? "",
        })),
      ),
    );
  }

  const funnel = [
    { label: "Clicks", value: s.clicks, sub: `${fmtNum(s.visitors)} people` },
    { label: "Sign-ups", value: s.signups, sub: `${pct(s.signups, s.visitors)} of people` },
    { label: "Paying", value: s.paid, sub: `${pct(s.paid, s.joined)} of joined` },
  ];

  return (
    <div className="space-y-6" data-testid="admin-creator">
      <Link href="/admin/creators" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> All creators
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={cr.name} size={56} />
          <div className="min-w-0">
            <h1 className="truncate text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">{cr.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[13.5px] text-slate-ink">
              {cr.handle && <span className="font-medium text-navy">{cr.handle}</span>}
              {cr.status === "active" ? <Badge tone="mint">Active</Badge> : cr.status === "paused" ? <Badge tone="gold">Paused</Badge> : <Badge tone="slate">Archived</Badge>}
              <span>Added {fmtDate(cr.created_at)}</span>
              <span>· Last activity {fmtAgo(s.last_activity)}</span>
            </div>
          </div>
        </div>
        {manage && (
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={() => setEditOpen(true)} data-testid="edit-creator">
              <Pencil size={15} /> Edit
            </button>
            {cr.status !== "archived" && (
              <button type="button" className={btnPrimary} onClick={() => setAddOpen(true)} data-testid="add-code">
                <Plus size={16} /> New code
              </button>
            )}
          </div>
        )}
      </div>

      {cr.bio && <p className="max-w-3xl text-[14.5px] leading-relaxed text-navy">{cr.bio}</p>}

      <LinkCard slug={cr.slug} code={live?.code} />

      <PortalCard creator={cr} commission={d.commission} manage={manage} onChanged={load} onEdit={() => setEditOpen(true)} />

      {/* funnel */}
      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <p className="text-[13px] font-semibold text-slate-ink">From click to payment</p>
          <ol className="mt-3 grid grid-cols-3 gap-2" data-testid="creator-funnel">
            {funnel.map((f, i) => (
              <li key={f.label} className="relative">
                <div className="rounded-xl bg-light px-3 py-3">
                  <p className="text-[12.5px] font-medium text-slate-ink">{f.label}</p>
                  <p className="mt-1 text-[1.6rem] font-semibold leading-none tabular-nums text-navy">{fmtNum(f.value)}</p>
                  <p className="mt-1 text-[12px] text-slate-ink">{f.sub}</p>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy/[0.06]">
                  <div className="h-full rounded-full bg-navy-600" style={{ width: `${funnel[0].value ? Math.max(3, (f.value / Math.max(1, funnel[0].value)) * 100) : i === 0 ? 0 : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[12.5px] text-slate-ink">
            {s.joined - s.signups > 0 ? `${fmtNum(s.joined - s.signups)} existing learner${s.joined - s.signups === 1 ? "" : "s"} also came through this creator. ` : ""}
            Click to paying: <span className="font-semibold text-navy">{pct(s.paid, s.visitors)}</span>
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Mini label="Revenue" value={fmtMoney(s.revenue)} sub="after refunds" tone="text-emerald-800" />
          <Mini label="Discount given" value={fmtMoney(s.discount_given)} sub={`${fmtNum(s.code_uses)} checkout${s.code_uses === 1 ? "" : "s"} with a code`} />
          <Mini label="Average per payer" value={s.paid ? fmtMoney(Math.round(s.revenue / s.paid)) : "—"} />
          <Mini label="Joined in total" value={fmtNum(s.joined)} sub="new + existing" />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHead title="Last 30 days" sub="Clicks on the link, new sign-ups and payments with the code, per day." />
          <div className="p-4">
            <LineChart
              data={d.daily}
              height={240}
              testId="creator-chart"
              series={[
                { key: "clicks", label: "Clicks", color: CHART.blue },
                { key: "signups", label: "Sign-ups", color: CHART.teal },
                { key: "paid", label: "Payments", color: CHART.red },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHead title="Where clicks come from" sub="From the ?s= part of the link." />
          <div className="p-5">
            <BarList rows={d.sources.map((x) => ({ label: sourceLabel(x.source), value: x.clicks, sub: pct(x.clicks, s.clicks) }))} empty="No clicks yet. Share the link to start counting." testId="creator-sources" />
          </div>
        </Card>
      </div>

      {/* codes */}
      <Card className="overflow-hidden">
        <CardHead title="Promo codes" sub="Codes work in Stripe checkout. To change a discount, end the code and create a new one." />
        {d.codes.length === 0 ? (
          <Empty title="No code yet" sub="Create one with “New code”." />
        ) : (
          <ul className="divide-y divide-navy/[0.06]" data-testid="creator-codes">
            {d.codes.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-navy/[0.06] px-2 py-0.5 font-mono text-[15px] font-semibold tracking-wide text-navy">{c.code}</span>
                    <StateBadge state={c.state} />
                    {c.livemode === false && <Badge tone="slate">Test mode</Badge>}
                    {c.first_time_only && <Badge tone="navy">New subscribers only</Badge>}
                  </div>
                  <p className="mt-1.5 text-[13.5px] text-navy">{offerLine(c)}</p>
                  <p className="mt-0.5 text-[12.5px] text-slate-ink">
                    {fmtNum(c.uses)} use{c.uses === 1 ? "" : "s"}
                    {c.max_redemptions ? ` of ${fmtNum(c.max_redemptions)}` : ""} · {fmtMoney(c.discount_given)} discount given · {new Date(c.starts_at) > new Date() ? `starts ${fmtDate(c.starts_at)}` : `since ${fmtDate(c.starts_at)}`}
                    {c.expires_at ? ` · ends ${fmtDate(c.expires_at)}` : " · no end date"}
                  </p>
                  {c.max_redemptions ? (
                    <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-navy/[0.06]">
                      <div className="h-full rounded-full bg-navy-600" style={{ width: `${Math.min(100, (c.uses / c.max_redemptions) * 100)}%` }} />
                    </div>
                  ) : null}
                  {c.status === "error" && c.last_error && <p className="mt-1 text-[12.5px] text-maple">Stripe said: {c.last_error}</p>}
                </div>
                {manage && !["ended", "error", "pending"].includes(c.status) && (
                  <div className="flex shrink-0 gap-2">
                    {c.status === "paused" ? (
                      <button type="button" className={btnGhost} disabled={busy === c.id} onClick={() => setStatus(c, "active")}>
                        <Play size={14} /> Resume
                      </button>
                    ) : (
                      <button type="button" className={btnGhost} disabled={busy === c.id} onClick={() => setStatus(c, "paused")} data-testid="pause-code">
                        <Pause size={14} /> Pause
                      </button>
                    )}
                    <button type="button" className={cn(btnGhost, "text-maple hover:border-maple/40")} disabled={busy === c.id} onClick={() => setConfirmEnd(c)}>
                      <Square size={13} /> End
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* learners */}
      <Card className="overflow-hidden">
        <CardHead
          title={`People who joined (${fmtNum(d.learners.length)})`}
          sub="Everyone credited to this creator: through the link, or by typing the code at checkout."
          right={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                label="Show"
                value={who}
                onChange={setWho}
                options={[
                  { value: "all", label: "All" },
                  { value: "paid", label: "Paying" },
                  { value: "new", label: "New accounts" },
                ]}
              />
              <button type="button" className={btnGhost} onClick={exportCsv} disabled={!d.learners.length}>
                <Download size={15} /> CSV
              </button>
            </div>
          }
        />
        {learners.length === 0 ? (
          <Empty icon={<Users size={20} />} title={d.learners.length ? "Nobody in this view" : "Nobody has joined yet"} sub={d.learners.length ? undefined : "People appear here as soon as they sign in after opening the link."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]" data-testid="creator-learners">
              <thead className="bg-light/60 text-[12px] font-semibold text-slate-ink">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Learner</th>
                  <th className="px-3 py-2.5 font-semibold">Joined</th>
                  <th className="px-3 py-2.5 font-semibold">How</th>
                  <th className="px-3 py-2.5 font-semibold">Plan bought</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Paid</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Discount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy/[0.06]">
                {learners.map((l) => (
                  <tr key={l.user_id} className="hover:bg-light/50">
                    <td className="px-5 py-3">
                      <Link href={`/admin/users/${l.user_id}`} className="font-semibold text-navy hover:underline">
                        {l.name || l.email?.split("@")[0] || "Learner"}
                      </Link>
                      <div className="text-[12.5px] text-slate-ink">{l.email ?? "—"}</div>
                    </td>
                    <td className="px-3 py-3 text-navy">
                      {fmtDate(l.joined_at)}
                      <div className="text-[12px] text-slate-ink">{l.new_account ? "New account" : `Already a learner since ${fmtDate(l.account_created)}`}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-navy">{l.via === "code" ? "Typed the code" : "Opened the link"}</span>
                      {l.source && <div className="text-[12px] text-slate-ink">{sourceLabel(l.source)}</div>}
                    </td>
                    <td className="px-3 py-3">
                      {l.plan_id ? (
                        <>
                          <span className="font-medium text-navy">{planLabel(l.plan_id)}</span>
                          <div className="text-[12px] text-slate-ink">
                            {l.subscription_status === "active" || l.subscription_status === "trialing" ? "Active" : l.subscription_status ?? ""}
                            {l.first_paid_at ? ` · since ${fmtDate(l.first_paid_at)}` : ""}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-ink">{PLAN_LABEL[l.plan_status ?? ""] ?? "Free"}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-navy">{l.paid_total ? fmtMoney(l.paid_total) : "—"}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-ink">{l.discount ? fmtMoney(l.discount) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {(cr.email || cr.notes) && (
        <Card className="p-5 text-[13.5px]">
          <p className="font-semibold text-navy">Staff notes</p>
          {cr.email && <p className="mt-1 text-slate-ink">E-mail: {cr.email}</p>}
          {cr.notes && <p className="mt-1 whitespace-pre-wrap text-slate-ink">{cr.notes}</p>}
        </Card>
      )}

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title={`New code for ${cr.name}`} wide>
        {addOpen && (
          <CreatorForm
            mode="code"
            creator={{ id: cr.id, name: cr.handle || cr.name }}
            onCancel={() => setAddOpen(false)}
            onDone={() => {
              setAddOpen(false);
              toast("Code created and live in Stripe.");
              load();
            }}
          />
        )}
      </Dialog>

      <Dialog open={!!confirmEnd} onClose={() => setConfirmEnd(null)} title={`End ${confirmEnd?.code ?? ""}?`}>
        <p className="text-[14px] text-navy">The code stops working at checkout straight away, also for people who came through the link. This can&apos;t be undone; you can create a new code later.</p>
        <p className="mt-2 text-[13px] text-slate-ink">People who already used it keep their discount for the time it promised.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setConfirmEnd(null)}>
            Keep it
          </button>
          <button type="button" className={btnDanger} disabled={!!busy} onClick={() => confirmEnd && setStatus(confirmEnd, "ended")}>
            End code
          </button>
        </div>
      </Dialog>

      <EditDialog open={editOpen} onClose={() => setEditOpen(false)} creator={cr} onSaved={load} />
    </div>
  );
}

function Mini({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-navy/[0.07] bg-white px-4 py-3.5">
      <p className="text-[12.5px] font-medium text-slate-ink">{label}</p>
      <p className={cn("mt-1 text-[1.35rem] font-semibold tabular-nums text-navy", tone)}>{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-slate-ink">{sub}</p>}
    </div>
  );
}

function EditDialog({ open, onClose, creator, onSaved }: { open: boolean; onClose: () => void; creator: AdminCreatorDetail["creator"]; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState(creator);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ctype, setCtype] = useState<"none" | CommissionType>("none");
  const [cvalue, setCvalue] = useState("");
  useEffect(() => {
    if (open) {
      setF(creator);
      setErr(null);
      setCtype(creator.commission_type ?? "none");
      setCvalue(
        creator.commission_type === "percent" ? String(creator.commission_percent ?? "") : creator.commission_type === "flat" ? String((creator.commission_flat_cents ?? 0) / 100) : "",
      );
    }
  }, [open, creator]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save() {
    if (!commissionOk(ctype, cvalue)) {
      setErr("bad_commission");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await data.admin.saveCreator({ id: f.id, name: f.name, slug: f.slug, bio: f.bio, handle: f.handle, email: f.email, notes: f.notes, status: f.status, ...commissionFields(ctype, cvalue) });
      toast("Creator saved.");
      onSaved();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const row = "grid gap-1.5";
  const lab = "text-[13px] font-semibold text-navy";
  return (
    <Dialog open={open} onClose={onClose} title="Edit creator">
      <form
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className={row}>
          <span className={lab}>Name</span>
          <input className={inputCls} value={f.name} onChange={set("name")} maxLength={80} required />
        </label>
        <label className={row}>
          <span className={lab}>Social handle</span>
          <input className={inputCls} value={f.handle ?? ""} onChange={set("handle")} maxLength={60} />
        </label>
        <label className={row}>
          <span className={lab}>About the creator</span>
          <textarea className={cn(inputCls, "h-auto min-h-[76px] py-2.5")} value={f.bio ?? ""} onChange={set("bio")} maxLength={600} />
        </label>
        <label className={row}>
          <span className={lab}>E-mail</span>
          <input type="email" className={inputCls} value={f.email ?? ""} onChange={set("email")} maxLength={120} />
        </label>
        <div className={row}>
          <span className={lab}>Commission</span>
          <CommissionInput type={ctype} value={cvalue} onType={setCtype} onValue={setCvalue} />
          <p className="text-[12.5px] text-slate-ink">Shown on the creator&apos;s dashboard. Nothing is paid automatically.</p>
        </div>
        <label className={row}>
          <span className={lab}>Private notes</span>
          <input className={inputCls} value={f.notes ?? ""} onChange={set("notes")} maxLength={300} />
        </label>
        <div className={row}>
          <span className={lab}>Status</span>
          <Segmented
            label="Status"
            value={f.status}
            onChange={(v) => setF({ ...f, status: v })}
            options={[
              { value: "active", label: "Active" },
              { value: "paused", label: "Paused" },
              { value: "archived", label: "Archived" },
            ]}
          />
          <p className="text-[12.5px] text-slate-ink">Paused or archived: the link stops counting clicks and shows no offer. Pause the code too if it shouldn&apos;t work at checkout.</p>
        </div>
        <p className="text-[12.5px] text-slate-ink">Link name: parle7.com/r/{f.slug} (fixed).</p>
        {err && (
          <p className="rounded-xl bg-maple/10 px-3.5 py-2.5 text-[13.5px] font-medium text-maple" role="alert">
            {errorText(err)}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary} disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * The creator's own dashboard: a private link staff send by e-mail when they choose (never automatically). It shows only this
 * creator's numbers and commission. A new link replaces the old one; "Switch off" closes it.
 */
function PortalCard({
  creator: cr,
  commission,
  manage,
  onChanged,
  onEdit,
}: {
  creator: AdminCreatorDetail["creator"];
  commission: number | null;
  manage: boolean;
  onChanged: () => void;
  onEdit: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<null | "send" | "link" | "off">(null);
  const [confirm, setConfirm] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const rate = commissionText({ type: cr.commission_type ?? null, percent: cr.commission_percent ?? null, flat_cents: cr.commission_flat_cents ?? null });

  async function run(kind: "send" | "link" | "off") {
    setBusy(kind);
    setErr(null);
    setLink(null);
    try {
      if (kind === "send") {
        const r = await data.admin.portalSend(cr.id, cr.email ?? "", rate);
        toast(`Dashboard link sent to ${r.sent_to}.`);
      } else if (kind === "link") {
        const r = await data.admin.portalLink(cr.id);
        setLink(r.link);
        toast("New dashboard link made. The old one no longer works.");
      } else {
        await data.admin.portalRevoke(cr.id);
        toast("Dashboard switched off. The link no longer opens.");
      }
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
      setConfirm(false);
    }
  }

  return (
    <Card className="overflow-hidden" data-testid="creator-portal">
      <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-white">
            <LayoutDashboard size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-navy">Creator dashboard</h2>
              {cr.portal_active ? <Badge tone="mint">Link active</Badge> : <Badge tone="slate">Not shared</Badge>}
            </div>
            <p className="mt-0.5 text-[13.5px] text-slate-ink">
              A private page where {cr.name.split(" ")[0]} sees only their own clicks, sign-ups, paying learners and total earnings. Never our revenue, no admin access, no other creators,
              no learner names or e-mails.
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-slate-ink">
              <span>
                E-mail: {cr.email ? <span className="font-medium text-navy">{cr.email}</span> : <span className="font-medium text-maple">not added</span>}
              </span>
              <span>Commission: <span className="font-medium text-navy">{rate ?? "not set"}</span>{commission != null && <> · earned {fmtMoney(commission)}</>}</span>
              {cr.portal_sent_at && <span>Last sent {fmtDate(cr.portal_sent_at, true)}{cr.portal_sent_to ? ` to ${cr.portal_sent_to}` : ""}</span>}
              {cr.portal_active && (
                <span className="inline-flex items-center gap-1">
                  <Eye size={13} /> {cr.portal_views ? `Opened ${fmtNum(cr.portal_views)} ${cr.portal_views === 1 ? "time" : "times"} · last ${fmtAgo(cr.portal_seen_at)}` : "Not opened yet"}
                </span>
              )}
            </div>
          </div>
        </div>
        {manage && cr.status !== "archived" && (
          <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
            {cr.email ? (
              <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => run("send")} data-testid="portal-send">
                <Mail size={16} /> {busy === "send" ? "Sending…" : cr.portal_active ? "Send a new link" : "Send dashboard link"}
              </button>
            ) : (
              <button type="button" className={btnPrimary} onClick={onEdit}>
                <Pencil size={15} /> Add e-mail
              </button>
            )}
            <button type="button" className={btnGhost} disabled={!!busy} onClick={() => run("link")} data-testid="portal-link">
              <Copy size={15} /> {busy === "link" ? "Making…" : "Get link"}
            </button>
            {cr.portal_active && (
              <button type="button" className={cn(btnGhost, "text-maple hover:border-maple/40")} disabled={!!busy} onClick={() => setConfirm(true)}>
                <Power size={15} /> Switch off
              </button>
            )}
          </div>
        )}
      </div>
      {(link || err) && (
        <div className="border-t border-navy/[0.06] bg-light/60 px-4 py-3 sm:px-5">
          {err && <p className="text-[13.5px] font-medium text-maple" role="alert">{errorText(err)}</p>}
          {link && (
            <div className="mt-1 flex items-center gap-2 rounded-xl border border-navy/10 bg-white py-1.5 pl-3 pr-1.5">
              <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-navy" data-testid="portal-link-url">{link}</span>
              <CopyButton text={link} />
            </div>
          )}
          {link && <p className="mt-1.5 text-[12.5px] text-slate-ink">Only share it with {cr.name.split(" ")[0]}: anyone with this link can see their dashboard. It replaces any link sent before.</p>}
        </div>
      )}
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Switch off the dashboard?">
        <p className="text-[14px] text-navy">The link stops working straight away. You can send a new one any time.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setConfirm(false)}>
            Keep it
          </button>
          <button type="button" className={btnDanger} disabled={!!busy} onClick={() => run("off")}>
            Switch off
          </button>
        </div>
      </Dialog>
    </Card>
  );
}
