"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** Marketing header: logo, two links, language, sign in, one red action. Solid French Blue once scrolled. */
export function Nav({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const light = tone === "light";
  const { t, lp } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 16);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const links = [
    { href: "/crs-calculator", label: t({ en: "CRS calculator", fr: "Calculateur SCG" }) },
    { href: "/pricing", label: t({ en: "Pricing", fr: "Tarifs" }) },
  ];

  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 transition-colors duration-300", light ? (scrolled || open ? "border-b border-ink-900/10 bg-white/95 backdrop-blur" : "bg-white/0") : scrolled || open ? "bg-ink-900" : "bg-transparent")}>
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-[72px] sm:px-6">
        <Link href={lp("/")} aria-label={t({ en: "Parlé 7 home", fr: "Accueil Parlé 7" })} className="rounded-lg">
          <Logo dark={!light} />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <div className="hidden items-center md:flex">
            {links.map((l) => (
              <Link key={l.href} href={lp(l.href)} className={cn("rounded-full px-3.5 py-2 text-[15px] font-semibold transition-colors", light ? "text-ink-900/75 hover:text-ink-900" : "text-white/75 hover:text-white")}>
                {l.label}
              </Link>
            ))}
          </div>
          <LocaleToggle dark={!light} className="ml-1" />
          <Link href="/sign-in" className={cn("hidden rounded-full px-3.5 py-2 text-[15px] font-semibold transition-colors sm:block", light ? "text-ink-900/85 hover:text-ink-900" : "text-white/85 hover:text-white")}>
            {t({ en: "Sign in", fr: "Connexion" })}
          </Link>
          <Link href="/sign-in?mode=signup" className="hidden rounded-full bg-maple px-5 py-2.5 text-[15px] font-bold text-white transition-colors hover:bg-[#b00f17] sm:block">
            {t({ en: "Start free", fr: "Commencer" })}
          </Link>
          <button onClick={() => setOpen(!open)} className={cn("rounded-full p-2 md:hidden", light ? "text-ink-900" : "text-white")} aria-label={t({ en: "Menu", fr: "Menu" })} aria-expanded={open}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>
      {open && (
        <div className={cn("px-4 pb-5 pt-2 md:hidden", light ? "border-t border-ink-900/10" : "border-t border-white/10")}>
          {links.map((l) => (
            <Link key={l.href} href={lp(l.href)} onClick={() => setOpen(false)} className={cn("block py-3 text-[17px] font-semibold", light ? "text-ink-900" : "text-white")}>
              {l.label}
            </Link>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/sign-in" className={cn("rounded-full border px-3 py-3 text-center text-[15px] font-semibold", light ? "border-ink-900/20 text-ink-900" : "border-white/25 text-white")}>
              {t({ en: "Sign in", fr: "Connexion" })}
            </Link>
            <Link href="/sign-in?mode=signup" className="rounded-full bg-maple px-3 py-3 text-center text-[15px] font-bold text-white">
              {t({ en: "Start free", fr: "Commencer" })}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
