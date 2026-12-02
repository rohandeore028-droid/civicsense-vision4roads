import { Link } from 'react-router-dom';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const { t } = useUiPreferences();

  return (
    <footer className="border-t-4 border-[#FF9933] bg-[#0B2545] text-slate-300">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <BrandLogo variant="dark" />
            <p className="text-xs text-slate-300 max-w-xl">
              {t(
                'Content Owned & Managed by Smart City Civic Command Cell · Ministry of Housing & Urban Affairs (GIGW 3.0 Compliant Public Grievance Portal).'
              )}
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-300">
            <Link to="/" className="hover:text-white transition-colors">
              {t('Home')}
            </Link>
            <Link to="/login/citizen" className="hover:text-white transition-colors">
              {t('Lodge Grievance')}
            </Link>
            <Link to="/login/municipal" className="hover:text-white transition-colors">
              {t('Municipal Command')}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {t('AI Vision + NLP Engine Online')}
            </span>
          </nav>
        </div>

        <div className="mt-5 flex flex-col gap-2 border-t border-[#1A3A63] pt-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <div>
            © {new Date().getFullYear()} CivicSense National Urban Civic Redressal Portal. Designed
            for Citizen Transparency &amp; Rapid Municipal Dispatch.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>{t('Citizen Charter')} (24h–72h SLA)</span>
            <span>•</span>
            <span>{t('Helpline: 1969')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
