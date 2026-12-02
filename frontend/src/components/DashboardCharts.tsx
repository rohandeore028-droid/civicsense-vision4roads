import { useUiPreferences } from '../context/UiPreferencesContext';
import type { CivicReport, MunicipalStats } from '../types';

export function IncidentVelocityChart({ reports }: { reports: CivicReport[] }) {
  const buckets = [
    { label: 'Low', val: reports.filter((r) => r.severity === 'Low').length },
    { label: 'Med', val: reports.filter((r) => r.severity === 'Medium').length },
    { label: 'High', val: reports.filter((r) => r.severity === 'High').length },
    { label: 'Crit', val: reports.filter((r) => r.severity === 'Critical').length },
    { label: 'Man', val: reports.filter((r) => r.primaryClassId === -1).length },
    { label: 'Done', val: reports.filter((r) => r.status === 'Resolved').length },
  ];

  const max = Math.max(2, ...buckets.map((b) => b.val));
  const w = 240;
  const h = 84;
  const pts = buckets.map((b, i) => {
    const x = 14 + (i / (buckets.length - 1)) * (w - 28);
    const y = h - 14 - (b.val / max) * (h - 28);
    return { x, y, ...b };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${h - 14} L ${pts[0].x} ${h - 14} Z`;

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="govBlueArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#govBlueArea)" />
        <path d={linePath} fill="none" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" />
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="3.4" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
            <text
              x={p.x}
              y={h - 1}
              textAnchor="middle"
              fill="#475569"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ResolutionGauge({
  resolved,
  total,
}: {
  resolved: number;
  total: number;
}) {
  const { t } = useUiPreferences();
  const pct = total > 0 ? Math.round((resolved / total) * 100) : 100;
  const r = 44;
  const halfCirc = Math.PI * r;
  const dash = (pct / 100) * halfCirc;
  const gaugeColor = pct >= 70 ? '#10B981' : pct >= 40 ? '#F59E0B' : '#EF4444';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-40 h-24">
        <svg viewBox="0 0 120 70" className="w-full h-full">
          <path
            d="M 16 60 A 44 44 0 0 1 104 60"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 16 60 A 44 44 0 0 1 104 60"
            fill="none"
            stroke={gaugeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${halfCirc}`}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-2xl font-extrabold text-[#0B2545] leading-none">{pct}%</span>
          <span className="text-[10px] font-medium text-slate-500 mt-1">{t('SLA Index')}</span>
        </div>
      </div>
    </div>
  );
}

export function InfrastructureHealthCard({
  reports,
  stats,
}: {
  reports: CivicReport[];
  stats: MunicipalStats | null;
}) {
  const { t } = useUiPreferences();
  const roadsOpen = reports.filter(
    (r) => r.department === 'Roads & Highways' && r.status !== 'Resolved'
  ).length;
  const elecOpen = reports.filter(
    (r) => r.department === 'Electrical & Public Property' && r.status !== 'Resolved'
  ).length;
  const sanOpen = reports.filter(
    (r) => r.department === 'Sanitation & Waste Management' && r.status !== 'Resolved'
  ).length;

  const roadHealth = Math.max(15, 100 - roadsOpen * 12);
  const elecHealth = Math.max(15, 100 - elecOpen * 15);
  const sanHealth = Math.max(15, 100 - sanOpen * 10);

  const rows = [
    {
      title: 'Roads & Potholes',
      sub: `${roadsOpen} open incident(s)`,
      score: roadHealth,
      badge: `${100 - roadHealth}% risk`,
      barColor: roadHealth >= 75 ? '#10B981' : roadHealth >= 50 ? '#F59E0B' : '#EF4444',
    },
    {
      title: 'Electrical & Poles',
      sub: `${elecOpen} open incident(s)`,
      score: elecHealth,
      badge: `${elecHealth}% health`,
      barColor: elecHealth >= 75 ? '#10B981' : '#F59E0B',
    },
    {
      title: 'Sanitation & Waste',
      sub: `${sanOpen} open · ${stats?.manualInspectionCount ?? 0} manual`,
      score: sanHealth,
      badge: `${sanHealth}% health`,
      barColor: sanHealth >= 75 ? '#22D3EE' : '#F59E0B',
    },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.title} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <div>
              <p className="font-semibold text-[#0B2545]">{t(row.title)}</p>
              <p className="text-[10px] text-slate-500">{row.sub}</p>
            </div>
            <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
              {row.score}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${row.score}%`, backgroundColor: row.barColor }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
