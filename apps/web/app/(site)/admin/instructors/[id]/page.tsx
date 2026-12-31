"use client";

/**
 * Admin → one instructor (or /admin/instructors/new). Left: everything learners see (photo, headline, years, bio, results,
 * qualifications, specialties…) plus private details (e-mail, phone, résumé PDF, internal notes). Right: publish/pause, the
 * private dashboard link, and what's happening — conversations (counts only, never message text), sessions, hidden contact
 * attempts (the only message text staff see) and reviews.
 */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, Copy, ExternalLink, EyeOff, FileText, Link2, Loader2, Mail, Plus, Power, Save, ShieldAlert, Star, Trash2, Upload, X } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, errorText, inputCls, Skeleton, useToast } from "@/components/admin/control/ui";
import { InstructorPhoto } from "@/components/instructors/bits";
import { loadPortraitTools, photoHelp } from "@/lib/instructors/portrait";
import { fmtAgo, fmtDate } from "@/lib/admin/format";
import type { AdminInstructorDetail, InstructorSaveInput } from "@/lib/admin/types";
import { photoUrl, type InstructorProfile } from "@/lib/instructors/shared";
import type { DayHours, Service } from "@/lib/instructors/intro";
import { ZoneSelect } from "@/components/instructors/ZoneSelect";
import { inZone, knownZone, myZone, nowIn, otherClock, zoneName } from "@/lib/instructors/zones";
import { ProfileView } from "@/components/instructors/ProfileView";
import { TeacherReview } from "@/components/admin/TeacherReview";
import { TeacherAccountCard } from "@/components/admin/TeacherAccountCard";
import { TeacherMarketing } from "@/components/admin/TeacherMarketing";
import { GalleryField, ServicesField, TextCards } from "@/components/instructors/studio/fields";
import { DEFAULT_COMMISSION_PCT } from "@/lib/instructors/money";
import { LIMITS, missingFor, FIELD, type TeacherAdminInfo, type TeacherProfile } from "@/lib/instructors/teacher";
import { asAdvisor, isAdvisor, EXAM_OPTIONS, FORMAT_OPTIONS, LANGUAGE_OPTIONS, LEVEL_OPTIONS, SPECIALTY_OPTIONS } from "@/lib/instructors/shared";
import { cn } from "@/lib/cn";

export default function InstructorEditPage() {
  return (
    <RequirePerm perm="users.view">
      <Editor />
    </RequirePerm>
  );
}

const EMPTY: InstructorSaveInput = {
  name: "",
  slug: "",
  headline: "",
  photo_path: null,
  bio: "",
  years_teaching: null,
  learners_taught: null,
  languages: ["French", "English"],
  specialties: [],
  levels: [],
  exams: [],
  formats: ["One-on-one"],
  highlights: [],
  country: "",
  city: "",
  timezone: "",
  teaching_style: "",
  availability: "",
  intro_video_url: "",
  qualifications: [],
  results: [],
  email: "",
  phone: "",
  resume_path: null,
  internal_notes: "",
  featured: false,
  ...(data.admin.instructorMoney ? { hourly_cents: null, commission_pct: null, services: [], hours: [] } : {}),
};

const REASON: Record<string, string> = { email: "e-mail", link: "link", phone: "phone number", app: "other app", payment: "outside payment", handle: "social handle" };

function Editor() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const { can } = useAdmin();
  const edit = can("users.manage");
  const toast = useToast();
  const router = useRouter();
  const [d, setD] = useState<AdminInstructorDetail | null>(null);
  const [f, setF] = useState<InstructorSaveInput>(EMPTY);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [info, setInfo] = useState<TeacherAdminInfo | null>(null);

  const [look, setLook] = useState<InstructorProfile | null>(null); // the profile as learners will see it

  const load = useCallback(async () => {
    if (isNew) return;
    setErr(null);
    try {
      const r = await data.admin.instructor(id);
      if (!r) return setErr("not_found");
      setD(r);
      setLook(null);
      const { stats: _s, threads: _t, flags: _f, sessions: _se, review_list: _r, has_portal: _h, ...rest } = r;
      void _s; void _t; void _f; void _se; void _r; void _h;
      setF({ ...EMPTY, ...rest } as InstructorSaveInput);
      setDirty(false);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id, isNew]);
  useEffect(() => {
    void load();
  }, [load]);

  const set = <K extends keyof InstructorSaveInput>(k: K, v: InstructorSaveInput[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setDirty(true);
  };

  const save = async () => {
    if (f.name.trim().length < 2) return toast("Add the instructor’s name first", "error");
    if (f.hours?.length && !knownZone(f.timezone)) return toast("Choose the instructor’s time zone first: the weekly hours need it", "error");
    setSaving(true);
    try {
      const r = await data.admin.instructorSave({ ...f, id: isNew ? undefined : id });
      toast(isNew ? "Instructor saved as a draft" : "Saved");
      setDirty(false);
      if (isNew) router.replace(`/admin/instructors/${r.id}`);
      else await load();
    } catch (e) {
      toast(errorText((e as Error).message) ?? "Couldn’t save", "error");
    } finally {
      setSaving(false);
    }
  };

  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!isNew && !d) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-[600px]" /></div>;

  return (
    <div className="space-y-4 pb-24" data-testid="admin-instructor-edit">
      <Link href="/admin/instructors" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> All instructors
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">{isNew ? "New instructor" : f.name || "Instructor"}</h1>
        {d && <Badge tone={d.status === "live" ? "mint" : d.status === "paused" ? "gold" : d.status === "archived" ? "slate" : "navy"}>{d.status}</Badge>}
        {d?.status === "live" && (
          <a href={`/app/instructors/${d.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-navy-600 hover:underline">
            See it in the app <ExternalLink size={12} />
          </a>
        )}
      </div>

      {d && data.admin.teachers && (
        <TeacherReview
          d={d}
          edit={edit}
          dirty={dirty}
          reading={!!look}
          onChange={load}
          onRead={async () => {
            if (look) return setLook(null);
            const p = await data.instructorGet(d.slug).catch(() => null);
            if (p) setLook(p);
            else toast("The preview didn’t open. Try again.", "error");
          }}
        />
      )}
      {look && <div className="rounded-[28px] bg-light" data-testid="review-preview"><ProfileView p={look} reload={() => {}} preview /></div>}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_380px]", look && "hidden")}>
        <div className="space-y-4">
          <Card>
            <CardHead title="Profile learners see" sub="Shown on the instructor card and profile in the app." />
            <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-[180px_1fr]">
              <PhotoPicker path={f.photo_path ?? null} name={f.name || "?"} disabled={!edit} onChange={(p) => set("photo_path", p)} />
              <div className="grid gap-3 sm:grid-cols-2">
                <L label="Full name *" className="sm:col-span-2">
                  <input value={f.name} onChange={(e) => set("name", e.target.value)} className={inputCls} disabled={!edit} data-testid="f-name" />
                </L>
                <L label="Headline (one line)" className="sm:col-span-2" hint="e.g. TEF Canada oral coach · 9 years with adult learners">
                  <input value={f.headline ?? ""} onChange={(e) => set("headline", e.target.value.slice(0, 140))} className={inputCls} disabled={!edit} />
                </L>
                <label className="flex items-start gap-3 rounded-xl bg-light p-3 text-[14px] text-navy sm:col-span-2">
                  <input type="checkbox" checked={isAdvisor(f)} onChange={(e) => { const x = asAdvisor(e.target.checked, f.formats ?? []); set("formats", x.formats); set("years_teaching", x.years_teaching); }} disabled={!edit} className="mt-1 h-4 w-4 accent-[#002654]" data-testid="advisor" />
                  <span>
                    <b>Exam advisor, not a teacher</b>
                    <span className="block text-[12.5px] text-slate-ink">Learners see “Exam advisor” instead of the years of teaching.</span>
                  </span>
                </label>
                {!isAdvisor(f) && <L label="Years teaching">
                  <input type="number" min={0} max={60} value={f.years_teaching ?? ""} onChange={(e) => set("years_teaching", e.target.value === "" ? null : Number(e.target.value))} className={inputCls} disabled={!edit} />
                </L>}
                <L label={isAdvisor(f) ? "People helped (approx.)" : "Learners taught (approx.)"}>
                  <input type="number" min={0} value={f.learners_taught ?? ""} onChange={(e) => set("learners_taught", e.target.value === "" ? null : Number(e.target.value))} className={inputCls} disabled={!edit} />
                </L>
                {data.admin.instructorMoney && (
                  <>
                    <L label="Parlé 7 commission (%)" hint="Private. Empty = the general commission">
                      <input type="number" min={0} max={60} value={f.commission_pct ?? ""} onChange={(e) => set("commission_pct", e.target.value === "" ? null : Math.min(60, Math.max(0, Number(e.target.value))))} className={inputCls} disabled={!edit} />
                    </L>
                  </>
                )}
                <L label="Country">
                  <input value={f.country ?? ""} onChange={(e) => set("country", e.target.value)} className={inputCls} disabled={!edit} />
                </L>
                <L label="City">
                  <input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} className={inputCls} disabled={!edit} />
                </L>
                <L label="Time zone">
                  <ZoneSelect value={f.timezone} onChange={(z) => set("timezone", z)} className={inputCls} disabled={!edit} who="teacher" />
                </L>
                <L label="Profile address" hint={`parle7.com/app/instructors/${f.slug || "auto"}`}>
                  <input value={f.slug ?? ""} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 50))} placeholder="made from the name" className={inputCls} disabled={!edit} />
                </L>
              </div>
            </div>
            <div className="grid gap-3 border-t border-navy/[0.06] p-4 sm:p-5">
              <L label="About (bio)">
                <textarea value={f.bio ?? ""} onChange={(e) => set("bio", e.target.value.slice(0, 4000))} rows={6} className={cn(inputCls, "h-auto py-2")} disabled={!edit} />
              </L>
              <L label="How they teach">
                <textarea value={f.teaching_style ?? ""} onChange={(e) => set("teaching_style", e.target.value.slice(0, 2000))} rows={4} className={cn(inputCls, "h-auto py-2")} disabled={!edit} />
              </L>
              <div className="grid gap-3 sm:grid-cols-2">
                <L label="Availability" hint="e.g. Weekday evenings (Toronto time), Saturday mornings">
                  <input value={f.availability ?? ""} onChange={(e) => set("availability", e.target.value.slice(0, 600))} className={inputCls} disabled={!edit} />
                </L>
                <L label="Intro video (YouTube or Vimeo link)">
                  <input value={f.intro_video_url ?? ""} onChange={(e) => set("intro_video_url", e.target.value)} placeholder="https://youtube.com/…" className={inputCls} disabled={!edit} />
                </L>
              </div>
            </div>
            {data.admin.instructorMoney && (
              <div className="grid gap-6 border-t border-navy/[0.06] p-4 sm:p-5">
                <fieldset disabled={!edit}>
                  <p className="mb-2 text-[13px] font-semibold text-navy">Services and prices</p>
                  <ServicesField value={f.services ?? []} onChange={(v) => set("services", v)} pct={f.commission_pct ?? DEFAULT_COMMISSION_PCT} staff />
                </fieldset>
                <HoursEditor advisor={isAdvisor(f)} value={f.hours ?? []} zone={knownZone(f.timezone)} onChange={(v) => set("hours", v)} disabled={!edit} />
              </div>
            )}
            {data.admin.teachers && (
              <fieldset disabled={!edit} className="grid gap-6 border-t border-navy/[0.06] p-4 sm:p-5">
                <div><p className="mb-2 text-[13px] font-semibold text-navy">Pictures</p><GalleryField value={f.gallery ?? []} onChange={(v) => set("gallery", v)} upload={(x) => data.admin.instructorUpload("gallery", x)} /></div>
                <div><p className="mb-2 text-[13px] font-semibold text-navy">Their own sections</p><TextCards k="title" value={f.sections ?? []} onChange={(v) => set("sections", v)} max={LIMITS.sections} holders={["Title", "Text"]} add="Add a section" tid="adm-section" /></div>
                <div><p className="mb-2 text-[13px] font-semibold text-navy">Reviews they shared (shown as “Shared by the instructor”)</p><TextCards k="name" value={f.shared_reviews ?? []} onChange={(v) => set("shared_reviews", v)} max={LIMITS.shared_reviews} holders={["First name", "What they wrote"]} add="Add a review" tid="adm-review" /></div>
              </fieldset>
            )}
            <div className="grid gap-4 border-t border-navy/[0.06] p-4 sm:p-5">
              <ChipPicker label="Specialties" options={SPECIALTY_OPTIONS} value={f.specialties ?? []} onChange={(v) => set("specialties", v)} disabled={!edit} />
              <ChipPicker label="Exams" options={EXAM_OPTIONS} value={f.exams ?? []} onChange={(v) => set("exams", v)} disabled={!edit} />
              <ChipPicker label="Levels taught" options={LEVEL_OPTIONS} value={f.levels ?? []} onChange={(v) => set("levels", v)} disabled={!edit} noCustom />
              <ChipPicker label="Formats" options={FORMAT_OPTIONS} value={f.formats ?? []} onChange={(v) => set("formats", v)} disabled={!edit} />
              <ChipPicker label="Languages spoken" options={LANGUAGE_OPTIONS} value={f.languages ?? []} onChange={(v) => set("languages", v)} disabled={!edit} />
            </div>
            <div className="grid gap-4 border-t border-navy/[0.06] p-4 sm:p-5 lg:grid-cols-2">
              <RowsEditor
                label="Results (cards next to the reviews)"
                rows={(f.results ?? []).map((r) => [r.label, r.detail ?? ""])}
                placeholders={["e.g. 14 learners reached NCLC 7", "e.g. TEF Canada oral, 2025–2026"]}
                onChange={(rows) => set("results", rows.map(([label, detail]) => ({ label, detail })))}
                disabled={!edit}
              />
              <RowsEditor
                label="Qualifications"
                rows={(f.qualifications ?? []).map((q) => [q.title, q.issuer ?? "", q.year ?? ""])}
                placeholders={["e.g. DAEFLE", "Alliance française", "2016"]}
                onChange={(rows) => set("qualifications", rows.map(([title, issuer, year]) => ({ title, issuer, year })))}
                disabled={!edit}
              />
              <RowsEditor label="Highlights (short lines under About)" rows={(f.highlights ?? []).map((h) => [h])} placeholders={["e.g. Former TEF examiner"]} onChange={(rows) => set("highlights", rows.map(([h]) => h))} disabled={!edit} max={6} />
              <label className="flex items-start gap-3 rounded-xl bg-light p-3 text-[14px] text-navy">
                <input type="checkbox" checked={!!f.featured} onChange={(e) => set("featured", e.target.checked)} disabled={!edit} className="mt-1 h-4 w-4 accent-[#002654]" />
                <span>
                  <b>Featured</b>
                  <span className="block text-[12.5px] text-slate-ink">Shown first, on a bigger card, with a “Top pick” label.</span>
                </span>
              </label>
            </div>
          </Card>

          <Card>
            <CardHead title="Private (staff only)" sub="Never shown to learners." />
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              <L label="E-mail (their account and alerts use it)">
                <input type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} className={inputCls} disabled={!edit} />
              </L>
              <L label="Phone">
                <input value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value)} className={inputCls} disabled={!edit} />
              </L>
              <ResumePicker path={f.resume_path ?? null} disabled={!edit} onChange={(p) => set("resume_path", p)} />
              <L label="Internal notes" className="sm:col-span-2">
                <textarea value={f.internal_notes ?? ""} onChange={(e) => set("internal_notes", e.target.value.slice(0, 4000))} rows={4} className={cn(inputCls, "h-auto py-2")} disabled={!edit} />
              </L>
            </div>
          </Card>
          {d && data.admin.teachers && <TeacherMarketing d={d} edit={edit} />}
        </div>

        {/* right column */}
        <div className="space-y-4">
          {d && <StatusCard d={d} info={info} edit={edit} dirty={dirty} onChange={load} />}
          {d && data.admin.teachers && <TeacherAccountCard d={d} edit={edit} onInfo={setInfo} />}
          {d && !data.admin.teachers && <PortalCard d={d} edit={edit} onChange={load} />}
          {d && <ActivityCard d={d} edit={edit} onChange={load} />}
          {isNew && (
            <Card className="p-5 text-[13.5px] text-slate-ink">
              Save first: the instructor is created as a <b>draft</b>. Then you can publish them and send them their account e-mail.
            </Card>
          )}
        </div>
      </div>

      {edit && !look && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy/[0.08] bg-white/95 px-4 py-3 backdrop-blur lg:left-60">
          <div className="mx-auto flex max-w-6xl items-center justify-end gap-3">
            {dirty && <span className="text-[13px] text-slate-ink">Unsaved changes</span>}
            <button type="button" onClick={() => void save()} disabled={saving || (!dirty && !isNew)} className={btnPrimary} data-testid="save-instructor">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {isNew ? "Save as draft" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function L({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("flex flex-col gap-1 text-[13px] font-semibold text-navy", className)}>
      {label}
      {children}
      {hint && <span className="text-[12px] font-normal text-slate-ink">{hint}</span>}
    </label>
  );
}

function PhotoPicker({ path, name, disabled, onChange }: { path: string | null; name: string; disabled: boolean; onChange: (p: string | null) => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const put = async (file: Blob) => {
    setBusy(true);
    try {
      onChange(await data.admin.instructorUpload("photo", file as File));
      toast("Photo ready, with the Parlé 7 background. Save to keep it.");
    } catch (err) {
      toast(photoHelp(err)?.en ?? errorText((err as Error).message) ?? "Upload failed", "error");
    } finally {
      setBusy(false);
    }
  };
  /** A photo uploaded before every teacher had the same background. */
  const redo = async () => {
    const old = await fetch(photoUrl(path)!).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    if (old) await put(old);
    else toast("We couldn’t open the current photo. Upload it again.", "error");
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <InstructorPhoto name={name} path={path} size={160} rounded="rounded-[24px]" />
        {busy && <span className="absolute inset-0 grid place-items-center rounded-[24px] bg-white/70"><Loader2 className="animate-spin text-navy" /></span>}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void put(file);
        }}
      />
      {!disabled && (
        <div className="flex gap-1.5">
          <button type="button" disabled={busy} onClick={() => { void loadPortraitTools().catch(() => {}); ref.current?.click(); }} className={btnGhost}>
            <Camera size={15} /> {path ? "Change" : "Add photo"}
          </button>
          {path && (
            <button type="button" onClick={() => onChange(null)} className={btnGhost} aria-label="Remove photo">
              <X size={15} />
            </button>
          )}
        </div>
      )}
      {!disabled && path && (
        <button type="button" disabled={busy} onClick={() => void redo()} className={btnGhost} data-testid="photo-redo">
          Match background
        </button>
      )}
      <p className="text-center text-[12px] leading-snug text-slate-ink" role="status">
        {busy ? "Preparing the photo. The first time can take up to a minute." : "Head and shoulders, facing the camera, good light. The background and size are set for you; the face is never changed."}
      </p>
    </div>
  );
}

function ResumePicker({ path, disabled, onChange }: { path: string | null; disabled: boolean; onChange: (p: string | null) => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col gap-1 text-[13px] font-semibold text-navy">
      Résumé (PDF, private)
      <div className="flex flex-wrap gap-2">
        {path && (
          <button
            type="button"
            className={btnGhost}
            onClick={async () => {
              try {
                window.open(await data.admin.instructorResumeUrl(path), "_blank", "noopener");
              } catch {
                toast("Couldn’t open the résumé", "error");
              }
            }}
          >
            <FileText size={15} /> Open résumé
          </button>
        )}
        {!disabled && (
          <button type="button" onClick={() => ref.current?.click()} className={btnGhost} disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {path ? "Replace" : "Upload PDF"}
          </button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onChange(await data.admin.instructorUpload("resume", file));
            toast("Résumé uploaded. Save to keep it.");
          } catch (err) {
            toast(errorText((err as Error).message) ?? "Upload failed", "error");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function ChipPicker({ label, options, value, onChange, disabled, noCustom }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; disabled: boolean; noCustom?: boolean }) {
  const [custom, setCustom] = useState("");
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  return (
    <div>
      <p className="text-[13px] font-semibold text-navy">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {all.map((o) => {
          const on = value.includes(o);
          return (
            <button
              key={o}
              type="button"
              disabled={disabled}
              onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
              className={cn("rounded-full border px-3 py-1 text-[13px] font-medium transition", on ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 bg-white text-navy hover:border-navy/30")}
              aria-pressed={on}
            >
              {on && <Check size={12} className="-ml-0.5 mr-1 inline" />}
              {o}
            </button>
          );
        })}
        {!noCustom && !disabled && (
          <span className="inline-flex items-center gap-1">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value.slice(0, 40))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && custom.trim()) {
                  e.preventDefault();
                  onChange([...value, custom.trim()]);
                  setCustom("");
                }
              }}
              placeholder="Add…"
              className="h-8 w-28 rounded-full border border-dashed border-navy/20 px-3 text-[13px] outline-none focus:border-navy-600"
            />
          </span>
        )}
      </div>
    </div>
  );
}

function RowsEditor({ label, rows, placeholders, onChange, disabled, max = 10 }: { label: string; rows: string[][]; placeholders: string[]; onChange: (rows: string[][]) => void; disabled: boolean; max?: number }) {
  return (
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-navy">{label}</p>
      <div className="mt-1.5 space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-1.5">
            {placeholders.map((p, j) => (
              <input
                key={j}
                value={r[j] ?? ""}
                placeholder={p}
                disabled={disabled}
                onChange={(e) => onChange(rows.map((row, k) => (k === i ? placeholders.map((_, m) => (m === j ? e.target.value : row[m] ?? "")) : row)))}
                className={cn(inputCls, "min-w-0", j === 0 ? "flex-[2]" : "flex-1")}
              />
            ))}
            {!disabled && (
              <button type="button" onClick={() => onChange(rows.filter((_, k) => k !== i))} className="grid w-10 shrink-0 place-items-center rounded-xl text-slate-ink hover:bg-light" aria-label="Remove">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ))}
        {!disabled && rows.length < max && (
          <button type="button" onClick={() => onChange([...rows, placeholders.map(() => "")])} className="inline-flex items-center gap-1 text-[13px] font-semibold text-navy-600">
            <Plus size={14} /> Add
          </button>
        )}
      </div>
    </div>
  );
}

/** Weekly hours: shown on the profile and used for the demo times learners can book. */
function HoursEditor({ value, zone, onChange, disabled, advisor }: { advisor: boolean; value: DayHours[]; zone: string | null; onChange: (v: DayHours[]) => void; disabled: boolean }) {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const put = (i: number, x: Partial<DayHours>) => onChange(value.map((h, k) => (k === i ? { ...h, ...x } : h)));
  return (
    <div data-testid="hours-editor">
      <p className="text-[13px] font-semibold text-navy">Weekly hours</p>
      <p className="text-[12px] text-slate-ink">{zone ? `In the instructor’s time zone: ${zoneName(zone, false)} (${nowIn(zone, false)} there now).` : "Choose the instructor’s time zone first, so learners get the right times."} {advisor ? "Learners book a paid session inside these hours and write their questions. No free demo." : "Learners can book a free 15-minute demo inside these hours."}</p>
      <div className="mt-2 divide-y divide-navy/[0.06]">
        {[1, 2, 3, 4, 5, 6, 0].map((day) => {
          const rows = value.map((h, i) => ({ h, i })).filter((x) => x.h.day === day);
          return (
            <div key={day} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <label className="flex w-32 items-center gap-2 text-[14px] font-medium text-navy">
                <input type="checkbox" checked={rows.length > 0} disabled={disabled} onChange={(e) => onChange(e.target.checked ? [...value, { day, from: "18:00", to: "21:00" }] : value.filter((h) => h.day !== day))} className="h-4 w-4 accent-[#002654]" /> {names[day]}
              </label>
              {rows.map(({ h, i }) => (
                <span key={i} className="flex items-center gap-2 text-[13px] text-slate-ink">
                  <input type="time" value={h.from} disabled={disabled} onChange={(e) => put(i, { from: e.target.value })} aria-label={`${names[day]} from`} className={cn(inputCls, "w-32")} /> to
                  <input type="time" value={h.to} disabled={disabled} onChange={(e) => put(i, { to: e.target.value })} aria-label={`${names[day]} to`} className={cn(inputCls, "w-32", h.to <= h.from && "border-maple")} />
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusCard({ d, info, edit, dirty, onChange }: { d: AdminInstructorDetail; info: TeacherAdminInfo | null; edit: boolean; dirty: boolean; onChange: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const missing = data.admin.teachers
    ? [...missingFor({ ...d, services: d.services ?? [] } as unknown as TeacherProfile).map((x) => FIELD[x].en.toLowerCase()), ...(info?.must_sign ? ["the signed agreement (only they can sign it)"] : [])]
    : ([!d.photo_path && "photo", !d.headline && "headline", !d.bio && "bio", d.years_teaching == null && "years teaching"].filter(Boolean) as string[]);
  const go = async (s: AdminInstructorDetail["status"]) => {
    if (s === "archived" && !window.confirm("Archive this instructor? Their profile disappears, conversations close and the dashboard link stops working.")) return;
    setBusy(s);
    try {
      await data.admin.instructorStatus(d.id, s);
      toast(s === "live" ? "Published: learners can see this instructor now" : s === "paused" ? "Paused: hidden from learners now, existing chats continue" : "Status changed");
      onChange();
    } catch (e) {
      toast(errorText((e as Error).message) ?? "Couldn’t change status", "error");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-[15px] font-semibold text-navy">Visibility</p>
      <p className="mt-1 text-[13px] text-slate-ink">
        {d.status === "live"
          ? `Live since ${fmtDate(d.published_at)}. Shown in the app now.`
          : d.status === "paused"
            ? info && !info.held ? "They hid their profile themselves. Learners already chatting can continue." : "Paused by the team: hidden from learners, and only the team can bring it back. Learners already chatting can continue."
            : d.status === "archived"
              ? "Archived: hidden, conversations closed."
              : d.review_at
                ? "Waiting for your check: see the top of this page."
                : "Draft: only staff can see it."}
      </p>
      {missing.length > 0 && d.status !== "live" && <p className="mt-2 rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] text-[#7a5600]">Still needed: {missing.join(", ")}.</p>}
      {dirty && <p className="mt-2 text-[12.5px] text-slate-ink">Save your changes before publishing.</p>}
      {edit && (
        <div className="mt-3 flex flex-wrap gap-2">
          {d.status !== "live" && d.status !== "archived" && !d.review_at && (
            <button type="button" disabled={!!busy || missing.length > 0 || dirty} onClick={() => go("live")} className={btnPrimary} data-testid="publish">
              {busy === "live" ? <Loader2 size={15} className="animate-spin" /> : <Power size={15} />} Publish
            </button>
          )}
          {d.status === "live" && (
            <button type="button" disabled={!!busy} onClick={() => go("paused")} className={btnGhost} data-testid="pause">
              Pause: hide from learners
            </button>
          )}
          {d.status === "archived" && (
            <button type="button" disabled={!!busy} onClick={() => go("draft")} className={btnGhost}>
              Restore as draft
            </button>
          )}
          {d.status !== "archived" && (
            <button type="button" disabled={!!busy} onClick={() => go("archived")} className={btnGhost}>
              Archive
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function PortalCard({ d, edit, onChange }: { d: AdminInstructorDetail; edit: boolean; onChange: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const run = async (what: "send" | "link" | "off") => {
    if (what !== "send" && d.has_portal && !window.confirm(what === "off" ? "Switch off the dashboard link? The instructor can’t open it any more." : "Make a new link? The old link stops working.")) return;
    setBusy(what);
    try {
      if (what === "send") {
        if (!d.email) throw new Error("no_email");
        await data.admin.instructorPortalSend(d.id, d.email);
        toast(`Dashboard link e-mailed to ${d.email}`);
      } else if (what === "link") {
        setLink((await data.admin.instructorPortalLink(d.id)).link);
      } else {
        await data.admin.instructorPortalRevoke(d.id);
        setLink(null);
        toast("Dashboard link switched off");
      }
      onChange();
    } catch (e) {
      toast(errorText((e as Error).message) ?? "Couldn’t do that", "error");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-navy">
        <Link2 size={16} /> Instructor dashboard
      </p>
      <p className="mt-1 text-[13px] text-slate-ink">
        {d.has_portal
          ? `Link active${d.portal_sent_at ? ` · sent ${fmtAgo(d.portal_sent_at)}${d.portal_sent_to ? ` to ${d.portal_sent_to}` : ""}` : ""} · opened ${d.portal_opens} ${d.portal_opens === 1 ? "time" : "times"}${d.portal_opened_at ? `, last ${fmtAgo(d.portal_opened_at)}` : ""}.`
          : "No link yet. The instructor uses it to chat with learners, schedule Google Meet sessions and share notes."}
      </p>
      {edit && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={!!busy || !d.email || d.status === "archived"} onClick={() => run("send")} className={btnPrimary} title={d.email ? "" : "Add an e-mail first"} data-testid="portal-send">
            {busy === "send" ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} {d.has_portal ? "Send a new link" : "Send dashboard link"}
          </button>
          <button type="button" disabled={!!busy || d.status === "archived"} onClick={() => run("link")} className={btnGhost}>
            {busy === "link" ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} Get link
          </button>
          {d.has_portal && (
            <button type="button" disabled={!!busy} onClick={() => run("off")} className={btnGhost}>
              Switch off
            </button>
          )}
        </div>
      )}
      {link && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-light p-2">
          <code className="min-w-0 flex-1 truncate text-[12px] text-navy">{link}</code>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(link).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className={btnGhost}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />} Copy
          </button>
        </div>
      )}
      <p className="mt-2 text-[11.5px] text-slate-ink">Personal link: anyone who has it can open this dashboard. A new link replaces the old one.</p>
    </Card>
  );
}

function ActivityCard({ d, edit, onChange }: { d: AdminInstructorDetail; edit: boolean; onChange: () => void }) {
  const toast = useToast();
  const s = d.stats;
  const yours = (at: string) => otherClock(at, knownZone(d.timezone) ?? myZone(), myZone(), false); // staff often sit in another zone than the teacher
  return (
    <>
      <Card className="p-4 sm:p-5">
        <p className="text-[15px] font-semibold text-navy">Activity</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["Learners", s.learners],
            ["Active 7 d", s.active_7d],
            ["Messages", s.messages],
            ["Sessions", s.sessions],
            ["Notes", s.notes],
            ["Unanswered", s.unanswered],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-light px-2 py-2.5">
              <p className="text-[18px] font-semibold text-navy">{v}</p>
              <p className="text-[11.5px] text-slate-ink">{k}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHead title="Hidden contact attempts" sub="Phone numbers, e-mails, links, other apps and outside payments are hidden from the other person automatically." />
        {d.flags.length === 0 ? (
          <Empty title="Nothing hidden" sub="Everyone is keeping it on Parlé 7." icon={<ShieldAlert size={20} />} />
        ) : (
          <ul className="max-h-[420px] divide-y divide-navy/[0.06] overflow-y-auto">
            {d.flags.map((f) => (
              <li key={f.message_id} className={cn("px-4 py-3", f.reviewed && "opacity-55")}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={f.sender === "instructor" ? "maple" : "navy"}>{f.sender === "instructor" ? "Instructor" : "Learner"}</Badge>
                  {f.reasons.map((r) => (
                    <Badge key={r} tone="gold">
                      {REASON[r] ?? r}
                    </Badge>
                  ))}
                  <span className="ml-auto text-[11.5px] text-slate-ink">{fmtAgo(f.created_at)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words rounded-lg bg-light px-2.5 py-2 text-[13px] text-navy">{f.excerpt}</p>
                {edit && !f.reviewed && (
                  <button
                    type="button"
                    onClick={async () => {
                      await data.admin.instructorFlagReviewed(f.message_id).catch(() => toast("Couldn’t save", "error"));
                      onChange();
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-navy-600"
                  >
                    <Check size={13} /> Mark reviewed
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHead title="Conversations" sub="Counts only: message text stays private between the instructor and the learner." />
        {d.threads.length === 0 ? (
          <Empty title="No learner has reached out yet" />
        ) : (
          <ul className="divide-y divide-navy/[0.06]">
            {d.threads.map((t) => (
              <li key={t.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/admin/users/${t.learner_id}`} className="truncate text-[14px] font-semibold text-navy hover:underline">
                    {t.learner_name || t.learner_email}
                  </Link>
                  <span className="shrink-0 text-[11.5px] text-slate-ink">{fmtAgo(t.last_message_at)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5 text-[11.5px]">
                  <Badge>{t.from_learner} from learner</Badge>
                  <Badge>{t.from_instructor} replies</Badge>
                  {t.sessions > 0 && <Badge tone="mint">{t.sessions} sessions</Badge>}
                  {t.notes > 0 && <Badge>{t.notes} notes</Badge>}
                  {t.flags > 0 && <Badge tone="maple">{t.flags} hidden</Badge>}
                  {t.instructor_unread > 0 && <Badge tone="gold">waiting for reply</Badge>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {d.sessions.length > 0 && (
        <Card>
          <CardHead title="Sessions" sub="Google Meet sessions scheduled from the dashboard." />
          <ul className="divide-y divide-navy/[0.06]">
            {d.sessions.slice(0, 20).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-[13px]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-navy">{s.title}</span>
                  <span className="text-slate-ink">
                    {inZone(s.starts_at, knownZone(d.timezone) ?? myZone(), false)}, {s.minutes} min, with {s.learner_name}
                    {yours(s.starts_at) && <span className="block">{yours(s.starts_at)} for you ({zoneName(myZone(), false)})</span>}
                  </span>
                </span>
                <Badge tone={s.status === "cancelled" ? "slate" : s.status === "done" ? "mint" : "navy"}>{s.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {d.review_list.length > 0 && (
        <Card>
          <CardHead title="Reviews" sub="From learners who had a session. Hide one only if it breaks the rules." />
          <ul className="divide-y divide-navy/[0.06]">
            {d.review_list.map((r) => (
              <li key={r.learner_id} className={cn("px-4 py-3", r.hidden && "opacity-55")}>
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-semibold text-navy">{r.name}</span>
                  <span className="inline-flex items-center gap-0.5 text-[12.5px] text-navy">
                    <Star size={12} className="text-[#F2B705]" fill="#F2B705" /> {r.rating}
                  </span>
                  {edit && (
                    <button
                      type="button"
                      onClick={async () => {
                        await data.admin.instructorReviewHide(d.id, r.learner_id, !r.hidden).catch(() => toast("Couldn’t save", "error"));
                        onChange();
                      }}
                      className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-navy-600"
                    >
                      <EyeOff size={12} /> {r.hidden ? "Show" : "Hide"}
                    </button>
                  )}
                </div>
                {r.body && <p className="mt-1 text-[13px] text-navy">{r.body}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
