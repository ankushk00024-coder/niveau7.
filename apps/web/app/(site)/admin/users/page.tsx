"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Bell, BellOff, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, Empty, ErrorBox, Segmented, Skeleton, UserAvatar } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate, fmtNum, PLAN_LABEL, ROLE_LABEL } from "@/lib/admin/format";
import type { AdminUserRow, UserFilter, UserSort } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

const FILTERS: { value: UserFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "free", label: "Free" },
  { value: "premium", label: "Premium" },
  { value: "pro", label: "Pro" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
  { value: "recent", label: "New (7 days)" },
  { value: "expired", label: "Expired" },
  { value: "staff", label: "Staff" },
  { value: "app", label: "Has the app" },
  { value: "no_app", label: "No app yet" },
  { value: "push_on", label: "Notifications on" },
  { value: "push_off", label: "Notifications off" },
  { value: "cancelled_any", label: "Cancelled or auto-pay off" },
  { value: "autopay_off", label: "Auto-pay off" },
  { value: "cancelled", label: "Cancelled" },
];
const PAGE = 25;

export default function UsersPage() {
  return (
    <RequirePerm perm="users.view">
      <Users />
    </RequirePerm>
  );
}

function Users() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  // deep links such as /admin/users?filter=pro (from Product & plans)
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("filter");
    if (f && FILTERS.some((x) => x.value === f)) setFilter(f as UserFilter);
  }, []);
  const [sort, setSort] = useState<UserSort>("created");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const [res, setRes] = useState<{ total: number; rows: AdminUserRow[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setQ(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);
  const load = useCallback(() => {
    setErr(null);
    data.admin
      .users({ search: q || undefined, filter, sort, dir, limit: PAGE, offset: page * PAGE })
      .then(setRes)
      .catch((e: Error) => setErr(e.message));
  }, [q, filter, sort, dir, page]);
  useEffect(() => load(), [load]);

  const sortBy = (s: UserSort) => {
    if (sort === s) setDir(dir === "desc" ? "asc" : "desc");
    else {
      setSort(s);
      setDir("desc");
    }
    setPage(0);
  };
  const pages = res ? Math.max(1, Math.ceil(res.total / PAGE)) : 1;

  return (
    <div className="space-y-5" data-testid="admin-users">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Users</h1>
          <p className="mt-1 text-[14px] text-slate-ink">{res ? `${fmtNum(res.total)} ${res.total === 1 ? "account" : "accounts"}` : "Loading…"}</p>
        </div>
        <div className="relative w-full sm:w-80">
          <label htmlFor="user-search" className="sr-only">Search by name, e-mail or user ID</label>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-ink" />
          <input id="user-search" data-testid="user-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, e-mail, user ID, or “cancelled” / “auto-pay off”" className="h-10 w-full rounded-xl border border-navy/15 bg-white pl-9 pr-3 text-[14px] text-navy outline-none focus:border-navy-600" />
        </div>
      </div>
      <div className="overflow-x-auto">
        <Segmented
          label="Filter"
          value={filter}
          options={FILTERS}
          onChange={(f) => {
            setFilter(f);
            setPage(0);
          }}
        />
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {/* phones: one compact card per person, sorted with a small picker */}
      <div className="md:hidden" data-testid="users-cards">
        <div className="mb-2 flex items-center justify-end gap-2 text-[13px] text-slate-ink">
          <label htmlFor="user-sort">Sort</label>
          <select
            id="user-sort"
            value={`${sort}:${dir}`}
            onChange={(e) => {
              const [s2, d2] = e.target.value.split(":") as [UserSort, "asc" | "desc"];
              setSort(s2);
              setDir(d2);
              setPage(0);
            }}
            className="h-9 rounded-lg border border-navy/15 bg-white px-2 text-[14px] text-navy"
          >
            <option value="created:desc">Newest</option>
            <option value="last_active:desc">Recently active</option>
            <option value="hours:desc">Most learning</option>
            <option value="exams:desc">Most exams</option>
            <option value="expiry:asc">Premium ending soon</option>
          </select>
        </div>
        <ul className="space-y-2">
          {!res
            ? Array.from({ length: 5 }, (_, i) => (
                <li key={i}>
                  <Skeleton className="h-[74px]" />
                </li>
              ))
            : res.rows.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 rounded-2xl border border-navy/[0.07] bg-white px-3.5 py-3 active:bg-light">
                    <UserAvatar name={u.name} email={u.email} src={u.avatar} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[14.5px] font-semibold text-navy">{u.name || u.email.split("@")[0]}</span>
                        {u.role !== "learner" && <Badge tone="ink">{ROLE_LABEL[u.role] ?? u.role}</Badge>}
                      </span>
                      <span className="block truncate text-[12.5px] text-slate-ink">{u.email}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-ink">
                        <Badge tone={u.plan.startsWith("pro") ? (u.plan === "pro_comp" ? "gold" : "mint") : u.plan.startsWith("premium") ? (u.plan === "premium_comp" ? "gold" : "navy") : u.plan === "expired" ? "maple" : "slate"}>{PLAN_LABEL[u.plan] ?? u.plan}</Badge>
                        {u.status !== "active" && <Badge tone="maple">{u.status}</Badge>}
                        <AppBadge app={u.app} />
                        <PushBadge n={u.push} />
                        <CancelBadge c={u.cancel} />
                        <span>{u.hours.toFixed(1)} h</span>
                        <span>· {u.last_active ? fmtAgo(u.last_active) : "never active"}</span>
                      </span>
                    </span>
                    <ChevronRight size={17} className="shrink-0 text-slate-ink" aria-hidden />
                  </Link>
                </li>
              ))}
        </ul>
      </div>

      <Card className="overflow-hidden max-md:border-0 max-md:bg-transparent">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1080px] text-left text-[13.5px]" data-testid="users-table">
            <thead className="border-b border-navy/[0.07] bg-light/60 text-[12.5px] text-slate-ink">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <Th label="Joined" s="created" sort={sort} dir={dir} onSort={sortBy} />
                <Th label="Last active" s="last_active" sort={sort} dir={dir} onSort={sortBy} />
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Plan</th>
                <th className="px-3 py-3 font-semibold">Device · app · alerts</th>
                <Th label="Learning" s="hours" sort={sort} dir={dir} onSort={sortBy} />
                <th className="px-3 py-3 text-right font-semibold">Sessions</th>
                <Th label="Exams" s="exams" sort={sort} dir={dir} onSort={sortBy} right />
                <Th label="Premium until" s="expiry" sort={sort} dir={dir} onSort={sortBy} />
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {!res
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i}>
                      <td colSpan={10} className="px-4 py-3">
                        <Skeleton className="h-9" />
                      </td>
                    </tr>
                  ))
                : res.rows.map((u) => (
                    <tr key={u.id} className="cursor-pointer transition hover:bg-light/60" onClick={() => router.push(`/admin/users/${u.id}`)} data-testid="user-row">
                      <td className="px-4 py-3">
                        <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                          <UserAvatar name={u.name} email={u.email} src={u.avatar} size={34} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 font-semibold text-navy">
                              <span className="truncate">{u.name || "—"}</span>
                              {u.role !== "learner" && <Badge tone="ink">{ROLE_LABEL[u.role] ?? u.role}</Badge>}
                            </span>
                            <span className="block truncate text-[12.5px] text-slate-ink">{u.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-slate-ink">{fmtDate(u.created_at)}</td>
                      <td className="px-3 py-3 text-slate-ink">{u.last_active ? fmtAgo(u.last_active) : u.last_sign_in_at ? `signed in ${fmtAgo(u.last_sign_in_at)}` : "never"}</td>
                      <td className="px-3 py-3">
                        <Badge tone={u.status === "active" ? "mint" : "maple"}>{u.status}</Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={u.plan.startsWith("pro") ? (u.plan === "pro_comp" ? "gold" : "mint") : u.plan.startsWith("premium") ? (u.plan === "premium_comp" ? "gold" : "navy") : u.plan === "expired" ? "maple" : "slate"}>{PLAN_LABEL[u.plan] ?? u.plan}</Badge>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex flex-wrap gap-1">
                          <AppBadge app={u.app} />
                          <PushBadge n={u.push} />
                          <CancelBadge c={u.cancel} />
                        </span>
                      </td>
                      <td className="px-3 py-3 tabular-nums text-navy">{u.hours.toFixed(1)} h</td>
                      <td className="px-3 py-3 text-right tabular-nums text-navy">{fmtNum(u.sessions)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-navy">{fmtNum(u.exams)}</td>
                      <td className="px-3 py-3 text-slate-ink">{u.expiry ? (u.expiry.startsWith("infinity") ? "Lifetime" : fmtDate(u.expiry)) : "—"}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {res && !res.rows.length && <Empty title="No users match" sub="Try another filter or search." />}
        {res && res.total > PAGE && (
          <div className="flex items-center justify-between border-t border-navy/[0.06] px-4 py-3 text-[13.5px] text-slate-ink">
            <span>
              {page * PAGE + 1}–{Math.min(res.total, (page + 1) * PAGE)} of {fmtNum(res.total)}
            </span>
            <span className="flex gap-1">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft size={16} />
              </button>
              <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page">
                <ChevronRight size={16} />
              </button>
            </span>
          </div>
        )}
      </Card>
    </div>
  );
}

function Th({ label, s, sort, dir, onSort, right }: { label: string; s: UserSort; sort: UserSort; dir: "asc" | "desc"; onSort: (s: UserSort) => void; right?: boolean }) {
  const on = sort === s;
  return (
    <th className={cn("px-3 py-3 font-semibold", right && "text-right")} aria-sort={on ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(s)} className={cn("inline-flex items-center gap-1 hover:text-navy", on && "text-navy")}>
        {label} {on ? dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} /> : null}
      </button>
    </th>
  );
}

const OS_LABEL: Record<string, string> = { ios: "iPhone", ipados: "iPad", android: "Android", mac: "Mac", windows: "Windows", linux: "Linux", chromeos: "Chromebook", other: "Other" };
/** "iPhone · app" (green) when Parlé 7 is on a home screen, "iPhone · no app" otherwise, "—" when never reported. */
function AppBadge({ app }: { app: AdminUserRow["app"] }) {
  if (!app) return <span className="text-slate-ink">—</span>;
  const os = app.model ? `${OS_LABEL[app.os] ?? app.os} ${app.model}` : OS_LABEL[app.os] ?? app.os;
  return <Badge tone={app.installed ? "mint" : "slate"}>{`${os} · ${app.installed ? "app" : "no app"}`}</Badge>;
}

/** Red "Auto-pay off · ends 5 Jan" (still has access) or "Cancelled 3 Jan" (paid subscription ended). */
function CancelBadge({ c }: { c?: AdminUserRow["cancel"] }) {
  if (!c) return null;
  const test = c.live ? "" : " (test)";
  return c.state === "autopay_off" ? (
    <Badge tone="maple">{`Auto-pay off${c.ends_at ? ` · ends ${fmtDate(c.ends_at)}` : ""}${test}`}</Badge>
  ) : (
    <Badge tone="maple">{`Cancelled${c.at ? ` ${fmtDate(c.at)}` : ""}${test}`}</Badge>
  );
}

/** Bell: notifications on (how many devices) or off. Unknown until the server reports it. */
function PushBadge({ n }: { n?: number }) {
  if (n === undefined) return null;
  return n > 0 ? (
    <Badge tone="mint">
      <Bell size={11} aria-hidden /> on{n > 1 ? ` · ${n}` : ""}
    </Badge>
  ) : (
    <Badge tone="slate">
      <BellOff size={11} aria-hidden /> off
    </Badge>
  );
}
