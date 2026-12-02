import { Accessibility, Globe, PhoneCall, ShieldCheck } from 'lucide-react';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { SITE_LANGUAGES, type SiteLanguage } from '../i18n/translations';

export function GovTopBar() {
  const {
    language,
    setLanguage,
    t,
    fontScales,
    setGlobalScale,
    resetFontScales,
  } = useUiPreferences();

  return (
    <div className="w-full relative z-50">
      {/* Official Indian Tricolor Top Accent */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF9933] via-[#FFFFFF] to-[#138808]" />

      {/* GIGW 3.0 Official Government Utility Strip */}
      <div className="bg-[#0B2545] text-slate-200 border-b border-[#1A3A63]">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="font-semibold text-white tracking-wide">
              भारत सरकार <span className="text-slate-400 mx-1">|</span> {t('Government of India')}
            </span>
            <span className="hidden md:inline text-slate-400">•</span>
            <span className="hidden md:inline text-slate-300">
              {t('Ministry of Housing & Urban Affairs · Smart Cities Mission')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <a
              href="#main-content"
              className="hidden lg:inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
            >
              {t('Skip to Main Content')}
            </a>

            {/* Whole-Website Language Translator */}
            <div className="inline-flex items-center gap-1 rounded border border-[#244B7A] bg-[#10305A] px-2 py-0.5">
              <Globe className="h-3 w-3 text-amber-300 shrink-0" />
              <select
                aria-label="Website language translator"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SiteLanguage)}
                className="bg-transparent text-[11px] font-semibold text-white focus:outline-none cursor-pointer"
              >
                {SITE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#0B2545] text-white">
                    {l.native} ({l.label})
                  </option>
                ))}
              </select>
            </div>

            {/* Simple A- / A / A+ Font Size Controls */}
            <div
              className="inline-flex items-center gap-1 rounded border border-[#244B7A] bg-[#10305A] px-1.5 py-0.5"
              aria-label="Font size controls"
            >
              <Accessibility className="h-3 w-3 text-amber-300 mr-0.5" />
              <button
                type="button"
                onClick={() => setGlobalScale(fontScales.global - 10)}
                className="px-1 rounded text-[10px] font-bold text-slate-200 hover:bg-white hover:text-[#0B2545] transition"
                title="Decrease font size"
              >
                A-
              </button>
              <button
                type="button"
                onClick={resetFontScales}
                className={`px-1 rounded text-[10px] font-bold transition ${
                  fontScales.global === 100
                    ? 'bg-white text-[#0B2545]'
                    : 'text-slate-200 hover:bg-white hover:text-[#0B2545]'
                }`}
                title="Reset font size to 100%"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setGlobalScale(fontScales.global + 10)}
                className="px-1 rounded text-[10px] font-bold text-slate-200 hover:bg-white hover:text-[#0B2545] transition"
                title="Increase font size"
              >
                A+
              </button>
            </div>

            <span className="hidden lg:inline-flex items-center gap-1 text-emerald-300 font-medium">
              <ShieldCheck className="h-3 w-3" />
              GIGW 3.0
            </span>

            <span className="hidden sm:inline-flex items-center gap-1 text-amber-300 font-medium">
              <PhoneCall className="h-3 w-3" />
              {t('Helpline: 1969')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
