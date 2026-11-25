"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Building2, LogOut, ShieldCheck } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { onBrand, type ShareScope } from "@/lib/b2b/cohort";
import { SCOPE_LABEL } from "@/components/b2b/bits";
import { Toggle } from "@/components/trust/bits";
import type { OrgMembership } from "@/lib/types";

/** Learner side of B2B: who follows my progress, and exactly what they can see. */
export function ConsultantCard() {
  const { t } = useI18n();
  const [m, setM] = useState<OrgMembership | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    data.getMembership().then(setM);
  }, []);
  if (!m) return null;
  const fg = onBrand(m.brand_color);
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white" data-testid="consultant-card">
      <div className="flex items-center gap-3 px-6 py-4" style={{ background: m.brand_color, color: fg }}>
        {m.logo_data_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.logo_data_url} alt="" className="h-9 w-9 rounded-xl bg-white object-contain p-1" />
        ) : (
          <Building2 size={20} />
        )}
        <div>
          <div className="text-[11px] opacity-75">{t({ en: "Your consultant", fr: "Votre consultant" })}</div>
          <div className="font-semibold">{m.org_name}</div>
        </div>
      </div>
      <div className="space-y-3.5 p-6">
        <p className="flex items-center gap-1.5 text-[13px] text-slate-ink">
          <ShieldCheck size={14} className="text-teal" /> {t({ en: "You decide what they can see:", fr: "Vous décidez de ce qu’ils voient :" })}
        </p>
        {(Object.keys(SCOPE_LABEL) as (keyof ShareScope)[]).map((k) => (
          <Toggle key={k} on={m.scope[k]} onChange={async (v) => setM(await data.updateMembershipScope({ ...m.scope, [k]: v }))} label={t(SCOPE_LABEL[k])} testId={`my-scope-${k}`} />
        ))}
        <AnimatePresence mode="wait">
          {!confirm ? (
            <button key="a" onClick={() => setConfirm(true)} className="inline-flex items-center gap-1.5 text-[13px] text-slate-ink hover:text-maple">
              <LogOut size={14} /> {t({ en: "Stop sharing and leave", fr: "Arrêter le partage et partir" })}
            </button>
          ) : (
            <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap items-center gap-2 rounded-xl bg-maple/[0.06] px-3 py-2 text-[13px] text-maple">
              {t({ en: `Leave ${m.org_name}? They’ll stop seeing anything.`, fr: `Quitter ${m.org_name} ? Ils ne verront plus rien.` })}
              <button
                onClick={async () => {
                  await data.leaveOrg();
                  setM(null);
                }}
                className="rounded-lg bg-maple px-3 py-1 font-semibold text-white"
              >
                {t({ en: "Leave", fr: "Partir" })}
              </button>
              <button onClick={() => setConfirm(false)} className="px-2 text-slate-ink">
                {t({ en: "Cancel", fr: "Annuler" })}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
