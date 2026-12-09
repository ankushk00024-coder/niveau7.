"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AudioLines,
  Info,
  Activity, ArrowLeft, Award, Boxes, Bell, BookHeart, Briefcase, ClipboardList, Cpu, CreditCard, Database, FileCheck2, FileStack, FileText, FlaskConical, Gauge, GraduationCap, Inbox,
  Languages, Layers, Library, LineChart, ListChecks, Megaphone, MessagesSquare, Mic, Rocket, Search, Settings, ShieldAlert, ShieldCheck, Sparkles, Sprout, Star, Swords, ToggleRight, Users, Vote,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { ADMIN_ROLES } from "@/lib/types";
import { data } from "@/lib/data";
import type { AdminPerm, FoundUser } from "@/lib/admin/types";
import { PLAN_LABEL, ROLE_LABEL } from "@/lib/admin/format";
import { AdminProvider, useAdmin } from "@/components/admin/control/context";
import { Badge, ToastProvider, UserAvatar } from "@/components/admin/control/ui";
import { introFor } from "@/lib/admin/page-intros";

type Nav = { href: string; label: string; icon: typeof Gauge; perm?: AdminPerm };
const CONTROL: Nav[] = [
  { href: "/admin", label: "Overview", icon: Gauge, perm: "analytics.view" },
  { href: "/admin/users", label: "Users", icon: Users, perm: "users.view" },
  { href: "/admin/learning", label: "Learning analytics", icon: LineChart, perm: "analytics.view" },
  { href: "/admin/exams", label: "Examinations", icon: GraduationCap, perm: "analytics.view" },
  { href: "/admin/beginners", label: "French from zero", icon: Sprout, perm: "users.view" },
  { href: "/admin/ratings", label: "Reviews & suggestions", icon: Star, perm: "users.view" },
  { href: "/admin/product", label: "Product & plans", icon: Boxes, perm: "analytics.view" },
  { href: "/admin/creators", label: "Creators", icon: Megaphone, perm: "analytics.view" },
  { href: "/admin/voices", label: "Listening voices", icon: AudioLines, perm: "analytics.view" },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard, perm: "subs.view" },
  { href: "/admin/premium", label: "Premium access", icon: Sparkles, perm: "premium.grant" },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, perm: "notifications.view" },
  { href: "/admin/administrators", label: "Administrators", icon: ShieldCheck, perm: "users.view" },
  { href: "/admin/audit", label: "Audit logs", icon: ClipboardList, perm: "users.view" },
  { href: "/admin/settings", label: "Settings", icon: Settings, perm: "notifications.view" },
];
const CONTENT: Nav[] = [
  { href: "/admin/ops", label: "AI & jobs", icon: Activity },
  { href: "/admin/agent-runs", label: "Agent runs", icon: Cpu },
  { href: "/admin/queues", label: "Queues", icon: Layers },
  { href: "/admin/draws", label: "Draws", icon: Vote },
  { href: "/admin/content", label: "Content", icon: FileText },
  { href: "/admin/items", label: "Item bank", icon: Library },
  { href: "/admin/pdfs", label: "PDF packs", icon: FileStack },
  { href: "/admin/gold", label: "Gold set", icon: Award },
  { href: "/admin/rubrics", label: "Rubrics", icon: ListChecks },
  { href: "/admin/evals", label: "Evals", icon: FlaskConical },
  { href: "/admin/speaking", label: "Speaking", icon: Mic },
  { href: "/admin/community", label: "Community", icon: MessagesSquare },
  { href: "/admin/story", label: "Story", icon: BookHeart },
  { href: "/admin/l1", label: "L1 Coach", icon: Languages },
  { href: "/admin/flags", label: "Flags", icon: ToggleRight },
  { href: "/admin/certificates", label: "Certificates", icon: FileCheck2 },
  { href: "/admin/models", label: "Models", icon: Cpu },
  { href: "/admin/reviews", label: "Human reviews", icon: GraduationCap },
  { href: "/admin/arena", label: "Arena", icon: Swords },
  { href: "/admin/feedback", label: "Support inbox", icon: Inbox },
  { href: "/admin/launch", label: "Launch", icon: Rocket },
  { href: "/admin/backend", label: "Backend", icon: Database },
];
const CONTENT_ROLES = ["super_admin", "admin", "content_editor"];

export function AdminShell({ children }: { children: ReactNode }) {
  const { status, profile } = useAuth();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (status === "signed_out") router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, router, path]);

  if (status !== "signed_in" || !profile) {
    return (
      <div className="grid min-h-dvh place-items-center bg-ink-900">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );
  }
  // staff only (the database enforces the same rule on every call)
  if (!ADMIN_ROLES.includes(profile.role)) return <Forbidden role={profile.role} />;

  return (
    <AdminProvider>
      <ToastProvider>
        <Frame role={profile.role} path={path}>
          {children}
        </Frame>
      </ToastProvider>
    </AdminProvider>
  );
}

function Frame({ role, path, children }: { role: string; path: string; children: ReactNode }) {
  const { me, can } = useAdmin();
  const control = CONTROL.filter((n) => !n.perm || can(n.perm));
  const content = CONTENT_ROLES.includes(role) ? CONTENT : [];
  const on = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!can("notifications.view")) return;
    const load = () => data.admin.notifications(1).then((n) => setUnread(n.unread)).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    const onRead = () => load();
    window.addEventListener("n7:admin-notifications", onRead);
    return () => {
      clearInterval(id);
      window.removeEventListener("n7:admin-notifications", onRead);
    };
  }, [can]);

  const link = (n: Nav) => (
    <Link key={n.href} href={n.href} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] transition", on(n.href) ? "text-white" : "text-white/70 hover:text-white")}>
      {on(n.href) && <motion.span layoutId="admin-pill" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
      <n.icon size={17} className="relative shrink-0" />
      <span className="relative flex-1">{n.label}</span>
      {n.href === "/admin/notifications" && unread > 0 && <span className="relative rounded-full bg-maple px-1.5 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );

  return (
    <div className="min-h-dvh bg-[#f4f6fa]">
      <aside className="no-scrollbar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto bg-ink-900 p-4 text-white lg:flex" aria-label="Admin navigation">
        <Link href="/admin" className="flex items-center gap-2 px-2 py-2">
          <Logo dark />
        </Link>
        <span className="ml-2 mt-1 w-fit rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">Admin control center</span>
        {control.length > 0 && (
          <nav className="mt-6 space-y-0.5" aria-label="Control center">
            {control.map(link)}
          </nav>
        )}
        {content.length > 0 && (
          <>
            <p className="mt-6 px-3 text-[12px] font-semibold text-white/60">Content &amp; AI</p>
            <nav className="mt-1.5 space-y-0.5" aria-label="Content and AI">
              {content.map(link)}
            </nav>
          </>
        )}
        <div className="mt-auto space-y-1 pt-6">
          <Link href="/b2b" className="flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-white/70 transition hover:bg-white/5 hover:text-white">
            <Briefcase size={15} /> B2B console
          </Link>
          <Link href="/app" className="flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-white/70 transition hover:bg-white/5 hover:text-white">
            <ArrowLeft size={15} /> Learner app
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-navy/[0.06] bg-white">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 sm:px-6">
            <Link href="/admin" className="lg:hidden" aria-label="Admin home">
              <LogoMark className="h-8 w-8" />
            </Link>
            {can("users.view") ? <GlobalSearch /> : <div className="flex-1" />}
            {can("notifications.view") && (
              <Link href="/admin/notifications" className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl text-navy hover:bg-light" aria-label={`Notifications, ${unread} unread`}>
                <Bell size={19} />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-maple" />}
              </Link>
            )}
            <Link href="/admin/profile" className="flex shrink-0 items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 hover:bg-light" data-testid="admin-profile-chip" aria-label="Your admin profile">
              <UserAvatar name={me?.name} email={me?.email} src={me?.avatar} size={32} />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[160px] truncate text-[13.5px] font-semibold text-navy">{me?.name || me?.email || "…"}</span>
                <span className="block text-[12px] text-slate-ink">{ROLE_LABEL[me?.role ?? role] ?? role}</span>
              </span>
            </Link>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Admin sections">
            {[...control, ...content].map((n) => (
              <Link key={n.href} href={n.href} className={cn("shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium", on(n.href) ? "bg-ink-900 text-white" : "text-slate-ink hover:text-navy")}>
                {n.label}
              </Link>
            ))}
          </nav>
        </header>
        <main>
          <motion.div key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
            <PageAbout path={path} />
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

/** "What this page is for", in plain English, at the top of every admin page. */
function PageAbout({ path }: { path: string }) {
  const intro = introFor(path);
  if (!intro) return null;
  return (
    <section className="mb-6 rounded-2xl border border-navy/[0.08] bg-white px-5 py-4" aria-label={`About ${intro.title}`} data-testid="admin-page-intro">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-ink">
        <Info size={15} aria-hidden /> About this page · {intro.title}
      </p>
      <p className="mt-1.5 text-[15px] leading-relaxed text-navy">{intro.about}</p>
      {intro.points.length > 0 && (
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-[14px] leading-relaxed text-slate-ink sm:grid-cols-2">
          {intro.points.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-navy/40" aria-hidden />
              {p}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Type an e-mail, name or user id → jump to the profile. "/" focuses it. */
function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<FoundUser[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) {
      setRows([]);
      return;
    }
    setBusy(true);
    const id = setTimeout(() => {
      data.admin
        .findUser(q.trim())
        .then((r) => {
          setRows(r);
          setActive(0);
        })
        .catch(() => setRows([]))
        .finally(() => setBusy(false));
    }, 220);
    return () => clearTimeout(id);
  }, [q]);
  const go = (u: FoundUser) => {
    setOpen(false);
    setQ("");
    router.push(`/admin/users/${u.id}`);
  };
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor="admin-search" className="sr-only">Search users by e-mail, name or ID</label>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-ink" />
      <input
        ref={ref}
        id="admin-search"
        data-testid="admin-search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, rows.length - 1));
          if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
          if (e.key === "Enter" && rows[active]) go(rows[active]);
        }}
        placeholder="Search users by e-mail, name or ID"
        autoComplete="off"
        className="h-10 w-full max-w-xl rounded-xl border border-navy/10 bg-light/70 pl-9 pr-3 text-[14px] text-navy outline-none transition focus:border-navy-600 focus:bg-white"
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 top-12 z-50 w-full max-w-xl overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-[0_24px_60px_-24px_rgba(10,26,80,0.45)]" role="listbox" data-testid="admin-search-results">
          {busy && !rows.length ? (
            <p className="px-4 py-3 text-[13.5px] text-slate-ink">Searching…</p>
          ) : !rows.length ? (
            <p className="px-4 py-3 text-[13.5px] text-slate-ink">No account matches “{q.trim()}”.</p>
          ) : (
            rows.map((u, i) => (
              <button
                key={u.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(u)}
                className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left", i === active ? "bg-light" : "hover:bg-light/60")}
              >
                <UserAvatar name={u.name} email={u.email} src={u.avatar} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-navy">{u.name || u.email}</span>
                  <span className="block truncate text-[12.5px] text-slate-ink">{u.email}</span>
                </span>
                <span className="flex shrink-0 gap-1">
                  {u.status !== "active" && <Badge tone="maple">{u.status}</Badge>}
                  <Badge tone={/^(premium|pro)/.test(u.plan) ? "ink" : "slate"}>{PLAN_LABEL[u.plan]?.split(" ")[0] ?? u.plan}</Badge>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Forbidden({ role }: { role: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-ink-900 px-6 text-center text-white">
      <div>
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-maple-300">
          <ShieldAlert size={30} />
        </div>
        <div className="mt-6 font-display text-6xl text-white/90">403</div>
        <h1 className="mt-2 text-xl font-semibold">Staff only</h1>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-white/75">
          The admin console is for Parlé 7 staff. You’re signed in as <span className="font-mono text-white/90">{role}</span>.
        </p>
        <Link href="/app" className="mt-8 inline-block rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-900">
          Back to the app
        </Link>
      </div>
    </main>
  );
}
