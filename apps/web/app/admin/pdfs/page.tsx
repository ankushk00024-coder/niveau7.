"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, FileStack, Loader2, Trash2, Upload } from "lucide-react";
import { data } from "@/lib/data";
import { Badge, Card, CardHead, Empty, ErrorBox, Skeleton, btnGhost, btnPrimary } from "@/components/admin/control/ui";
import { fmtDate, fmtNum } from "@/lib/admin/format";
import type { PdfPack } from "@/lib/types";

const EXAMS: { v: PdfPack["exam"]; l: string }[] = [
  { v: "both", l: "TEF + TCF" },
  { v: "TEF_CANADA", l: "TEF Canada" },
  { v: "TCF_CANADA", l: "TCF Canada" },
];
const SKILLS: { v: PdfPack["skill"]; l: string }[] = [
  { v: "mixed", l: "All skills" },
  { v: "listening", l: "Listening" },
  { v: "reading", l: "Reading" },
  { v: "writing", l: "Writing" },
  { v: "speaking", l: "Speaking" },
];
const LEVELS: PdfPack["level"][] = ["A1", "A2", "B1", "B2", "C1"];

/** Rough page count from the PDF's page objects (prefill only; staff can correct it). */
async function countPages(f: File): Promise<number | null> {
  try {
    const txt = new TextDecoder("latin1").decode(await f.arrayBuffer());
    const n = (txt.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
    return n > 0 && n <= 500 ? n : null;
  } catch {
    return null;
  }
}

const field = "mt-1 h-11 w-full rounded-xl border border-navy/15 bg-white px-3 text-[15px] text-navy focus:border-navy focus:outline-none";
const label = "block text-[13px] font-semibold text-slate-ink";

export default function PdfPacksAdmin() {
  const [packs, setPacks] = useState<PdfPack[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.listPdfPacks().then(setPacks).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);

  return (
    <div className="space-y-6" data-testid="admin-pdfs">
      <header>
        <h1 className="text-[1.7rem] font-bold text-navy">PDF question packs</h1>
        <p className="mt-1 max-w-2xl text-[14.5px] text-slate-ink">
          Packs are Pro only: learners on Pro (and staff) can open a file through a 5-minute signed link; nobody else can read the bucket. Only upload
          original material — never real exam questions.
        </p>
      </header>
      <AddPack onAdded={load} />
      <Card>
        <CardHead title="Packs" sub={packs ? `${packs.length} in total · ${packs.filter((p) => p.published).length} published` : undefined} />
        {err ? (
          <ErrorBox code={err} onRetry={load} />
        ) : !packs ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : packs.length === 0 ? (
          <Empty title="No packs yet" sub="Upload the first PDF above." icon={<FileStack size={22} />} />
        ) : (
          <ul className="divide-y divide-navy/10">
            {packs.map((p) => (
              <PackRow key={p.id} p={p} onChange={load} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function PackRow({ p, onChange }: { p: PdfPack; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function act(kind: string, fn: () => Promise<unknown>) {
    setBusy(kind);
    setMsg(null);
    try {
      await fn();
      onChange();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "FAILED");
    } finally {
      setBusy(null);
    }
  }
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="admin-pdf-row">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-navy">{p.title_en}</span>
          <Badge tone={p.published ? "mint" : "slate"}>{p.published ? "Published" : "Draft"}</Badge>
        </div>
        <div className="mt-0.5 text-[13px] text-slate-ink">
          {p.title_fr} · {EXAMS.find((x) => x.v === p.exam)?.l} · {SKILLS.find((x) => x.v === p.skill)?.l} · {p.level}
          {p.pages ? ` · ${p.pages} pages` : ""}
          {p.questions ? ` · ${p.questions} questions` : ""} · {fmtNum(p.downloads)} opens · added {fmtDate(p.created_at)}
        </div>
        {msg && <div className="mt-1 text-[13px] font-semibold text-maple">{msg}</div>}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" className={btnGhost} onClick={() => act("view", async () => window.open(await data.openPdfPack(p.id), "_blank", "noopener"))} disabled={!!busy}>
          {busy === "view" ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />} Preview
        </button>
        <button type="button" className={btnGhost} onClick={() => act("pub", () => data.savePdfPack({ id: p.id, published: !p.published }))} disabled={!!busy}>
          {busy === "pub" ? <Loader2 size={15} className="animate-spin" /> : p.published ? <EyeOff size={15} /> : <Upload size={15} />}
          {p.published ? "Unpublish" : "Publish"}
        </button>
        <button
          type="button"
          className={btnGhost + " text-maple"}
          onClick={() => window.confirm(`Delete “${p.title_en}” and its file? Learners lose access straight away.`) && act("del", () => data.deletePdfPack(p.id))}
          disabled={!!busy}
          aria-label={`Delete ${p.title_en}`}
        >
          {busy === "del" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
        </button>
      </div>
    </li>
  );
}

function AddPack({ onAdded }: { onAdded: () => void }) {
  const empty = { title_en: "", title_fr: "", summary_en: "", summary_fr: "", exam: "both" as PdfPack["exam"], skill: "mixed" as PdfPack["skill"], level: "B1" as PdfPack["level"], pages: "", questions: "", published: true };
  const [f, setF] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function pick(x: File | null) {
    setFile(x);
    setMsg(null);
    if (!x) return;
    if (x.type !== "application/pdf") return setMsg({ ok: false, text: "Choose a PDF file." });
    if (x.size > 25 * 1024 * 1024) return setMsg({ ok: false, text: "The file is over 25 MB." });
    const pages = await countPages(x);
    if (pages) set("pages", String(pages));
    if (!f.title_en) set("title_en", x.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").slice(0, 120));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setMsg({ ok: false, text: "Choose a PDF file." });
    if (f.title_en.trim().length < 3 || f.title_fr.trim().length < 3) return setMsg({ ok: false, text: "Add an English and a French title." });
    setBusy(true);
    setMsg(null);
    try {
      const up = await data.uploadPdfPack(file);
      await data.savePdfPack({
        title_en: f.title_en.trim(), title_fr: f.title_fr.trim(), summary_en: f.summary_en.trim(), summary_fr: f.summary_fr.trim(),
        exam: f.exam, skill: f.skill, level: f.level, pages: f.pages ? Number(f.pages) : null, questions: f.questions ? Number(f.questions) : null,
        file_path: up.path, size_bytes: up.size, published: f.published,
      });
      setF(empty);
      setFile(null);
      setInputKey((k) => k + 1);
      setMsg({ ok: true, text: f.published ? "Uploaded and published." : "Uploaded as a draft." });
      onAdded();
    } catch (e2) {
      setMsg({ ok: false, text: e2 instanceof Error ? (e2.message === "NOT_PDF" ? "That file isn’t a valid PDF." : e2.message) : "Upload failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHead title="Add a pack" sub="PDF only, up to 25 MB." />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="pdf-file" className={label}>
            File
          </label>
          <input key={inputKey} id="pdf-file" type="file" accept="application/pdf" onChange={(e) => pick(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-[14px] text-navy file:mr-3 file:h-10 file:rounded-xl file:border-0 file:bg-light file:px-4 file:font-semibold file:text-navy" data-testid="pdf-file" />
        </div>
        <div>
          <label htmlFor="t-en" className={label}>Title (English)</label>
          <input id="t-en" className={field} value={f.title_en} maxLength={120} onChange={(e) => set("title_en", e.target.value)} />
        </div>
        <div>
          <label htmlFor="t-fr" className={label}>Title (French)</label>
          <input id="t-fr" className={field} value={f.title_fr} maxLength={120} onChange={(e) => set("title_fr", e.target.value)} />
        </div>
        <div>
          <label htmlFor="s-en" className={label}>Short description (English)</label>
          <textarea id="s-en" className={field + " h-20 py-2"} value={f.summary_en} maxLength={400} onChange={(e) => set("summary_en", e.target.value)} />
        </div>
        <div>
          <label htmlFor="s-fr" className={label}>Short description (French)</label>
          <textarea id="s-fr" className={field + " h-20 py-2"} value={f.summary_fr} maxLength={400} onChange={(e) => set("summary_fr", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-5">
          <div>
            <label htmlFor="exam" className={label}>Exam</label>
            <select id="exam" className={field} value={f.exam} onChange={(e) => set("exam", e.target.value as PdfPack["exam"])}>
              {EXAMS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="skill" className={label}>Skill</label>
            <select id="skill" className={field} value={f.skill} onChange={(e) => set("skill", e.target.value as PdfPack["skill"])}>
              {SKILLS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="level" className={label}>Level</label>
            <select id="level" className={field} value={f.level} onChange={(e) => set("level", e.target.value as PdfPack["level"])}>
              {LEVELS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pages" className={label}>Pages</label>
            <input id="pages" type="number" min={1} max={500} className={field} value={f.pages} onChange={(e) => set("pages", e.target.value)} />
          </div>
          <div>
            <label htmlFor="qs" className={label}>Questions</label>
            <input id="qs" type="number" min={0} max={2000} className={field} value={f.questions} onChange={(e) => set("questions", e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <label className="flex items-center gap-2 text-[14.5px] text-navy">
            <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-5 w-5" /> Publish now (Pro learners see it straight away)
          </label>
          <div className="flex items-center gap-3">
            {msg && <span className={msg.ok ? "text-[14px] font-semibold text-[#2b7a0b]" : "text-[14px] font-semibold text-maple"} role="status">{msg.text}</span>}
            <button type="submit" className={btnPrimary} disabled={busy} data-testid="pdf-upload">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Upload
            </button>
          </div>
        </div>
      </form>
    </Card>
  );
}

