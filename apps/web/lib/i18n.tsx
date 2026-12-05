"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { localePath, routeForPath } from "./routes";

/** UI locales supported from day one (PRD §2.8). */
export type Locale = "en" | "fr";
export type Bi = { en: string; fr: string };

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (s: Bi) => string;
  /** Public pages only: the language comes from the URL; this gives the same page's URL in a language (for real links). */
  hrefFor?: (l: Locale) => string;
  /** This path in the current language (registered public pages map to their translated URL; elsewhere unchanged). */
  lp: (path: string) => string;
};

const I18nContext = createContext<Ctx | null>(null);
export const STORAGE_KEY = "n7.locale";
const LOCK = "n7LangLock";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** App-wide provider: the learner app keeps the language the person chose (device storage). */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "fr") setLocaleState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    // a public page under <LocaleScope> owns <html lang> (its language comes from the URL)
    if (document.documentElement.dataset[LOCK]) return;
    document.documentElement.lang = locale === "fr" ? "fr-CA" : "en-CA";
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }, []);

  const t = useCallback((s: Bi) => s[locale], [locale]);
  const lp = useCallback((p: string) => p, []);

  return <I18nContext.Provider value={{ locale, setLocale, t, lp }}>{children}</I18nContext.Provider>;
}

/** Remember a language choice for the app (sign-in, onboarding, dashboard). */
export function rememberLocale(l: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {}
}

/**
 * Public (indexable) pages: the language is fixed by the URL ("/pricing" = English, "/fr/tarifs" = French), so the server HTML
 * is already in the right language. The language switch is a real link to the other URL; device storage only remembers the
 * choice. A French page remembers "fr" so what follows (sign-in, onboarding, the app) stays in French.
 */
export function LocaleScope({ locale, path, children }: { locale: Locale; path: string; children: ReactNode }) {
  useIsoLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset[LOCK] = "1";
    html.lang = locale === "fr" ? "fr-CA" : "en-CA";
    if (locale === "fr") rememberLocale("fr");
    else {
      // someone who chose French before and lands on an English page goes to the same page in French (people only:
      // crawlers keep no storage, and choosing "EN" in the switch stores "en" first)
      try {
        const hit = routeForPath(window.location.pathname);
        if (hit && localStorage.getItem(STORAGE_KEY) === "fr") window.location.replace(hit.route.fr + window.location.search);
      } catch {}
    }
    return () => {
      delete html.dataset[LOCK];
    };
  }, [locale]);

  const value = useMemo<Ctx>(() => {
    const hit = routeForPath(path);
    const other = (l: Locale) => (hit ? hit.route[l] : l === "fr" ? "/fr" : "/");
    return {
      locale,
      t: (s: Bi) => s[locale],
      lp: (p: string) => localePath(p, locale),
      hrefFor: other,
      setLocale: (l: Locale) => {
        rememberLocale(l);
        if (l !== locale) window.location.assign(other(l));
      },
    };
  }, [locale, path]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/**
 * Staff tools (admin, examiner console) are always in English, whatever language the person uses in the learner app.
 * Their learner-app choice is left untouched (nothing is written to device storage).
 */
export function EnglishOnly({ children }: { children: ReactNode }) {
  const outer = useContext(I18nContext);
  const value = useMemo<Ctx>(
    () => ({ locale: "en", t: (s: Bi) => s.en, lp: (p: string) => p, setLocale: outer?.setLocale ?? (() => {}) }),
    [outer?.setLocale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
