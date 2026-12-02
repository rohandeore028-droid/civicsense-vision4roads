import React, { createContext, useContext, useEffect, useState } from 'react';
import { translateText, type SiteLanguage } from '../i18n/translations';

export type SectionScaleKey = 'header' | 'main' | 'sidebar' | 'footer';

export interface SectionFontScales {
  global: number; // percentage, e.g. 100
  header: number;
  main: number;
  sidebar: number;
  footer: number;
}

const DEFAULT_SCALES: SectionFontScales = {
  global: 100,
  header: 100,
  main: 100,
  sidebar: 100,
  footer: 100,
};

interface UiPreferencesContextValue {
  language: SiteLanguage;
  setLanguage: (lang: SiteLanguage) => void;
  t: (text: string) => string;
  fontScales: SectionFontScales;
  setGlobalScale: (pct: number) => void;
  setSectionScale: (section: SectionScaleKey, pct: number) => void;
  resetFontScales: () => void;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(null);

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SiteLanguage>(() => {
    const saved = localStorage.getItem('civicsense_lang') as SiteLanguage | null;
    return saved || 'en';
  });

  const [fontScales, setFontScales] = useState<SectionFontScales>(() => {
    try {
      const raw = localStorage.getItem('civicsense_font_scales');
      if (raw) return { ...DEFAULT_SCALES, ...JSON.parse(raw) };
    } catch {
      // ignore invalid stored JSON
    }
    return DEFAULT_SCALES;
  });

  const setLanguage = (lang: SiteLanguage) => {
    setLanguageState(lang);
    localStorage.setItem('civicsense_lang', lang);
    document.documentElement.lang = lang;
  };

  const setGlobalScale = (pct: number) => {
    const clamped = Math.min(140, Math.max(80, pct));
    setFontScales((prev) => ({ ...prev, global: clamped }));
  };

  const setSectionScale = (section: SectionScaleKey, pct: number) => {
    const clamped = Math.min(140, Math.max(80, pct));
    setFontScales((prev) => ({ ...prev, [section]: clamped }));
  };

  const resetFontScales = () => {
    setFontScales(DEFAULT_SCALES);
  };

  useEffect(() => {
    localStorage.setItem('civicsense_font_scales', JSON.stringify(fontScales));
    const root = document.documentElement;
    // Scale root rem font-size by global scale (default 16px)
    root.style.fontSize = `${(16 * fontScales.global) / 100}px`;
    root.style.setProperty('--font-scale-global', String(fontScales.global / 100));
    root.style.setProperty('--font-scale-header', String(fontScales.header / 100));
    root.style.setProperty('--font-scale-main', String(fontScales.main / 100));
    root.style.setProperty('--font-scale-sidebar', String(fontScales.sidebar / 100));
    root.style.setProperty('--font-scale-footer', String(fontScales.footer / 100));
  }, [fontScales]);

  const t = (text: string) => translateText(language, text);

  return (
    <UiPreferencesContext.Provider
      value={{
        language,
        setLanguage,
        t,
        fontScales,
        setGlobalScale,
        setSectionScale,
        resetFontScales,
      }}
    >
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  const ctx = useContext(UiPreferencesContext);
  if (!ctx) {
    throw new Error('useUiPreferences must be used within UiPreferencesProvider');
  }
  return ctx;
}
