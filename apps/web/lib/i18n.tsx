"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

/** UI locales supported from day one (PRD §2.8). */
export type Locale = "en" | "fr";
export type Bi = { en: string; fr: string };

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: (s: Bi) => string };

const I18nContext = createContext<Ctx | null>(null);
const STORAGE_KEY = "n7.locale";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "fr") setLocaleState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }, []);

  const t = useCallback((s: Bi) => s[locale], [locale]);

  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
