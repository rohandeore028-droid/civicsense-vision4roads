import { useUiPreferences } from '../context/UiPreferencesContext';

export function BrandLogo({
  subtitle,
  variant = 'light',
}: {
  subtitle?: string;
  variant?: 'light' | 'dark';
}) {
  const { t } = useUiPreferences();
  const isDark = variant === 'dark';

  return (
    <div className="flex items-center gap-3">
      {/* Official National Smart City / Civic Emblem */}
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
          isDark
            ? 'border-amber-400/40 bg-[#10305A] text-amber-300'
            : 'border-[#0B2545]/20 bg-[#0B2545] text-amber-400 shadow-sm'
        }`}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M18.4 5.6l-4.2 4.2M9.8 14.2l-4.2 4.2" />
        </svg>
      </div>

      <div className="leading-tight">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-base font-extrabold tracking-tight ${
              isDark ? 'text-white' : 'text-[#0B2545]'
            }`}
          >
            CivicSense{' '}
            <span className={isDark ? 'text-amber-300' : 'text-[#1D4ED8]'}>
              Portal
            </span>
          </span>
          {subtitle && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isDark
                  ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                  : 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
              }`}
            >
              {t(subtitle)}
            </span>
          )}
        </div>
        <div
          className={`text-[10px] font-medium ${
            isDark ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          जन-सड़क निवारण एवं स्मार्ट सिटी कमांड • Urban Civic Redressal
        </div>
      </div>
    </div>
  );
}
