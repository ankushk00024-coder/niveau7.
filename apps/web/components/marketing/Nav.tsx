"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function Nav() {
  const { t } = useI18n();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));

  const links = [
    { href: "/#method", label: t({ en: "Method", fr: "Méthode" }) },
    { href: "/#weakest-link", label: t({ en: "Weakest link", fr: "Maillon faible" }) },
    { href: "/crs-calculator", label: t({ en: "CRS calculator", fr: "Calculateur SCG" }) },
    { href: "/accuracy", label: t({ en: "Accuracy", fr: "Précision" }) },
    { href: "/pricing", label: t({ en: "Pricing", fr: "Tarifs" }) },
  ];

  return (
    <motion.header
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-0 top-0 z-50 px-4 pt-3 sm:px-6"
    >
      <nav
        className={cn(
          "mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-3 py-2 transition-all duration-500 sm:px-4",
          scrolled ? "border border-white/10 bg-ink-900/75 shadow-[0_10px_40px_-10px_rgba(6,10,23,0.55)] backdrop-blur-xl backdrop-saturate-150" : "border border-transparent",
        )}
      >
        <Link href="/" aria-label="Niveau 7 home">
          <Logo dark />
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
              {l.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <LocaleToggle dark />
          <Link href="/sign-in" className="hidden rounded-full px-3.5 py-2 text-sm text-white/80 transition hover:text-white sm:block">
            {t({ en: "Sign in", fr: "Connexion" })}
          </Link>
          <Link
            href="/sign-in?mode=signup"
            className="hidden rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-900 shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_8px_30px_-6px_rgba(255,255,255,0.45)] transition hover:scale-[1.03] sm:block"
          >
            {t({ en: "Start free", fr: "Commencer" })}
          </Link>
          <button onClick={() => setOpen(!open)} className="rounded-full p-2 text-white md:hidden" aria-label="Menu" aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className="glass mx-auto mt-2 max-w-6xl rounded-2xl p-3 md:hidden"
          >
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-white/85 hover:bg-white/5">
                {l.label}
              </a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link href="/sign-in" className="rounded-xl border border-white/15 px-3 py-3 text-center text-sm text-white">
                {t({ en: "Sign in", fr: "Connexion" })}
              </Link>
              <Link href="/sign-in?mode=signup" className="rounded-xl bg-white px-3 py-3 text-center text-sm font-semibold text-ink-900">
                {t({ en: "Start free", fr: "Commencer" })}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
