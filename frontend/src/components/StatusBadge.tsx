import { useUiPreferences } from '../context/UiPreferencesContext';
import type { ReportStatus, Severity } from '../types';

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useUiPreferences();
  const styles: Record<ReportStatus, string> = {
    Submitted: 'bg-blue-50 text-blue-800 border-blue-200',
    'Under Review': 'bg-amber-50 text-amber-800 border-amber-200',
    'Crew Dispatched': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        styles[status] || styles.Submitted
      }`}
    >
      {t(status)}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const { t } = useUiPreferences();
  const styles: Record<Severity, string> = {
    Critical: 'bg-rose-600 text-white border-rose-700',
    High: 'bg-orange-600 text-white border-orange-700',
    Medium: 'bg-amber-100 text-amber-900 border-amber-300',
    Low: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${
        styles[severity] || styles.Medium
      }`}
    >
      {t(severity)}
    </span>
  );
}
