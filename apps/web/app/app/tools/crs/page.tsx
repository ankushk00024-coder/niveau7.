"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Loader2, Save } from "lucide-react";
import { CrsPanel, DEFAULT_CRS_FORM, parseCrs, type CrsForm } from "@/components/strategist/CrsPanel";
import { data } from "@/lib/data";
import { useActiveGoal } from "@/lib/useGoal";
import { useI18n } from "@/lib/i18n";

export default function CrsToolPage() {
  const { t } = useI18n();
  const { goal, setGoal } = useActiveGoal();
  const [form, setForm] = useState<CrsForm>(DEFAULT_CRS_FORM);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (goal === undefined || loaded) return;
    if (goal) {
      const t7 = Math.min(goal.target_nclc.listening, goal.target_nclc.reading, goal.target_nclc.writing, goal.target_nclc.speaking);
      setForm({
        ...DEFAULT_CRS_FORM,
        currentCrs: goal.current_crs != null ? String(goal.current_crs) : "",
        french: goal.french_estimate,
        target: t7 >= 9 ? 9 : t7 >= 8 ? 8 : 7,
        hasEnglishTest: goal.has_english_test ?? true,
        englishClbMin: goal.english_clb_min ?? 9,
        hasSpouse: goal.has_spouse ?? false,
      });
    }
    setLoaded(true);
  }, [goal, loaded]);

  const canSave = goal?.goal === "EXPRESS_ENTRY" && (form.currentCrs.trim() === "" || parseCrs(form.currentCrs) != null);

  async function save() {
    if (!goal) return;
    setSaving(true);
    const g = await data.updateGoal(goal.id, {
      current_crs: parseCrs(form.currentCrs),
      has_english_test: form.hasEnglishTest,
      english_clb_min: form.hasEnglishTest ? form.englishClbMin : null,
      has_spouse: form.hasSpouse,
      french_estimate: form.french,
    });
    setGoal(g);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }

  return (
    <div>
      <Link href="/app/plan" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Plan", fr: "Plan" })}
      </Link>
      <div className="mt-3 mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "CRS Impact Panel", fr: "Impact sur le SCG" })}</h1>
          <p className="mt-1 text-slate-ink">{t({ en: "What reaching your French target could do for your Express Entry score.", fr: "Ce que votre cible en français pourrait faire pour votre score Entrée express." })}</p>
        </div>
        {canSave && (
          <button onClick={save} disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-navy px-4 text-[14px] font-medium text-white transition hover:bg-navy-700">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {t({ en: "Save to my goal", fr: "Enregistrer dans mon objectif" })}
          </button>
        )}
      </div>
      {loaded ? <CrsPanel value={form} onChange={setForm} /> : <div className="h-96 animate-pulse rounded-[24px] bg-white" />}
      <AnimatePresence>
        {saved && (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="fixed left-1/2 top-4 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {t({ en: "Saved", fr: "Enregistré" })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
