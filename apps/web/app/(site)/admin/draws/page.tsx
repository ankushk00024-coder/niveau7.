"use client";

import { isFrenchDraw } from "@/lib/core/draws";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { parseDate } from "@/lib/core/rules";
import type { DrawEvent, DrawInput } from "@/lib/types";
import { cn } from "@/lib/cn";

const CATEGORIES = ["French-language proficiency", "Canadian Experience Class", "General", "Provincial Nominee Program", "Healthcare and social services", "STEM", "Trades", "Other"];
type FormState = { draw_date: string; category: string; invitations: string; crs_cutoff: string; source_url: string };
const EMPTY: FormState = { draw_date: "", category: CATEGORIES[0], invitations: "", crs_cutoff: "", source_url: "" };

function validate(f: FormState): Partial<Record<keyof FormState, string>> {
  const e: Partial<Record<keyof FormState, string>> = {};
  if (!parseDate(f.draw_date)) e.draw_date = "Pick a valid date";
  if (!f.category.trim()) e.category = "Required";
  const inv = Number(f.invitations);
  if (!f.invitations || !Number.isInteger(inv) || inv < 1 || inv > 100000) e.invitations = "Whole number, 1–100,000";
  const cut = Number(f.crs_cutoff);
  if (!f.crs_cutoff || !Number.isInteger(cut) || cut < 1 || cut > 1200) e.crs_cutoff = "Whole number, 1–1,200";
  if (f.source_url && !/^https:\/\/[^\s]+\.[^\s]+$/.test(f.source_url)) e.source_url = "Must be an https:// link";
  return e;
}

export default function DrawsAdminPage() {
  const [rows, setRows] = useState<DrawEvent[] | null>(null);
  const [editing, setEditing] = useState<DrawEvent | "new" | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = () => data.listDraws().then(setRows);
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(id);
  }, [flash]);

  async function remove(id: string) {
    await data.deleteDraw(id);
    setConfirmDel(null);
    await load();
    setFlash("Draw deleted");
  }

  return (
    <div>
      <PageHead
        title="Express Entry draws"
        sub="Entered by staff, shown to learners as informational context in the CRS Impact Panel. French-category draws power the cut-off list."
        right={
          <button onClick={() => setEditing("new")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-medium text-white transition hover:bg-navy-700">
            <Plus size={16} /> Add draw
          </button>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13.5px]">
            <thead className="border-b border-navy/[0.06] bg-light/60 text-[11.5px] uppercase tracking-wider text-slate-ink">
              <tr>
                {["Date", "Category", "Invitations", "CRS cut-off", "Source", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!rows &&
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3">
                      <div className="h-5 animate-pulse rounded bg-navy/[0.05]" />
                    </td>
                  </tr>
                ))}
              {rows?.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center text-slate-ink">
                    No draws yet. Add the latest one so learners see real cut-offs.
                  </td>
                </tr>
              )}
              <AnimatePresence initial={false}>
                {rows?.map((r) => (
                  <motion.tr key={r.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 30 }} className="border-b border-navy/[0.04] hover:bg-light/50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-navy">{r.draw_date}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", /french/i.test(r.category) ? "bg-maple/10 text-maple" : "bg-navy/[0.05] text-navy")}>{r.category}</span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-navy">{r.invitations.toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-[15px] font-semibold tabular-nums text-navy">{r.crs_cutoff}</td>
                    <td className="px-4 py-3">
                      {r.source_url ? (
                        <a href={r.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal hover:underline">
                          link <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-slate-ink/60">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {confirmDel === r.id ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-[12.5px] text-slate-ink">Delete?</span>
                          <button onClick={() => remove(r.id)} className="rounded-lg bg-maple px-2.5 py-1 text-[12px] font-medium text-white">
                            Yes
                          </button>
                          <button onClick={() => setConfirmDel(null)} className="rounded-lg px-2 py-1 text-[12px] text-slate-ink hover:bg-light">
                            No
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex gap-1">
                          <button onClick={() => setEditing(r)} className="rounded-lg p-2 text-slate-ink hover:bg-light hover:text-navy" aria-label={`Edit draw ${r.draw_date}`}>
                            <Pencil size={15} />
                          </button>
                          <button onClick={() => setConfirmDel(r.id)} className="rounded-lg p-2 text-slate-ink hover:bg-maple/10 hover:text-maple" aria-label={`Delete draw ${r.draw_date}`}>
                            <Trash2 size={15} />
                          </button>
                        </span>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {editing && (
          <DrawForm
            key={editing === "new" ? "new" : editing.id}
            initial={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={async (msg) => {
              setEditing(null);
              await load();
              setFlash(msg);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flash && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {flash}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DrawForm({ initial, onClose, onSaved }: { initial: DrawEvent | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [f, setF] = useState<FormState>(
    initial ? { draw_date: initial.draw_date, category: initial.category, invitations: String(initial.invitations), crs_cutoff: String(initial.crs_cutoff), source_url: initial.source_url ?? "" } : EMPTY,
  );
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = validate(f);
  const valid = Object.keys(errors).length === 0;
  const set = (k: keyof FormState, v: string) => setF({ ...f, [k]: v });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    const input: DrawInput = { draw_date: f.draw_date, category: f.category.trim(), invitations: Number(f.invitations), crs_cutoff: Number(f.crs_cutoff), source_url: f.source_url.trim() || null };
    if (initial) await data.updateDraw(initial.id, input);
    else await data.createDraw(input);
    setBusy(false);
    onSaved(initial ? "Draw updated" : isFrenchDraw(input.category) ? "Draw added · draw-day event sent to eligible Express Entry learners" : "Draw added");
  }

  const err = (k: keyof FormState) => touched && errors[k] && <p className="mt-1 text-[12px] text-maple">{errors[k]}</p>;
  const cls = (k: keyof FormState) => cn("h-11 w-full rounded-xl border bg-white px-3.5 text-[14px] text-navy outline-none transition focus:ring-4 focus:ring-teal/10", touched && errors[k] ? "border-maple/50" : "border-navy/10 focus:border-teal/50");

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm" />
      <motion.form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? "Edit draw" : "Add draw"}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-navy/[0.06] p-5">
          <h2 className="text-lg font-semibold text-navy">{initial ? "Edit draw" : "Add draw"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-light" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-navy">Draw date</span>
            <input type="date" value={f.draw_date} onChange={(e) => set("draw_date", e.target.value)} className={cls("draw_date")} />
            {err("draw_date")}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-navy">Category</span>
            <select value={CATEGORIES.includes(f.category) ? f.category : "Other"} onChange={(e) => set("category", e.target.value)} className={cls("category")}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {err("category")}
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-navy">Invitations</span>
              <input inputMode="numeric" value={f.invitations} onChange={(e) => set("invitations", e.target.value.replace(/\D/g, "").slice(0, 6))} className={cn(cls("invitations"), "font-mono")} placeholder="3000" />
              {err("invitations")}
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-navy">CRS cut-off</span>
              <input inputMode="numeric" value={f.crs_cutoff} onChange={(e) => set("crs_cutoff", e.target.value.replace(/\D/g, "").slice(0, 4))} className={cn(cls("crs_cutoff"), "font-mono")} placeholder="412" />
              {err("crs_cutoff")}
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-navy">Source URL (IRCC rounds page)</span>
            <input value={f.source_url} onChange={(e) => set("source_url", e.target.value)} className={cls("source_url")} placeholder="https://www.canada.ca/…" />
            {err("source_url")}
          </label>
          <p className="rounded-xl bg-light p-3 text-[12.5px] text-slate-ink">Learners see the three most recent French-category draws. Double-check numbers against the official IRCC page before saving.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-navy/[0.06] p-4">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-[13.5px] text-slate-ink hover:bg-light">
            Cancel
          </button>
          <button type="submit" disabled={busy || (touched && !valid)} className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-navy-700 disabled:opacity-40">
            {busy && <Loader2 size={15} className="animate-spin" />} {initial ? "Save" : "Add draw"}
          </button>
        </div>
      </motion.form>
    </>
  );
}
