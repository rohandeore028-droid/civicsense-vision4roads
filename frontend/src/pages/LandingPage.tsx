import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Construction,
  FileSearch,
  Hammer,
  Languages,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Signpost,
  Sparkles,
  Trash2,
  Trees,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { BrandLogo } from '../components/BrandLogo';
import { MunicipalIssuesMap } from '../components/CivicMaps';
import { Footer } from '../components/Footer';
import { GovTopBar } from '../components/GovTopBar';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import type { CivicReport, ReportStatus } from '../types';

const CIVIC_TOPICS = [
  {
    name: 'Potholes & Cave-ins',
    dept: 'Roads & Highways',
    sla: '24 hrs',
    icon: Construction,
    color: 'text-orange-700 bg-orange-50 border-orange-200',
  },
  {
    name: 'Damaged Road Surface',
    dept: 'Roads & Highways',
    sla: '48 hrs',
    icon: Hammer,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    name: 'Garbage & Littering',
    dept: 'Sanitation & Waste',
    sla: '12 hrs',
    icon: Trash2,
    color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    name: 'Electric Poles & Wires',
    dept: 'Electrical & Grid',
    sla: '4 hrs',
    icon: Zap,
    color: 'text-rose-700 bg-rose-50 border-rose-200',
  },
  {
    name: 'Fallen Trees',
    dept: 'Disaster & Parks',
    sla: '6 hrs',
    icon: Trees,
    color: 'text-green-700 bg-green-50 border-green-200',
  },
  {
    name: 'Broken Road Signs',
    dept: 'Traffic & Enforcement',
    sla: '48 hrs',
    icon: Signpost,
    color: 'text-blue-700 bg-blue-50 border-blue-200',
  },
  {
    name: 'Illegal Parking',
    dept: 'Traffic & Enforcement',
    sla: '12 hrs',
    icon: Car,
    color: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    name: 'Damaged Concrete',
    dept: 'Civil Engineering',
    sla: '72 hrs',
    icon: Building2,
    color: 'text-slate-700 bg-slate-100 border-slate-300',
  },
  {
    name: 'Public Vandalism',
    dept: 'Municipal Enforcement',
    sla: '72 hrs',
    icon: ShieldAlert,
    color: 'text-purple-700 bg-purple-50 border-purple-200',
  },
  {
    name: 'Dead Animal Hazard',
    dept: 'Sanitation & Health',
    sla: '6 hrs',
    icon: AlertTriangle,
    color: 'text-red-700 bg-red-50 border-red-200',
  },
];

const REDRESSAL_STEPS = [
  {
    step: '01',
    title: 'Capture Photo & GPS',
    desc: 'Take a live photo or upload evidence and auto-pin your ward on the Satellite GIS map.',
    icon: Camera,
  },
  {
    step: '02',
    title: 'AI Vision + 12-Language NLP',
    desc: 'YOLO 10-class detector & multilingual voice/text NLP classify severity automatically.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Direct Ward Dispatch',
    desc: 'Ticket is routed straight to the concerned municipal engineer with a strict SLA timer.',
    icon: MapPin,
  },
  {
    step: '04',
    title: 'After-Repair Photo Proof',
    desc: 'Engineers upload a verified post-repair photo so citizens can inspect closure transparently.',
    icon: ClipboardCheck,
  },
];

const LIFECYCLE_STEPS: ReportStatus[] = ['Submitted', 'Under Review', 'Crew Dispatched', 'Resolved'];

type PublicReportItem = Awaited<ReturnType<typeof api.getPublicOverview>>['recentReports'][number];

export function LandingPage() {
  const { user } = useAuth();
  const { t } = useUiPreferences();
  const citizenTarget = user?.role === 'citizen' ? '/citizen' : '/login/citizen';
  const municipalTarget = user?.role === 'municipal' ? '/municipal' : '/login/municipal';

  const [overview, setOverview] = useState<{
    total: number;
    resolved: number;
    inProgress: number;
    submitted: number;
    wardsCount: number;
    recentReports: PublicReportItem[];
  } | null>(null);

  const [trackId, setTrackId] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedReport, setTrackedReport] = useState<PublicReportItem | null>(null);

  useEffect(() => {
    api
      .getPublicOverview()
      .then((res) => setOverview(res))
      .catch(() => {
        // Keep page functional even if backend is temporarily unreachable
      });
  }, []);

  const handleTrackSubmit = async (e: React.FormEvent, overrideId?: string) => {
    e.preventDefault();
    const idToSearch = (overrideId ?? trackId).trim();
    if (!idToSearch) return;
    if (overrideId) setTrackId(overrideId);
    setTracking(true);
    setTrackError(null);
    try {
      const res = await api.trackPublicReport(idToSearch);
      setTrackedReport(res.report);
    } catch (err) {
      setTrackedReport(null);
      setTrackError(err instanceof Error ? err.message : 'Unable to look up grievance.');
    } finally {
      setTracking(false);
    }
  };

  // Convert sanitized public reports into map-compatible shape for MunicipalIssuesMap
  const mapReports: CivicReport[] = (overview?.recentReports || [])
    .filter((r) => r.coordinates)
    .map((r) => ({
      id: r.id,
      citizenId: 'public',
      citizenName: 'Verified Citizen',
      primaryClassId: 0,
      primaryClassName: r.primaryClassName,
      department: r.department,
      confidence: 1,
      detections: [],
      description: '',
      location: r.location,
      ward: r.ward,
      coordinates: r.coordinates,
      imageUrl: null,
      resolvedImageUrl: r.resolvedImageUrl,
      status: r.status,
      severity: r.severity,
      assignedTo: '',
      municipalNotes: r.municipalNotes,
      modelMode: 'yolo',
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      resolvedAt: r.resolvedAt,
    }));

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-slate-900">
      <GovTopBar />

      {/* Official Government Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-700">
            <a href="#track" className="hover:text-[#1D4ED8] transition">
              {t('Track Status')}
            </a>
            <a href="#topics" className="hover:text-[#1D4ED8] transition">
              {t('Browse Civic Topics')}
            </a>
            <a href="#public-map" className="hover:text-[#1D4ED8] transition">
              {t('Live City Map')}
            </a>
            <a href="#process" className="hover:text-[#1D4ED8] transition">
              {t('Citizen Charter')}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to={citizenTarget}
              className="rounded-lg bg-[#EA580C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#C2410C] transition shadow-2xs"
            >
              {t('Lodge Grievance')}
            </Link>
            <Link
              to={municipalTarget}
              className="rounded-lg bg-[#0B2545] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#133866] transition"
            >
              {t('Officer Login')}
            </Link>
          </div>
        </div>
      </header>

      {/* CPGRAMS-Style Public Notice Strip */}
      <div className="border-b border-amber-200 bg-amber-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-950 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#EA580C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              {t('Public Notice')}
            </span>
            <span className="font-medium">
              {t(
                'Single-Window Urban Civic Grievance Portal (CPGRAMS + Swachhata + 311 Model) — Report issues in 12 Indian languages with mandatory photo-proof closure.'
              )}
            </span>
          </div>
          <span className="text-[11px] font-bold text-emerald-800">{t('● Helpline: 1969 (24×7)')}</span>
        </div>
      </div>

      <main id="main-content" className="flex-1">
        {/* HERO + INSTANT TICKET STATUS LOOKUP (CPGRAMS / NYC 311 Style) */}
        <section
          id="track"
          className="bg-gradient-to-br from-[#0B2545] via-[#103360] to-[#081C36] text-white border-b-4 border-[#138808]"
        >
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t('National Urban Civic Redressal & AI GIS Command')}
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-tight">
                  {t('Raise a Civic Issue.')}{' '}
                  <span className="text-amber-300">{t('Track Every Repair.')}</span>
                </h1>

                <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                  {t(
                    'Report potholes, broken streetlights, fallen trees, or sanitation hazards in seconds. Every complaint is verified by AI, pinned to the nearest Municipal Ward, and closed only with after-repair photo proof.'
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={citizenTarget}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#EA580C] px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-[#C2410C] transition"
                  >
                    <Camera className="h-4 w-4" />
                    {t('Report a Civic Issue Now')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={municipalTarget}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
                  >
                    <Building2 className="h-4 w-4" />
                    {t('Municipal Officer Command')}
                  </Link>
                </div>
              </div>

              {/* Right Panel: CPGRAMS / NYC311 Instant Ticket Status Lookup */}
              <div className="lg:col-span-5">
                <div className="rounded-xl border border-white/20 bg-white text-slate-900 p-5 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2">
                      <FileSearch className="h-4 w-4 text-[#1D4ED8]" />
                      <h2 className="text-sm font-extrabold text-[#0B2545]">
                        {t('Track Grievance Status')}
                      </h2>
                    </div>
                    <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                      {t('24×7 Live Lookup')}
                    </span>
                  </div>

                  <form onSubmit={(e) => handleTrackSubmit(e)} className="space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {t('Enter Grievance / Service Request ID')}
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={trackId}
                          onChange={(e) => setTrackId(e.target.value)}
                          placeholder="e.g., CIV-1001"
                          className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs font-mono text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={tracking}
                        className="rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-[#133866] disabled:opacity-60 transition"
                      >
                        {tracking ? t('Checking...') : t('View Status')}
                      </button>
                    </div>
                  </form>

                  {/* Recent public ticket quick-chips if available */}
                  {overview && overview.recentReports.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="text-slate-500 font-medium">{t('Recent IDs:')}</span>
                      {overview.recentReports.slice(0, 3).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={(e) => handleTrackSubmit(e, r.id)}
                          className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono font-bold text-[#1D4ED8] hover:bg-blue-50"
                        >
                          {r.id}
                        </button>
                      ))}
                    </div>
                  )}

                  {trackError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {trackError}
                    </div>
                  )}

                  {trackedReport && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#1D4ED8]">
                          {trackedReport.id}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <SeverityBadge severity={trackedReport.severity} />
                          <StatusBadge status={trackedReport.status} />
                        </div>
                      </div>
                      <div>
                        <div className="font-bold text-[#0B2545]">
                          {trackedReport.primaryClassName}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {trackedReport.ward} · {trackedReport.department}
                        </div>
                      </div>
                      {/* Mini Lifecycle Bar */}
                      <div className="grid grid-cols-4 gap-1 pt-1">
                        {LIFECYCLE_STEPS.map((step, idx) => {
                          const activeIdx = LIFECYCLE_STEPS.indexOf(trackedReport.status);
                          const done = activeIdx >= idx;
                          return (
                            <div key={step} className="text-center">
                              <div
                                className={`h-1.5 rounded-full ${
                                  done ? 'bg-[#1D4ED8]' : 'bg-slate-200'
                                }`}
                              />
                              <span
                                className={`mt-1 block text-[9px] ${
                                  done ? 'font-bold text-[#0B2545]' : 'text-slate-400'
                                }`}
                              >
                                {step}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {trackedReport.municipalNotes && (
                        <p className="rounded bg-white border border-slate-200 p-2 text-[11px] text-slate-700">
                          <span className="font-bold text-[#0B2545]">Officer Remark: </span>
                          {trackedReport.municipalNotes}
                        </p>
                      )}
                      {trackedReport.resolvedImageUrl && (
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-emerald-700">
                            ✓ After-Repair Proof Uploaded
                          </span>
                          <img
                            src={trackedReport.resolvedImageUrl}
                            alt="Resolved proof"
                            className="h-24 w-full rounded object-cover border border-emerald-200"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LIVE PUBLIC TRANSPARENCY STATS STRIP */}
        <section className="mx-auto max-w-6xl px-4 -mt-5 sm:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">
                {t('Total Grievances Lodged')}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#0B2545]">
                {overview ? overview.total : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">
                {t('Active / Under Dispatch')}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">
                {overview ? overview.inProgress + overview.submitted : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">
                {t('Resolved with Photo Proof')}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#15803D]">
                {overview ? overview.resolved : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">
                {t('Active Municipal Wards')}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#EA580C]">
                {overview ? overview.wardsCount : '—'}
              </div>
            </div>
          </div>
        </section>

        {/* NYC 311 / SWACHHATA STYLE CIVIC TOPIC GRID */}
        <section id="topics" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                {t('Select a Civic Issue Category')}
              </span>
              <h2 className="text-xl font-extrabold text-[#0B2545]">
                {t('What Issue Would You Like to Report?')}
              </h2>
            </div>
            <Link
              to={citizenTarget}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              {t('Open Full Reporting Portal →')}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {CIVIC_TOPICS.map((topic) => {
              const Icon = topic.icon;
              return (
                <Link
                  key={topic.name}
                  to={citizenTarget}
                  className="group rounded-xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[#1D4ED8] hover:shadow-md transition flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border ${topic.color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      <Clock className="h-2.5 w-2.5 text-[#EA580C]" />
                      {topic.sla}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold text-[#0B2545] group-hover:text-[#1D4ED8] transition">
                      {t(topic.name)}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">{topic.dept}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* LIVE PUBLIC NEIGHBORHOOD MAP & RECENT FEED (NYC 311 + FixMyStreet Style) */}
        <section id="public-map" className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                {t('Public Transparency GIS')}
              </span>
              <h2 className="text-xl font-extrabold text-[#0B2545]">
                {t('Live City Grievance Map & Recent Tickets')}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {t('Satellite & Dark GIS Enabled')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm min-h-[360px]">
              <MunicipalIssuesMap reports={mapReports} heightClass="h-[380px]" />
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-sm flex flex-col overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#0B2545]">
                  {t('Recent Public Grievances')}
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  {overview?.recentReports.length ?? 0}
                </span>
              </div>
              <div className="divide-y divide-slate-200 max-h-[330px] overflow-y-auto">
                {!overview || overview.recentReports.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                    <p className="font-semibold text-slate-700">{t('No public grievances logged yet.')}</p>
                    <Link
                      to={citizenTarget}
                      className="inline-flex items-center gap-1 text-[#EA580C] font-bold hover:underline"
                    >
                      {t('Be the first to report an issue →')}
                    </Link>
                  </div>
                ) : (
                  overview.recentReports.slice(0, 8).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={(e) => handleTrackSubmit(e, r.id)}
                      className="w-full text-left p-3.5 hover:bg-blue-50/50 transition space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                          {r.id}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="text-xs font-bold text-[#0B2545]">{r.primaryClassName}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[200px]">{r.ward}</span>
                        <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4-STEP REDRESSAL CHARTER */}
        <section id="process" className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                {t('Citizen Charter Workflow')}
              </span>
              <h2 className="text-xl font-extrabold text-[#0B2545]">
                {t('How Civic Redressal Works')}
              </h2>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Languages className="h-4 w-4 text-[#EA580C]" />
              {t('Supports Hindi, English, Kannada, Tamil, Telugu, Marathi & 6 more languages')}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {REDRESSAL_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-[#0B2545] px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                      STEP {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0B2545]">{t(item.title)}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
