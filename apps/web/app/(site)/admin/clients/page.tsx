"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, ExternalLink, Globe, Loader2, Mail, Pencil, Plus, RefreshCw, SquarePen } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Dialog, Empty, ErrorBox, Skeleton, Stat, btnGhost, btnPrimary, useToast } from "@/components/admin/control/ui";
import { CHART, LineChart } from "@/components/admin/control/charts";
import { ClientForm, NumbersForm } from "@/components/admin/clients/ClientForm";
import { fmtAgo, fmtMoney, fmtNum } from "@/lib/admin/format";
import { change, clientError, pct, stale, type AdminClient, type AdminClientDetail } from "@/lib/clients/shared";
import { cn } from "@/lib/cn";

export default function ClientsPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Suspense>
        <Clients />
      </Suspense>
    </RequirePerm>
  );
}

const host = (u: string | null) => {
  if (!u) return "";
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

function Clients() {
  const { can } = useAdmin();
  const manage = can("users.manage");
  const router = useRouter();
  const params = useSearchParams();
  const [list, setList] = useState<AdminClient[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    setErr(null);
    return data.admin
      .clients()
      .then(setList)
      .catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const picked = params.get("c");
  const current = useMemo(() => list?.find((c) => c.id === picked) ?? list?.find((c) => c.status !== "archived") ?? list?.[0] ?? null, [list, picked]);
  const pick = (id: string) => router.replace(`/admin/clients?c=${id}`, { scroll: false });

  const live = (list ?? []).filter((c) => c.status !== "archived");
  const sum = (k: "users" | "paying" | "active_7d") => live.reduce((a, c) => a + (c.latest?.[k] ?? 0), 0);

  return (
    <div className="space-y-5" data-testid="admin-clients">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">Clients</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Businesses using Parlé 7 on their own platform, with a link to each admin panel.</p>
        </div>
        {manage && (
          <button type="button" className={cn(btnPrimary, "pl-4")} onClick={() => setAdding(true)} data-testid="add-client">
            <Plus size={18} strokeWidth={2.4} /> Add client
          </button>
        )}
      </div>

      {err && <ErrorBox code={err} onRetry={load} />}

      {!list ? (
        !err && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[88px]" />)}</div>
            <Skeleton className="h-[360px]" />
          </div>
        )
      ) : list.length === 0 ? (
        <Card className="p-6 sm:p-10">
          <Empty
            icon={<Building2 size={22} />}
            title="No clients yet"
            sub={manage ? "Add your first B2B client: their name and the link to their admin panel. You can connect live numbers later." : "Clients added by an admin will appear here."}
          />
          {manage && (
            <div className="mt-5 flex justify-center">
              <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
                <Plus size={18} /> Add client
              </button>
            </div>
          )}
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="clients-totals">
            <Stat label="Clients" value={fmtNum(live.length)} sub={list.length > live.length ? `${list.length - live.length} archived` : "active and paused"} />
            <Stat label="Their users" value={fmtNum(sum("users"))} sub="across all clients" tone="slate" />
            <Stat label="Paying users" value={fmtNum(sum("paying"))} sub={`${pct(sum("paying"), sum("users"))} of their users`} tone="mint" />
            <Stat label="Active this week" value={fmtNum(sum("active_7d"))} sub="used the app in 7 days" tone="gold" />
          </div>

          <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Clients">
            {list.map((c) => {
              const on = c.id === current?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pick(c.id)}
                  data-testid="client-tab"
                  className={cn(
                    "flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition",
                    on ? "border-ink-900 bg-ink-900 text-white" : "border-navy/10 bg-white text-navy hover:border-navy/30",
                    c.status === "archived" && !on && "opacity-60",
                  )}
                >
                  <span className={cn("grid h-7 w-7 place-items-center rounded-lg text-[12px] font-bold", on ? "bg-white/15" : "bg-light text-navy")}>{initials(c.name)}</span>
                  <span className="min-w-0">
                    <span className="block max-w-[11rem] truncate text-[14px] font-semibold leading-tight">{c.name}</span>
                    <span className={cn("block text-[12px] leading-tight", on ? "text-white/70" : "text-slate-ink")}>
                      {c.latest?.users != null ? `${fmtNum(c.latest.users)} users` : "no numbers yet"}
                      {c.status !== "active" && ` · ${c.status}`}
                    </span>
                  </span>
                </button>
              );
            })}
            {manage && (
              <button type="button" onClick={() => setAdding(true)} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-xl border border-dashed border-navy/25 text-navy hover:border-navy/50" aria-label="Add client">
                <Plus size={18} />
              </button>
            )}
          </div>

          {current && <ClientPanel key={current.id} client={current} manage={manage} onChanged={load} />}
        </>
      )}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add client" wide>
        <ClientForm
          onCancel={() => setAdding(false)}
          onSaved={async (id) => {
            setAdding(false);
            await load();
            pick(id);
          }}
        />
      </Dialog>
    </div>
  );
}

function ClientPanel({ client, manage, onChanged }: { client: AdminClient; manage: boolean; onChanged: () => Promise<unknown> }) {
  const toast = useToast();
  const [d, setD] = useState<AdminClientDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadDetail = useCallback(() => {
    data.admin
      .client(client.id)
      .then(setD)
      .catch(() => setD(null));
  }, [client.id]);
  useEffect(() => loadDetail(), [loadDetail, client.latest?.id, client.updated_at]);

  const l = client.latest;
  const s = l?.data ?? {};
  const before = d?.month_ago ?? null;
  const connected = !!client.stats_url && client.has_key;

  async function refresh() {
    setRefreshing(true);
    try {
      const r = await data.admin.refreshClient(client.id);
      if (r.ok) toast("Numbers updated");
      else toast(r.error_text ?? "Couldn't refresh.", "error");
      await onChanged();
    } catch (e) {
      toast(clientError(e instanceof Error ? e.message : ""), "error");
    } finally {
      setRefreshing(false);
    }
  }

  // graph: the client's own last 30 days when their platform sends them; otherwise our saved history
  const daily = s.daily && s.daily.length > 1 ? s.daily : null;
  const history = (d?.history ?? []).map((h) => ({ day: h.day, users: h.users, paying: h.paying }));

  return (
    <Card className="overflow-hidden" data-testid="client-panel">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-navy/[0.06] px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink-900 text-[16px] font-bold text-white">{initials(client.name)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[18px] font-semibold text-navy">{client.name}</h2>
              <Badge tone={client.status === "active" ? "mint" : client.status === "paused" ? "gold" : "slate"}>{client.status}</Badge>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-slate-ink">
              {client.website && (
                <a href={client.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-navy">
                  <Globe size={13} /> {host(client.website)}
                </a>
              )}
              {client.contact_name && <span>{client.contact_name}</span>}
              {client.contact_email && (
                <a href={`mailto:${client.contact_email}`} className="inline-flex items-center gap-1 hover:text-navy">
                  <Mail size={13} /> {client.contact_email}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <a href={client.admin_url} target="_blank" rel="noopener noreferrer" className={cn(btnPrimary, "flex-1 sm:flex-none")} data-testid="open-admin">
            Open admin panel <ExternalLink size={16} />
          </a>
          {connected ? (
            <button type="button" className={btnGhost} onClick={refresh} disabled={refreshing} aria-label="Refresh numbers">
              {refreshing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} <span className="hidden sm:inline">Refresh</span>
            </button>
          ) : (
            manage && (
              <button type="button" className={btnGhost} onClick={() => setTyping(true)} aria-label="Enter numbers">
                <SquarePen size={16} /> <span className="hidden sm:inline">Enter numbers</span>
              </button>
            )
          )}
          {manage && (
            <button type="button" className={btnGhost} onClick={() => setEditing(true)} aria-label="Edit client">
              <Pencil size={16} /> <span className="hidden sm:inline">Edit</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5 px-4 py-4 sm:px-5 sm:py-5">
        {client.last_error && connected && (
          <p className="flex items-start gap-2 rounded-xl bg-gold/10 px-3.5 py-2.5 text-[13px] text-navy" role="status">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-gold" /> Last refresh failed: {client.last_error}
          </p>
        )}

        {!l ? (
          <div className="rounded-2xl bg-light px-4 py-6 text-center">
            <p className="text-[15px] font-semibold text-navy">No numbers yet</p>
            <p className="mx-auto mt-1 max-w-md text-[13.5px] text-slate-ink">
              {connected
                ? "Press Refresh to fetch them now (they also update by themselves every 6 hours)."
                : "Type today's numbers from their admin panel, or connect live numbers in Edit so they update by themselves."}
            </p>
            {manage && !connected && (
              <button type="button" className={cn(btnGhost, "mt-4")} onClick={() => setTyping(true)}>
                <SquarePen size={16} /> Enter numbers
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="client-stats">
              <Stat label="Users" value={fmtNum(l.users)} sub={s.users?.new_30d != null ? `+${fmtNum(s.users.new_30d)} in 30 days` : change(l.users, before?.users) && `${change(l.users, before?.users)} vs a month ago`} />
              <Stat label="Paying users" value={fmtNum(l.paying)} sub={`${pct(l.paying, l.users)} of users`} tone="mint" />
              <Stat
                label="Active last 7 days"
                value={fmtNum(l.active_7d)}
                sub={s.users?.active_today != null ? `${fmtNum(s.users.active_today)} today` : `${pct(l.active_7d, l.users)} of users`}
                tone="gold"
              />
              <Stat
                label="Learning progress"
                value={s.learning?.avg_nclc != null ? `NCLC ${s.learning.avg_nclc}` : "—"}
                sub={
                  s.learning
                    ? `${fmtNum(s.learning.at_nclc7 ?? 0)} at NCLC 7 · ${fmtNum(s.learning.minutes_7d ?? 0)} min this week`
                    : "average level (live numbers only)"
                }
                tone="slate"
              />
            </div>

            {s.revenue?.last_30d != null && (
              <p className="text-[13px] text-slate-ink">
                Their revenue in the last 30 days: <span className="font-semibold text-navy">{fmtMoney(s.revenue.last_30d, s.revenue.currency ?? "cad")}</span>
                {s.paying?.complimentary ? ` · ${fmtNum(s.paying.complimentary)} with free access` : ""}
                {s.learning?.practice_7d != null ? ` · ${fmtNum(s.learning.practice_7d)} practice sessions this week` : ""}
              </p>
            )}

            <div className="rounded-2xl border border-navy/[0.07]">
              <CardHead
                title={daily ? "Active users and sign-ups, last 30 days" : "Users and paying users over time"}
                sub={daily ? "From their platform, one point per day" : history.length < 2 ? "The graph fills in as numbers are saved on different days" : "One point per day with saved numbers"}
              />
              <div className="px-2 py-3 sm:px-4">
                {daily ? (
                  <LineChart
                    data={daily.map((x) => ({ day: x.day, active: x.active, new: x.new }))}
                    series={[
                      { key: "active", label: "Active users", color: CHART.blue },
                      { key: "new", label: "New sign-ups", color: CHART.red },
                    ]}
                    height={240}
                    testId="client-chart"
                  />
                ) : history.length >= 2 ? (
                  <LineChart
                    data={history}
                    series={[
                      { key: "users", label: "Users", color: CHART.blue },
                      { key: "paying", label: "Paying", color: CHART.teal },
                    ]}
                    height={240}
                    testId="client-chart"
                  />
                ) : (
                  <p className="px-2 py-8 text-center text-[13.5px] text-slate-ink">Not enough history for a graph yet.</p>
                )}
              </div>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/[0.06] pt-3 text-[12.5px] text-slate-ink">
          <span>
            {l ? (
              <>
                Updated {fmtAgo(l.taken_at)} · {l.source === "auto" ? "automatically from their platform" : "entered by hand"}
                {stale(l) && <span className="ml-1 font-semibold text-gold">(out of date)</span>}
              </>
            ) : (
              "Never updated"
            )}
          </span>
          <span>{connected ? "Live numbers connected · every 6 hours" : "Live numbers not connected"}</span>
        </div>

        {client.notes && <p className="whitespace-pre-line rounded-xl bg-light px-4 py-3 text-[13.5px] text-navy">{client.notes}</p>}
      </div>

      <Dialog open={editing} onClose={() => setEditing(false)} title={`Edit ${client.name}`} wide>
        <ClientForm
          client={client}
          onCancel={() => setEditing(false)}
          onSaved={async () => {
            setEditing(false);
            toast("Client saved");
            await onChanged();
          }}
        />
      </Dialog>
      <Dialog open={typing} onClose={() => setTyping(false)} title={`Numbers for ${client.name}`}>
        <NumbersForm
          client={client}
          onCancel={() => setTyping(false)}
          onSaved={async () => {
            setTyping(false);
            toast("Numbers saved");
            await onChanged();
          }}
        />
      </Dialog>
    </Card>
  );
}
