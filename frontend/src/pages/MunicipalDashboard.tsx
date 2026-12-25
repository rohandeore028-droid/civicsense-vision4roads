import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  Filter,
  LogOut,
  Map as MapIcon,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
  UserCheck,
  Wind,
  X,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { BrandLogo } from '../components/BrandLogo';
import { MunicipalIssuesMap } from '../components/CivicMaps';
import { GovTopBar } from '../components/GovTopBar';
import {
  IncidentVelocityChart,
  InfrastructureHealthCard,
  ResolutionGauge,
} from '../components/DashboardCharts';
import { DetectionOverlay } from '../components/DetectionOverlay';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import type {
  CivicClassMeta,
  CivicReport,
  MunicipalStats,
  ReportStatus,
  Severity,
} from '../types';

function timeAgo(iso: string) {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function MunicipalDashboard() {
  const { user, logout } = useAuth();
  const { t } = useUiPreferences();
  const [reports, setReports] = useState<CivicReport[]>([]);
  const [stats, setStats] = useState<MunicipalStats | null>(null);
  const [classes, setClasses] = useState<CivicClassMeta[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<ReportStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);

  // 2-Section Admin Switcher: 'map' (Live Map & Incidents) | 'analytics' (KPIs, Charts & Table)
  const [activeSection, setActiveSection] = useState<'map' | 'analytics'>('map');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [fitTrigger, setFitTrigger] = useState(0);

  // Filters
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [wardFilter, setWardFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Selected report for triage modal
  const [selected, setSelected] = useState<CivicReport | null>(null);
  const [editStatus, setEditStatus] = useState<ReportStatus>('Submitted');
  const [editSeverity, setEditSeverity] = useState<Severity>('Medium');
  const [editAssignedTo, setEditAssignedTo] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editResolvedImageUrl, setEditResolvedImageUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [saving, setSaving] = useState(false);

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [clsRes, repRes, statsRes] = await Promise.all([
        api.getClasses(),
        api.getReports({
          status: statusFilter,
          classId: classFilter,
          severity: severityFilter,
          department: departmentFilter,
          ward: wardFilter,
          search,
        }),
        api.getStats(),
      ]);
      setClasses(clsRes.classes);
      setDepartments(clsRes.departments || []);
      setStatuses(clsRes.statuses);
      setReports(repRes.reports);
      setStats(statsRes);
    } catch {
      // handled silently
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(false);
    const timer = setInterval(() => {
      loadDashboard(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [statusFilter, classFilter, severityFilter, departmentFilter, wardFilter]);

  const availableWards = Array.from(new Set(reports.map((r) => r.ward).filter(Boolean)));

  const handleResetFilters = () => {
    setDepartmentFilter('All');
    setWardFilter('All');
    setStatusFilter('All');
    setClassFilter('All');
    setSeverityFilter('All');
    setSearch('');
    setFitTrigger((n) => n + 1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadDashboard(false);
    setFitTrigger((n) => n + 1);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera requires HTTPS or localhost. Use Upload Photo instead.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Camera permission denied or no camera found. Use Upload Photo instead.');
    }
  };

  const handleUploadResolvedBlob = async (file: File | Blob, filename: string) => {
    setUploadingPhoto(true);
    setCameraError(null);
    try {
      const res = await api.uploadResolvedImage(file, filename);
      setEditResolvedImageUrl(res.imageUrl);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Failed to upload resolution photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
      setCameraError('Camera is still starting up. Please wait a second and tap Capture again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          stopCamera();
          handleUploadResolvedBlob(blob, `resolved_${Date.now()}.jpg`);
        } else {
          setCameraError('Could not capture photo from camera. Use Upload instead.');
        }
      },
      'image/jpeg',
      0.88
    );
  };

  const openInspector = (rep: CivicReport) => {
    stopCamera();
    setCameraError(null);
    setSelected(rep);
    setEditStatus(rep.status);
    setEditSeverity(rep.severity);
    setEditAssignedTo(rep.assignedTo || '');
    setEditNotes(rep.municipalNotes || '');
    setEditResolvedImageUrl(rep.resolvedImageUrl || null);
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await api.updateReport(selected.id, {
        status: editStatus,
        severity: editSeverity,
        assignedTo: editAssignedTo,
        municipalNotes: editNotes,
        resolvedImageUrl: editResolvedImageUrl,
      });
      setReports((prev) => prev.map((r) => (r.id === res.report.id ? res.report : r)));
      setSelected(res.report);
      const statsRes = await api.getStats();
      setStats(statsRes);
    } finally {
      setSaving(false);
    }
  };

  const critCount = reports.filter((r) => r.severity === 'Critical' && r.status !== 'Resolved').length;
  const medCount = reports.filter(
    (r) => (r.severity === 'Medium' || r.severity === 'High') && r.status !== 'Resolved'
  ).length;
  const lowCount = reports.filter((r) => r.severity === 'Low' && r.status !== 'Resolved').length;

  const alertReports = reports.filter(
    (r) => (r.severity === 'Critical' || r.primaryClassId === -1) && r.status !== 'Resolved'
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#F3F6FA] text-slate-900">
      <GovTopBar />

      {/* Official Municipal Command Header */}
      <header className="shrink-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-4">
            <BrandLogo subtitle="Municipal Command" />

            {/* 2-Section Switcher */}
            <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setActiveSection('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeSection === 'map'
                    ? 'bg-[#0B2545] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                {t('Live GIS Map')}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('analytics')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeSection === 'analytics'
                    ? 'bg-[#0B2545] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {t('Dashboard & Analytics')}
              </button>
            </div>

            {activeSection === 'map' && (
              <div className="hidden lg:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLeftOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    leftOpen
                      ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {leftOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
                  {t('Grievances')}
                </button>
                <button
                  type="button"
                  onClick={() => setRightOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    rightOpen
                      ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rightOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
                  {t('Telemetry')}
                </button>
              </div>
            )}
          </div>

          {/* Center Search */}
          <form onSubmit={handleSearchSubmit} className="hidden lg:block flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search locations, incidents, wards, or ticket IDs..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadDashboard(false)}
              className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:text-[#0B2545] transition"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {alertReports.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {alertReports.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-[#0B2545]">{t('Priority Alerts')}</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                    >
                      {t('Close')}
                    </button>
                  </div>
                  <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                    {alertReports.slice(0, 5).map((r) => (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => {
                          setNotifOpen(false);
                          openInspector(r);
                        }}
                        className="w-full text-left rounded-lg bg-slate-50 p-2.5 border border-slate-200 hover:border-[#1D4ED8]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold text-[#1D4ED8]">
                            {r.id} · P-{r.priorityScore ?? 50}
                          </span>
                          <SeverityBadge severity={r.severity} />
                        </div>
                        <p className="mt-1 text-xs font-bold text-[#0B2545]">{r.primaryClassName}</p>
                        <p className="text-[11px] text-slate-600 truncate">{r.location}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden xl:flex flex-col text-right px-2.5 border-x border-slate-200">
              <span className="text-xs font-bold text-[#0B2545]">{user?.name}</span>
              <span className="text-[10px] text-slate-500">
                No: {user?.phone || 'N/A'} · ID:{' '}
                <span className="font-mono font-semibold text-[#1D4ED8]">{user?.badgeId || 'MC-ADMIN'}</span> ·{' '}
                {user?.email}
              </span>
            </div>

            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('Sign Out')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: LIVE MAP & INCIDENTS */}
      {activeSection === 'map' && (
        <main id="main-content" className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
          {/* LEFT PANE: Live Civic Grievances */}
          {leftOpen && (
            <aside className="w-full lg:w-[300px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-3 flex flex-col gap-3 lg:overflow-hidden">
              <div className="space-y-2 border-b border-slate-200 pb-2.5 shrink-0">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#EA580C]" />
                    {t('Live Civic Grievances')}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[#1D4ED8]">{reports.length}</span>
                    <button
                      type="button"
                      onClick={() => setLeftOpen(false)}
                      className="hidden lg:inline-flex rounded border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:text-[#0B2545]"
                      title="Collapse panel"
                    >
                      <PanelLeftClose className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-700">
                  ● {critCount} {t('Critical')}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800">
                  ● {medCount} {t('Med/High')}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800">
                  ● {lowCount} {t('Low')}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 max-h-[360px] lg:max-h-none">
              {reports.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  {t('No grievances match current filters.')}
                </p>
              ) : (
                reports.map((rep) => (
                  <button
                    type="button"
                    key={rep.id}
                    onClick={() => openInspector(rep)}
                    className="w-full text-left rounded-xl border border-slate-200 bg-white p-3 hover:border-[#1D4ED8] hover:shadow-xs transition group space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <SeverityBadge severity={rep.severity} />
                        {(rep.reportCount ?? 1) > 1 && (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                            +{rep.reportCount} reports
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {timeAgo(rep.createdAt)}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-xs font-bold text-[#0B2545] group-hover:text-[#1D4ED8] transition truncate">
                          {rep.primaryClassName}
                        </h3>
                        <span className="font-mono text-[10px] font-bold text-[#1D4ED8] shrink-0">
                          P-{rep.priorityScore ?? 50}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[#EA580C]" />
                        {rep.location}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                      <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700 truncate max-w-[195px]">
                        {rep.department}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#1D4ED8]" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>
          )}

          {/* FULL-WIDTH MAP PANE WITH FILTERS */}
          <section className="flex-1 relative min-h-[480px] lg:min-h-0 bg-slate-200">
            {!leftOpen && (
              <button
                type="button"
                onClick={() => setLeftOpen(true)}
                className="hidden lg:inline-flex items-center gap-1 absolute left-3 bottom-4 z-[400] rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] shadow-md backdrop-blur hover:border-[#1D4ED8]"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                Show Grievances
              </button>
            )}
            {!rightOpen && (
              <button
                type="button"
                onClick={() => setRightOpen(true)}
                className="hidden lg:inline-flex items-center gap-1 absolute right-3 bottom-4 z-[400] rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] shadow-md backdrop-blur hover:border-[#1D4ED8]"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
                Show Telemetry
              </button>
            )}

            {/* Floating Map Filters */}
            <div className="absolute left-3 top-3 z-[400] rounded-xl border border-slate-200 bg-white/95 p-3.5 backdrop-blur shadow-lg space-y-2.5 w-[245px]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  {t('GIS Map Filters')}
                </span>
                <button
                  type="button"
                  onClick={() => setFitTrigger((n) => n + 1)}
                  title="Fit all pins on map"
                  className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] hover:bg-blue-100"
                >
                  <Crosshair className="h-3 w-3" />
                  {t('Fit')}
                </button>
              </div>

              {/* Multi-Filter Controls */}
              <div className="space-y-1.5">
                <select
                  value={departmentFilter}
                  onChange={(e) => {
                    setDepartmentFilter(e.target.value);
                    setFitTrigger((n) => n + 1);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="All">{t('All Departments')}</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>

                <select
                  value={wardFilter}
                  onChange={(e) => {
                    setWardFilter(e.target.value);
                    setFitTrigger((n) => n + 1);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="All">{t('All Wards')}</option>
                  {availableWards.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={severityFilter}
                    onChange={(e) => {
                      setSeverityFilter(e.target.value);
                      setFitTrigger((n) => n + 1);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="All">{t('Severity')}</option>
                    <option value="Critical">{t('Critical')}</option>
                    <option value="High">{t('High')}</option>
                    <option value="Medium">{t('Medium')}</option>
                    <option value="Low">{t('Low')}</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setFitTrigger((n) => n + 1);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="All">{t('Status')}</option>
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setFitTrigger((n) => n + 1);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="All">{t('All Issue Classes')}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {t('Reset All Filters')}
                </button>
              </div>
            </div>

            <MunicipalIssuesMap
              reports={reports}
              heightClass="h-full min-h-[480px]"
              onSelectReport={openInspector}
              fitTrigger={fitTrigger}
            />
          </section>

          {/* RIGHT PANE: Collapsible Telemetry & AI Predictions */}
          {rightOpen && (
            <aside className="w-full lg:w-[305px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white p-3 space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-[#0B2545]">{t('Telemetry & SLA')}</span>
                <button
                  type="button"
                  onClick={() => setRightOpen(false)}
                  className="hidden lg:inline-flex rounded border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:text-[#0B2545]"
                  title="Collapse panel"
                >
                  <PanelRightClose className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    {t('Incident Analytics')}
                  </h3>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {stats?.total ?? reports.length} {t('total')}
                  </span>
                </div>
                <IncidentVelocityChart reports={reports} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                    <Wind className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    {t('Civic Resolution Index')}
                  </h3>
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {t('Live SLA')}
                  </span>
                </div>
                <ResolutionGauge
                  resolved={stats?.byStatus['Resolved'] || 0}
                  total={stats?.total ?? reports.length}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  {t('Infrastructure Health')}
                </h3>
                <InfrastructureHealthCard reports={reports} stats={stats} />
              </div>
            </aside>
          )}
        </main>
      )}

      {/* SECTION 2: OPERATIONS DASHBOARD, ANALYTICS & COMPLAINT TABLE */}
      {activeSection === 'analytics' && (
        <main id="main-content" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-w-[1600px] w-full mx-auto">
          {/* KPI Summary Cards */}
          {stats && (
            <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500">{t('Total Grievances')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-[#0B2545]">{stats.total}</p>
                </div>
                <ShieldCheck className="h-5 w-5 text-[#1D4ED8]" />
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500">{t('Submitted')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">
                    {stats.byStatus['Submitted'] || 0}
                  </p>
                </div>
                <Clock className="h-5 w-5 text-[#1D4ED8]" />
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500">{t('Dispatched')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-indigo-700">
                    {stats.byStatus['Crew Dispatched'] || 0}
                  </p>
                </div>
                <Truck className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-rose-700">{t('Open Critical')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-rose-700">{stats.criticalCount}</p>
                </div>
                <AlertTriangle className="h-5 w-5 text-rose-600" />
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-amber-800">{t('Manual Review')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-amber-800">
                    {stats.manualInspectionCount ?? 0}
                  </p>
                </div>
                <Sparkles className="h-5 w-5 text-amber-600" />
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-800">{t('Resolved')}</span>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {stats.byStatus['Resolved'] || 0}
                  </p>
                </div>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
            </section>
          )}

          {/* 3-Column Analytics & AI Predictions */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0B2545] flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-[#1D4ED8]" />
                  {t('Incident Analytics')}
                </h3>
                <span className="text-xs font-bold text-emerald-700">
                  {stats?.total ?? reports.length} {t('total')}
                </span>
              </div>
              <p className="text-xs text-slate-500">{t('Severity & resolution curve')}</p>
              <IncidentVelocityChart reports={reports} />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0B2545] flex items-center gap-1.5">
                  <Wind className="h-4 w-4 text-[#1D4ED8]" />
                  {t('Civic Resolution Index')}
                </h3>
                <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {t('Live SLA')}
                </span>
              </div>
              <ResolutionGauge
                resolved={stats?.byStatus['Resolved'] || 0}
                total={stats?.total ?? reports.length}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B2545] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
                  {t('Infrastructure Health Prediction')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('AI-powered department risk & health scores')}
                </p>
              </div>
              <InfrastructureHealthCard reports={reports} stats={stats} />
            </div>
          </section>

          {/* Full Complaint Management Table */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B2545]">
                  <Filter className="h-3.5 w-3.5" /> {t('Filters:')}
                </span>
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="All">{t('All Departments')}</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={wardFilter}
                  onChange={(e) => setWardFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="All">{t('All Wards')}</option>
                  {availableWards.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="All">{t('All Statuses')}</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {t(s)}
                    </option>
                  ))}
                </select>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="All">{t('All Severities')}</option>
                  <option value="Critical">{t('Critical')}</option>
                  <option value="High">{t('High')}</option>
                  <option value="Medium">{t('Medium')}</option>
                  <option value="Low">{t('Low')}</option>
                </select>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 max-w-[200px]"
                >
                  <option value="All">{t('All Issue Classes')}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t('Reset Filters')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#0B2545] text-[11px] uppercase tracking-wider text-white">
                  <tr>
                    <th className="px-4 py-3">{t('Ticket ID')}</th>
                    <th className="px-4 py-3">{t('Grievance Category')}</th>
                    <th className="px-4 py-3">{t('Location & Ward')}</th>
                    <th className="px-4 py-3">{t('Department')}</th>
                    <th className="px-4 py-3">{t('Priority')}</th>
                    <th className="px-4 py-3">{t('Status')}</th>
                    <th className="px-4 py-3 text-right">{t('Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {reports.map((rep) => (
                    <tr
                      key={rep.id}
                      onClick={() => openInspector(rep)}
                      className="cursor-pointer hover:bg-blue-50/50"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#1D4ED8]">
                        <div className="flex items-center gap-1.5">
                          <span>{rep.id}</span>
                          {(rep.reportCount ?? 1) > 1 && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-sans text-[9px] font-bold text-amber-800">
                              +{rep.reportCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#0B2545]">{rep.primaryClassName}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {rep.location} · <span className="text-slate-500">{rep.ward}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{rep.department}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#0B2545]">
                            P-{rep.priorityScore ?? 50}
                          </span>
                          <SeverityBadge severity={rep.severity} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(rep);
                          }}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-[#1D4ED8] hover:bg-blue-100"
                        >
                          {t('Inspect')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      )}

      {/* Report Inspector Dialog */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                    {selected.id}
                  </span>
                  <StatusBadge status={selected.status} />
                  <SeverityBadge severity={selected.severity} />
                  <span className="font-mono text-[11px] font-bold text-[#0B2545]">
                    P-{selected.priorityScore ?? 50}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg font-extrabold text-[#0B2545]">{selected.primaryClassName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reported by <span className="text-slate-900 font-semibold">{selected.citizenName}</span>
                  {selected.citizenPhone ? ` · ${selected.citizenPhone}` : ''}
                  {selected.citizenEmail ? ` · ${selected.citizenEmail}` : ''} ·{' '}
                  {new Date(selected.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => {
                  stopCamera();
                  setSelected(null);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.imageUrl ? (
              <DetectionOverlay imageUrl={selected.imageUrl} detections={selected.detections} />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No image attached to this grievance.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="space-y-1">
                <span className="text-slate-500 font-semibold flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#EA580C]" /> Location &amp; Ward
                </span>
                <p className="font-bold text-[#0B2545]">{selected.location}</p>
                <p className="text-slate-600">{selected.ward}</p>
                {selected.coordinates && (
                  <p className="text-[11px] font-mono font-semibold text-[#1D4ED8] flex items-center gap-2 pt-0.5">
                    <span>
                      {selected.coordinates.lat}, {selected.coordinates.lng}
                    </span>
                    <a
                      href={`https://www.google.com/maps?q=${selected.coordinates.lat},${selected.coordinates.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-[#1D4ED8] font-sans"
                    >
                      Open in Maps
                    </a>
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 font-semibold flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8]" /> Department &amp; AI Confidence
                </span>
                <p className="font-bold text-[#0B2545]">{selected.department}</p>
                <p className="text-slate-600">
                  Confidence: {Math.round(selected.confidence * 100)}% ({selected.modelMode})
                </p>
              </div>

              {selected.coordinates && (
                <div className="sm:col-span-2 pt-1">
                  <MunicipalIssuesMap reports={[selected]} heightClass="h-44" />
                </div>
              )}

              {selected.conflictNote && (
                <div className="sm:col-span-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <span className="font-bold">Vision vs. Text Conflict: </span>
                  {selected.conflictNote}
                </div>
              )}

              {selected.description && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-600 font-semibold">Citizen Description:</span>
                    {selected.descriptionNlp && (
                      <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                        Language: {selected.descriptionNlp.detectedLanguage}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-900">{selected.description}</p>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveUpdate} className="space-y-4 border-t border-slate-200 pt-4">
              <h3 className="text-sm font-extrabold text-[#0B2545]">{t('Municipal Action & Dispatch')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('Update Status')}</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ReportStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('Severity Level')}</label>
                  <select
                    value={editSeverity}
                    onChange={(e) => setEditSeverity(e.target.value as Severity)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="Critical">{t('Critical')}</option>
                    <option value="High">{t('High')}</option>
                    <option value="Medium">{t('Medium')}</option>
                    <option value="Low">{t('Low')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('Assign Field Crew')}</label>
                  <input
                    type="text"
                    value={editAssignedTo}
                    onChange={(e) => setEditAssignedTo(e.target.value)}
                    placeholder="e.g., Roadways Squad B-4"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Resolution Notes
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Enter crew ETA, work order ID, or resolution summary..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0B2545]">
                      Resolved Proof Photo (Sent to Citizen)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Capture or upload an after-repair photo so the citizen can verify completion
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cameraOpen ? stopCamera : startCamera}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2545] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#133866]"
                    >
                      {cameraOpen ? <X className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                      {cameraOpen ? 'Close Camera' : 'Take Photo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadResolvedBlob(f, f.name);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </div>
                </div>

                {cameraError && <p className="text-xs text-amber-700">{cameraError}</p>}

                {cameraOpen && (
                  <div className="overflow-hidden rounded-xl border border-[#0B2545] bg-black">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full max-h-[240px] object-cover"
                    />
                    <div className="flex justify-center bg-[#0B2545] p-2.5">
                      <button
                        type="button"
                        onClick={captureFromCamera}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#EA580C] px-5 py-1.5 text-xs font-bold text-white"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Capture Resolved Photo
                      </button>
                    </div>
                  </div>
                )}

                {uploadingPhoto && (
                  <p className="text-xs font-semibold text-[#1D4ED8]">Uploading resolved photo...</p>
                )}

                {editResolvedImageUrl && (
                  <div className="relative overflow-hidden rounded-xl border border-emerald-300 bg-white">
                    <img
                      src={editResolvedImageUrl}
                      alt="Resolved proof"
                      className="max-h-52 w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setEditResolvedImageUrl(null)}
                      className="absolute right-2 top-2 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setSelected(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0B2545] px-5 py-2 text-xs font-bold text-white hover:bg-[#133866] disabled:opacity-50"
                >
                  {saving ? t('Saving Update...') : t('Save Municipal Update')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
