import { useState } from 'react';
import { Accessibility, ChevronDown, Globe, PhoneCall, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  useUiPreferences,
  type SectionScaleKey,
} from '../context/UiPreferencesContext';
import { SITE_LANGUAGES, type SiteLanguage } from '../i18n/translations';

const SECTION_LABELS: Array<{ key: SectionScaleKey; label: string }> = [
  { key: 'header', label: 'Header & Navigation' },
  { key: 'main', label: 'Main Content & Cards' },
  { key: 'sidebar', label: 'Sidebars & Panels' },
  { key: 'footer', label: 'Footer' },
];

export function GovTopBar() {
  const {
    language,
    setLanguage,
    t,
    fontScales,
    setGlobalScale,
    setSectionScale,
    resetFontScales,
  } = useUiPreferences();

  const [fontPanelOpen, setFontPanelOpen] = useState(false);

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

            {/* Font Size Controller (Quick A-/A/A+ + Per-Section Popover) */}
            <div className="relative">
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
                <button
                  type="button"
                  onClick={() => setFontPanelOpen((v) => !v)}
                  className="ml-0.5 inline-flex items-center gap-0.5 rounded bg-[#18437A] px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-[#215599]"
                  title="Control font size per section"
                >
                  <span>{fontScales.global}%</span>
                  <ChevronDown className="h-2.5 w-2.5" />
                </button>
              </div>

              {fontPanelOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-extrabold text-[#0B2545]">
                      Font Size Controller
                    </span>
                    <button
                      type="button"
                      onClick={resetFontScales}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1D4ED8] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset All
                    </button>
                  </div>

                  {/* Global Scale Slider */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0B2545]">
                      <span>Whole Website Scale</span>
                      <span className="font-mono text-[#1D4ED8]">{fontScales.global}%</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={140}
                      step={5}
                      value={fontScales.global}
                      onChange={(e) => setGlobalScale(Number(e.target.value))}
                      className="w-full accent-[#0B2545]"
                    />
                  </div>

                  {/* Per-Section Sliders */}
                  <div className="border-t border-slate-200 pt-2.5 space-y-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Section-Wise Font Size
                    </span>
                    {SECTION_LABELS.map((sec) => (
                      <div key={sec.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                          <span>{sec.label}</span>
                          <span className="font-mono text-[10px] font-bold text-[#EA580C]">
                            {fontScales[sec.key]}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={80}
                          max={140}
                          step={5}
                          value={fontScales[sec.key]}
                          onChange={(e) => setSectionScale(sec.key, Number(e.target.value))}
                          className="w-full accent-[#EA580C]"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFontPanelOpen(false)}
                    className="w-full rounded-lg bg-[#0B2545] py-1.5 text-[11px] font-bold text-white hover:bg-[#133866]"
                  >
                    Done
                  </button>
                </div>
              )}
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
