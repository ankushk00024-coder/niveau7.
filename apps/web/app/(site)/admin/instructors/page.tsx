"use client";

/**
 * Admin → Instructors: a bento of every instructor (photo, name, years teaching, status, learners, unanswered chats, hidden
 * contact attempts) with an "Add instructor" tile, and the applications queue from the public Teach page (review, ask for
 * more, approve, decline — the applicant is e-mailed; approve can create a draft profile).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarClock, ExternalLink, GraduationCap, Inbox, Loader2, MessagesSquare, Plus, ShieldAlert, Star, UserPlus, Users } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, btnDanger, btnGhost, btnPrimary, Card, CardHead, Dialog, Empty, ErrorBox, errorText, Segmented, Skeleton, Stat, useToast } from "@/components/admin/control/ui";
import { InstructorPayments } from "@/components/admin/InstructorPayments";
import { TeacherWaitlist } from "@/components/admin/TeacherWaitlist";
import { TeacherDemos } from "@/components/admin/TeacherDemos";
import { TeacherUpdates } from "@/components/admin/TeacherUpdates";
import { InstructorPhoto } from "@/components/instructors/bits";
import { isAdvisor } from "@/lib/instructors/shared";
import { fmtAgo, fmtDate } from "@/lib/admin/format";
import type { AdminInstructor, AdminInstructorApplication, AdminInstructorsOverview, ApplicationStatus } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

export default function InstructorsAdminPage() {
  return (
    <RequirePerm perm="users.view">
      <Instructors />
    </RequirePerm>
  );
}

const STATUS_TONE: Record<AdminInstructor["status"], "mint" | "gold" | "slate" | "navy"> = { live: "mint", draft: "navy", paused: "gold", archived: "slate" };
const STATUS_LABEL: Record<AdminInstructor["status"], string> = { live: "Live", draft: "Draft", paused: "Paused", archived: "Archived" };

function Instructors() {
  const { can } = useAdmin();
  const [tab, setTab] = useState<"instructors" | "applications" | "demos" | "updates" | "payments">("instructors");
  const [o, setO] = useState<AdminInstructorsOverview | null>(null);
  const [list, setList] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.instructors().then(setO).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "applications") setTab("applications");
    if (q === "demos" && data.admin.teachers) setTab("demos");
    if (q === "updates" && data.admin.teachers) setTab("updates");
    if (q === "payments" && data.admin.instructorMoney && can("subs.finance")) setTab("payments");
  }, [can]);
  const waiting = o?.instructors.filter((i) => i.status === "draft" && i.review_at) ?? [];
  const live = o?.instructors.filter((i) => i.status === "live").length ?? 0;

  return (
    <div className="space-y-5" data-testid="admin-instructors">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">Instructors</h1>
          <p className="mt-1 text-[14px] text-slate-ink">
            {live ? `${live} live in the app. ` : "Nobody is live yet: learners see “Launching soon”. "}A new teacher’s profile goes live only after you approve it.
          </p>
        </div>
        <Link href="/admin/instructors/new" className={btnPrimary} data-testid="add-instructor">
          <Plus size={17} /> Add instructor
        </Link>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {!o ? (
        !err && <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
          <Stat label="Instructors" value={o.instructors.filter((i) => i.status !== "archived").length} sub={`${live} live`} />
          <Stat label="Conversations" value={o.threads} sub="learners who reached out" />
          <Stat label="Sessions ±7 days" value={o.sessions_week} sub="Google Meet" tone="mint" />
          <Stat label="Hidden contact attempts" value={o.flags_open} sub="not reviewed yet" tone={o.flags_open ? "maple" : "navy"} />
          <button type="button" onClick={() => setList(true)} className="col-span-2 rounded-2xl text-left transition hover:shadow-[0_12px_28px_-18px_rgba(0,38,84,0.45)] lg:col-span-1 [&>div]:h-full" data-testid="open-waitlist">
            <Stat label="Waiting for launch" value={o.interest} sub={<span className="font-semibold text-navy-600 underline underline-offset-2">See who tapped Notify me</span>} />
          </button>
        </div>
      )}
      <TeacherWaitlist open={list} onClose={() => setList(false)} />
      {waiting.length > 0 && (
        <div className="rounded-2xl border border-maple/25 bg-white p-4 sm:p-5" data-testid="to-check">
          <p className="text-[16px] font-semibold text-navy">{waiting.length === 1 ? "A new profile is waiting for your check" : `${waiting.length} new profiles are waiting for your check`}</p>
          <p className="mt-0.5 text-[13.5px] text-slate-ink">Learners can’t see {waiting.length === 1 ? "it" : "them"} until you approve.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {waiting.map((i) => <li key={i.id}><Link href={`/admin/instructors/${i.id}`} className={btnPrimary}>Check {i.name}</Link></li>)}
          </ul>
        </div>
      )}
      <Segmented
        label="View"
        value={tab}
        onChange={setTab}
        options={[
          { value: "instructors", label: "Instructors" },
          { value: "applications", label: `Applications${o?.applications.new ? ` · ${o.applications.new} new` : ""}` },
          ...(data.admin.teachers ? [{ value: "demos" as const, label: "Demos" }] : []),
          ...(data.admin.teachers ? [{ value: "updates" as const, label: `Updates${o?.updates ? ` · ${o.updates} new` : ""}` }] : []),
          ...(data.admin.instructorMoney && can("subs.finance") ? [{ value: "payments" as const, label: "Payments" }] : []),
        ]}
      />
      {tab === "instructors" ? <Grid o={o} /> : tab === "payments" ? <InstructorPayments /> : tab === "demos" ? <TeacherDemos /> : tab === "updates" ? <TeacherUpdates onRead={load} /> : <Applications onChange={load} />}
    </div>
  );
}

function Grid({ o }: { o: AdminInstructorsOverview | null }) {
  if (!o) return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-72" />)}</div>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="instructor-bento">
      {o.instructors.map((i, n) => (
        <Link
          key={i.id}
          href={`/admin/instructors/${i.id}`}
          className={cn(
            "group flex flex-col overflow-hidden rounded-[22px] border border-navy/[0.07] bg-white transition hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-24px_rgba(0,38,84,0.45)]",
            n === 0 && o.instructors.length > 2 && "sm:col-span-2 sm:flex-row",
            i.status === "archived" && "opacity-60",
          )}
        >
          <div className={cn("relative bg-ink-900", n === 0 && o.instructors.length > 2 ? "aspect-[4/3] sm:aspect-auto sm:w-[42%]" : "aspect-[16/10]")}>
            <InstructorPhoto name={i.name} path={i.photo_path} rounded="rounded-none" className="h-full w-full text-[40px]" />
            <span className="absolute left-3 top-3 rounded-full bg-white">
              {i.status === "draft" && i.review_at ? <Badge tone="maple">Waiting for your check</Badge> : i.status === "draft" && i.review_note ? <Badge tone="gold">Changes asked</Badge> : <Badge tone={STATUS_TONE[i.status]}>{STATUS_LABEL[i.status]}</Badge>}
            </span>
            {i.featured && (
              <span className="absolute right-3 top-3">
                <Badge tone="ink">Featured</Badge>
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <p className="text-[17px] font-semibold text-navy">{i.name}</p>
            <p className="line-clamp-2 text-[13.5px] text-slate-ink">{i.headline || "No headline yet"}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
              {isAdvisor(i) ? <Badge>Exam advisor</Badge> : i.years_teaching != null && <Badge>{i.years_teaching} yrs teaching</Badge>}
              {i.stats.rating != null && (
                <Badge tone="gold">
                  <Star size={11} /> {i.stats.rating} ({i.stats.reviews})
                </Badge>
              )}
              {data.admin.teachers ? !i.has_portal && <Badge tone="slate">No account yet</Badge> : i.has_portal ? <Badge tone="mint">Dashboard sent</Badge> : <Badge tone="slate">No dashboard link</Badge>}
            </div>
            <div className="mt-auto grid grid-cols-3 gap-2 pt-4 text-center">
              <Mini icon={Users} value={i.stats.learners} label="learners" />
              <Mini icon={Inbox} value={i.stats.unanswered} label="unanswered" hot={i.stats.unanswered > 0} />
              <Mini icon={ShieldAlert} value={i.stats.flags_open} label="flags" hot={i.stats.flags_open > 0} />
            </div>
          </div>
        </Link>
      ))}
      <Link href="/admin/instructors/new" className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-navy/15 bg-white/60 p-6 text-center text-navy transition hover:border-navy/30 hover:bg-white">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-white">
          <UserPlus size={22} />
        </span>
        <span className="text-[15.5px] font-semibold">Add an instructor</span>
        <span className="text-[13px] text-slate-ink">Photo, years, results, qualifications, résumé. Saved as a draft until you publish.</span>
      </Link>
    </div>
  );
}

function Mini({ icon: Icon, value, label, hot }: { icon: typeof Users; value: number; label: string; hot?: boolean }) {
  return (
    <div className={cn("rounded-xl px-2 py-2", hot ? "bg-maple/10 text-maple" : "bg-light text-navy")}>
      <Icon size={14} className="mx-auto opacity-70" aria-hidden />
      <p className="text-[16px] font-semibold leading-tight">{value}</p>
      <p className="text-[11px] opacity-80">{label}</p>
    </div>
  );
}

const APP_STATUS: Record<ApplicationStatus, { label: string; tone: "navy" | "gold" | "mint" | "slate" | "maple" }> = {
  submitted: { label: "New", tone: "maple" },
  in_review: { label: "In review", tone: "navy" },
  needs_info: { label: "Needs information", tone: "gold" },
  approved: { label: "Approved", tone: "mint" },
  declined: { label: "Declined", tone: "slate" },
};

function Applications({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState<"open" | "all" | ApplicationStatus>("open");
  const [rows, setRows] = useState<AdminInstructorApplication[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<AdminInstructorApplication | null>(null);
  const load = useCallback(() => {
    setErr(null);
    setRows(null);
    data.admin.instructorApplications(status).then(setRows).catch((e: Error) => setErr(e.message));
  }, [status]);
  useEffect(() => load(), [load]);
  return (
    <Card>
      <CardHead
        title="Applications"
        sub="From parle7.com/teach. An application never goes live by itself; nobody is charged for applying."
        right={
          <a href="/teach" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-navy-600 hover:underline">
            Public page <ExternalLink size={12} />
          </a>
        }
      />
      <div className="border-b border-navy/[0.06] px-4 py-3">
        <Segmented
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "open", label: "Open" },
            { value: "approved", label: "Approved" },
            { value: "declined", label: "Declined" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
      {err && (
        <div className="p-4">
          <ErrorBox code={err} onRetry={load} />
        </div>
      )}
      {!rows ? (
        !err && (
          <div className="p-4">
            <Skeleton className="h-24" />
          </div>
        )
      ) : rows.length === 0 ? (
        <Empty title="No applications here" sub="Share parle7.com/teach with French teachers to start receiving applications." icon={<GraduationCap size={22} />} />
      ) : (
        <ul className="divide-y divide-navy/[0.06]">
          {rows.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => setOpen(a)} className="flex w-full flex-wrap items-center gap-3 px-5 py-3.5 text-left hover:bg-light/60" data-testid="application-row">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold text-navy">{a.name}</span>
                    <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
                  </span>
                  <span className="block truncate text-[13px] text-slate-ink">
                    {a.offer_title} · {a.country} · {a.email}
                  </span>
                </span>
                <span className="text-[12.5px] text-slate-ink">{fmtAgo(a.created_at)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <ApplicationDialog
          a={open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            load();
            onChange();
          }}
        />
      )}
    </Card>
  );
}

function ApplicationDialog({ a, onClose, onDone }: { a: AdminInstructorApplication; onClose: () => void; onDone: () => void }) {
  const { can } = useAdmin();
  const toast = useToast();
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const act = async (status: "in_review" | "needs_info" | "approved" | "declined") => {
    setBusy(status);
    setErr(null);
    try {
      const r = await data.admin.instructorDecide(a.id, status, reason, !(status === "approved" && data.admin.teachers)); // approved: one e-mail, the one that opens their account
      const invite = status === "approved" && data.admin.teachers;
      if (!invite) toast(status === "in_review" ? "Marked as in review" : r.emailed ? "Saved and e-mailed to the applicant" : "Saved (e-mail not sent)");
      if (status === "approved") {
        const made = await data.admin.instructorFromApplication(a.id);
        if (invite) {
          const sent = await data.admin.teachers!.invite(made.id).catch((e: Error) => e);
          if (sent instanceof Error) toast(sent.message === "email_taken" ? "Approved, but another instructor already uses this e-mail. Change it here, then send the account e-mail." : "Approved, but the account e-mail wasn’t sent. Send it from this page.", "error");
          else toast(`Approved. ${a.name.split(" ")[0]} gets an e-mail to create their account.`);
        }
        router.push(`/admin/instructors/${made.id}`);
        return;
      }
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid gap-1 sm:grid-cols-[150px_1fr]">
      <dt className="text-[12.5px] font-semibold text-slate-ink">{k}</dt>
      <dd className="whitespace-pre-wrap text-[14px] text-navy">{v}</dd>
    </div>
  );
  return (
    <Dialog open onClose={onClose} title={`Application · ${a.name}`} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
          <span className="text-[13px] text-slate-ink">Received {fmtDate(a.created_at, true)} · writes in {a.locale === "fr" ? "French" : "English"}</span>
        </div>
        <dl className="space-y-2.5">
          {row("E-mail", a.email)}
          {row("Country", a.country)}
          {a.website && row("Website", <a href={a.website} target="_blank" rel="noreferrer noopener" className="text-navy-600 underline">{a.website}</a>)}
          {row("Experience", a.experience)}
          {row("Qualifications", a.qualifications)}
          {row(
            "Evidence",
            <ul className="space-y-1">
              {a.evidence_links.map((l) => (
                <li key={l}>
                  <a href={l} target="_blank" rel="noreferrer noopener" className="break-all text-navy-600 underline">
                    {l}
                  </a>
                </li>
              ))}
            </ul>,
          )}
          {row("Offer", `${a.offer_type === "course" ? "Course" : a.offer_type === "one_on_one" ? "One-on-one" : a.offer_other || "Other"} · ${a.offer_title}`)}
          {row("Description", a.offer_description)}
        </dl>
        <p className="rounded-xl bg-light px-3 py-2 text-[12.5px] text-slate-ink">
          Check: at least one credible piece of evidence (a link alone isn’t proof), a clear offer for French learners, no guaranteed scores or immigration outcomes.
        </p>
        {a.history.length > 0 && (
          <details className="text-[13px] text-slate-ink">
            <summary className="cursor-pointer font-semibold text-navy">History ({a.history.length})</summary>
            <ul className="mt-2 space-y-1">
              {a.history.map((h, i) => (
                <li key={i}>
                  {fmtDate(h.at, true)} · {APP_STATUS[h.status as ApplicationStatus]?.label ?? h.status}
                  {h.by ? ` · ${h.by}` : ""}
                  {h.reason ? ` · “${h.reason}”` : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
        {can("users.manage") && !["approved", "declined"].includes(a.status) && (
          <>
            <label className="block text-[13px] font-semibold text-navy" htmlFor="app-reason">
              Message to the applicant (needed to ask for more information or to decline)
              <textarea id="app-reason" value={reason} onChange={(e) => setReason(e.target.value.slice(0, 1000))} rows={3} className="mt-1 w-full rounded-xl border border-navy/15 px-3 py-2 text-[14px] text-navy outline-none focus:border-navy-600" placeholder="e.g. Please share a link to your teaching certificate." />
            </label>
            {err && <p className="text-[13px] font-semibold text-maple">{errorText(err)}</p>}
            <div className="flex flex-wrap gap-2">
              {a.status === "submitted" && (
                <button type="button" disabled={!!busy} onClick={() => act("in_review")} className={btnGhost}>
                  {busy === "in_review" ? <Loader2 size={15} className="animate-spin" /> : <CalendarClock size={15} />} Claim (in review)
                </button>
              )}
              <button type="button" disabled={!!busy || reason.trim().length < 5} onClick={() => act("needs_info")} className={btnGhost}>
                {busy === "needs_info" ? <Loader2 size={15} className="animate-spin" /> : <Bell size={15} />} Ask for more
              </button>
              <button type="button" disabled={!!busy} onClick={() => act("approved")} className={btnPrimary} data-testid="approve">
                {busy === "approved" ? <Loader2 size={15} className="animate-spin" /> : <GraduationCap size={15} />} {data.admin.teachers ? "Approve and send the account e-mail" : "Approve and create profile"}
              </button>
              <button type="button" disabled={!!busy || reason.trim().length < 5} onClick={() => act("declined")} className={btnDanger}>
                {busy === "declined" ? <Loader2 size={15} className="animate-spin" /> : null} Decline
              </button>
            </div>
          </>
        )}
        {a.instructor_id && (
          <Link href={`/admin/instructors/${a.instructor_id}`} className={btnGhost}>
            <MessagesSquare size={15} /> Open the instructor profile
          </Link>
        )}
      </div>
    </Dialog>
  );
}
