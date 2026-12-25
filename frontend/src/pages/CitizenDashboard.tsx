import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Languages,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUiPreferences } from '../context/UiPreferencesContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationPickerMap } from '../components/CivicMaps';
import { DetectionOverlay } from '../components/DetectionOverlay';
import { GovTopBar } from '../components/GovTopBar';
import { StatusBadge } from '../components/StatusBadge';
import type { CivicReport, DetectionResponse, NlpAnalysis } from '../types';

const INDIAN_VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'mr-IN', label: 'मराठी (Marathi)' },
  { code: 'bn-IN', label: 'বাংলা (Bengali)' },
  { code: 'gu-IN', label: 'ગુજરાતી (Gujarati)' },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)' },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'or-IN', label: 'ଓଡ଼ିଆ (Odia)' },
  { code: 'ur-IN', label: 'اردو (Urdu)' },
];

const PROCESS_STEPS = ['Submitted', 'Under Review', 'Crew Dispatched', 'Resolved'] as const;

function StatusPipelineGraph({ status }: { status: CivicReport['status'] }) {
  const { t } = useUiPreferences();
  if (status === 'Rejected') {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold text-rose-800">
        {t('Rejected')}
      </div>
    );
  }

  const activeIdx = Math.max(0, PROCESS_STEPS.indexOf(status as (typeof PROCESS_STEPS)[number]));
  const progressPct = (activeIdx / (PROCESS_STEPS.length - 1)) * 100;

  return (
    <div className="pt-1.5 pb-0.5">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-0 right-0 top-2 h-0.5 rounded-full bg-slate-200" />
        <div
          className="absolute left-0 top-2 h-0.5 rounded-full bg-[#1D4ED8] transition-all duration-500"
          style={{ width: `${progressPct}%` }}
        />

        {PROCESS_STEPS.map((step, idx) => {
          const completed = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div key={step} className="relative z-10 flex flex-col items-center">
              <div
                className={`flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-bold transition ${
                  completed
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-slate-300 bg-white text-slate-400'
                } ${isCurrent ? 'ring-3 ring-blue-100' : ''}`}
              >
                {idx + 1}
              </div>
              <span
                className={`mt-1 text-[9px] whitespace-nowrap ${
                  isCurrent
                    ? 'text-[#1D4ED8] font-bold'
                    : completed
                    ? 'text-slate-700 font-medium'
                    : 'text-slate-400'
                }`}
              >
                {t(step)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CitizenDashboard() {
  const { user, logout } = useAuth();
  const { t } = useUiPreferences();
  const [reports, setReports] = useState<CivicReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportFilter, setReportFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [detectionResult, setDetectionResult] = useState<DetectionResponse | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number>(1);
  const [location, setLocation] = useState('');
  const [ward, setWard] = useState(user?.ward || 'Ward 14 - Indiranagar');
  const [coordinates, setCoordinates] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);
  const [mapZoomTrigger, setMapZoomTrigger] = useState(0);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<
    Array<{ lat: number; lng: number; location: string; ward: string }>
  >([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const geoSeqRef = useRef(0);
  const [description, setDescription] = useState('');
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [nlpInfo, setNlpInfo] = useState<NlpAnalysis | null>(null);
  const recognitionRef = useRef<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<CivicReport | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  const loadData = async (silent = false) => {
    if (!silent) setLoadingReports(true);
    try {
      const repRes = await api.getReports();
      setReports(repRes.reports);
    } catch {
      // handled silently
    } finally {
      if (!silent) setLoadingReports(false);
    }
  };

  useEffect(() => {
    loadData(false);
    const timer = setInterval(() => {
      loadData(true);
    }, 15000);
    return () => {
      clearInterval(timer);
      stopCamera();
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    const trimmed = description.trim();
    if (!trimmed) {
      setNlpInfo(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .analyzeDescription(trimmed)
        .then((res) => setNlpInfo(res))
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [description]);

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
      setCameraError(
        'Live camera requires HTTPS or localhost. Please use the Upload button to choose or take a photo.'
      );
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
      setCameraError(
        'Camera permission denied or no camera detected. You can use Upload or drag & drop a photo instead.'
      );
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
          handleAnalyzeBlob(blob, `camera_${Date.now()}.jpg`);
        } else {
          setCameraError('Could not capture photo from camera. Please try Upload instead.');
        }
      },
      'image/jpeg',
      0.88
    );
  };

  const resizeImageForUpload = (file: File | Blob, maxDim = 1280): Promise<Blob> =>
    new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const needsResize = img.width > maxDim || img.height > maxDim;
        const needsCompress = file.size > 1.5 * 1024 * 1024 || file.type !== 'image/jpeg';
        if (!needsResize && !needsCompress) {
          resolve(file);
          return;
        }
        const scale = needsResize ? Math.min(maxDim / img.width, maxDim / img.height) : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.84);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });

  const handleAnalyzeBlob = async (file: File | Blob, filename: string) => {
    setAnalyzing(true);
    setDetectError(null);
    setSubmittedReport(null);
    if (!location.trim() && !locatingGps) {
      handleUseGps();
    }
    try {
      const optimized = await resizeImageForUpload(file);
      const res = await api.detectIssue(optimized, filename);
      setDetectionResult(res);
      if (res.recommended) {
        setSelectedClassId(res.recommended.classId);
      }
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Failed to analyze image');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    handleAnalyzeBlob(file, file.name);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      handleAnalyzeBlob(file, file.name);
    }
  };

  const handleManualPinSelect = async (lat: number, lng: number) => {
    const seq = ++geoSeqRef.current;
    setCoordinates({ lat, lng });
    setLocation(`${lat}, ${lng}`);
    setWard(`Nearest Ward (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
    try {
      const geo = await api.reverseGeocode(lat, lng);
      if (seq !== geoSeqRef.current) return;
      if (geo.location) setLocation(geo.location);
      if (geo.ward) setWard(geo.ward);
    } catch {
      // Keep lat, lng fallback
    }
  };

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = placeQuery.trim();
    if (q.length < 2) return;
    setSearchingPlace(true);
    setDetectError(null);
    try {
      const res = await api.searchLocation(q);
      setPlaceResults(res.results || []);
      if (!res.results || res.results.length === 0) {
        setDetectError('No matching street or landmark found. Try a broader area name.');
      }
    } catch {
      setDetectError('Place search is temporarily unavailable. Click on the map to pin.');
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleSelectSearchResult = (item: {
    lat: number;
    lng: number;
    location: string;
    ward: string;
  }) => {
    geoSeqRef.current++;
    setCoordinates({ lat: item.lat, lng: item.lng });
    setMapZoomTrigger((n) => n + 1);
    setLocation(item.location);
    setWard(item.ward);
    setPlaceResults([]);
    setPlaceQuery('');
  };

  const handleUseGps = async () => {
    const seq = ++geoSeqRef.current;
    setLocatingGps(true);
    setDetectError(null);
    setPlaceResults([]);

    const applyPosition = async (lat: number, lng: number, accuracy?: number) => {
      if (seq !== geoSeqRef.current) return;
      setCoordinates({ lat, lng, accuracy });
      setMapZoomTrigger((n) => n + 1);
      setLocation(`${lat}, ${lng}`);
      setWard(`Nearest Ward (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
      try {
        const geo = await api.reverseGeocode(lat, lng);
        if (seq !== geoSeqRef.current) return;
        if (geo.location) setLocation(geo.location);
        if (geo.ward) setWard(geo.ward);
      } catch {
        // Keep lat, lng fallback
      } finally {
        if (seq === geoSeqRef.current) setLocatingGps(false);
      }
    };

    const fallbackToIp = async () => {
      try {
        const ipGeo = await api.getIpLocation();
        if (seq !== geoSeqRef.current) return;
        setCoordinates({ lat: ipGeo.lat, lng: ipGeo.lng });
        setMapZoomTrigger((n) => n + 1);
        setLocation(ipGeo.location);
        if (ipGeo.ward) setWard(ipGeo.ward);
      } catch {
        if (seq === geoSeqRef.current) {
          setDetectError(
            'Unable to detect location automatically. Search your street or click on the map.'
          );
        }
      } finally {
        if (seq === geoSeqRef.current) setLocatingGps(false);
      }
    };

    if (!navigator.geolocation) {
      await fallbackToIp();
      return;
    }

    const getPos = (opts: PositionOptions) =>
      new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, opts)
      );

    try {
      const pos = await getPos({ enableHighAccuracy: true, maximumAge: 15000, timeout: 8000 });
      await applyPosition(
        Number(pos.coords.latitude.toFixed(6)),
        Number(pos.coords.longitude.toFixed(6)),
        Math.round(pos.coords.accuracy)
      );
    } catch (err: any) {
      // If user explicitly denied permission (code 1), skip straight to IP fallback
      if (err?.code === 1) {
        await fallbackToIp();
        return;
      }
      // Otherwise retry with standard accuracy (Wi-Fi/network) before falling back to IP
      try {
        const pos2 = await getPos({ enableHighAccuracy: false, maximumAge: 60000, timeout: 6000 });
        await applyPosition(
          Number(pos2.coords.latitude.toFixed(6)),
          Number(pos2.coords.longitude.toFixed(6)),
          Math.round(pos2.coords.accuracy)
        );
      } catch {
        await fallbackToIp();
      }
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setDetectError(
        'Voice input is not supported in this browser. You can type your description in any Indian language and it will be auto-detected.'
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setDetectError(null);
    const recognition = new SpeechRec();
    recognition.lang = voiceLang;
    recognition.interimResults = true;
    recognition.continuous = true;

    const baseText = description.trim() ? `${description.trim()} ` : '';
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setDescription(`${baseText}${transcript}`.trim());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detectionResult || !location.trim()) return;
    setSubmitting(true);
    setDetectError(null);

    try {
      const topDet =
        detectionResult.detections.find((d) => d.class_id === selectedClassId) ||
        detectionResult.detections[0];

      const res = await api.submitReport({
        primaryClassId: detectionResult.recommended ? detectionResult.recommended.classId : -1,
        primaryClassName: detectionResult.recommended
          ? detectionResult.recommended.className
          : 'Unclassified / Manual Inspection',
        confidence: detectionResult.recommended ? topDet?.confidence || 0.85 : 0,
        detections: detectionResult.detections,
        imageUrl: detectionResult.imageUrl,
        imageHash: detectionResult.imageHash,
        location,
        ward,
        coordinates,
        description,
        modelMode: detectionResult.mode,
      });

      setSubmittedReport(res.report);
      if (res.duplicateMerged) {
        setDuplicateNotice(
          res.message ||
            `Duplicate detected! Added +1 to ${res.report.id} (total reports: ${res.report.reportCount ?? 2}).`
        );
        setReports((prev) => {
          const exists = prev.some((r) => r.id === res.report.id);
          return exists
            ? prev.map((r) => (r.id === res.report.id ? res.report : r))
            : [res.report, ...prev];
        });
      } else {
        setDuplicateNotice(null);
        setReports((prev) => [res.report, ...prev]);
      }
      setDetectionResult(null);
      setLocation('');
      setDescription('');
      setCoordinates(null);
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReport = async (rep: CivicReport) => {
    const confirmed = window.confirm(
      `Delete report ${rep.id} (${rep.primaryClassName}) and its uploaded photo? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(rep.id);
    setDetectError(null);
    try {
      await api.deleteReport(rep.id);
      setReports((prev) => prev.filter((r) => r.id !== rep.id));
      if (selectedReport?.id === rep.id) {
        setSelectedReport(null);
      }
      if (submittedReport?.id === rep.id) {
        setSubmittedReport(null);
      }
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Failed to delete report');
    } finally {
      setDeletingId(null);
    }
  };

  const resolvedCount = reports.filter((r) => r.status === 'Resolved').length;
  const activeCount = reports.filter((r) => r.status !== 'Resolved' && r.status !== 'Rejected').length;
  const filteredReports = reports.filter((r) => {
    if (reportFilter === 'active') return r.status !== 'Resolved' && r.status !== 'Rejected';
    if (reportFilter === 'resolved') return r.status === 'Resolved';
    return true;
  });

  const step1Done = Boolean(detectionResult);
  const step2Done = Boolean(location.trim());
  const step3Done = Boolean(description.trim());

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#F3F6FA] text-slate-900">
      <GovTopBar />

      {/* Official Government Citizen Grievance Header */}
      <header className="shrink-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex items-center gap-4">
            <Link to="/">
              <BrandLogo subtitle="Citizen Portal" />
            </Link>
            <div className="hidden lg:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLeftOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  leftOpen
                    ? 'border-[#0B2545] bg-[#0B2545] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {leftOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
                {t('My Grievances')} ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setRightOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  rightOpen
                    ? 'border-[#EA580C] bg-[#EA580C] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {rightOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
                {t('Lodge Grievance')}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex flex-col text-right pr-3 border-r border-slate-200">
              <span className="text-xs font-bold text-[#0B2545]">{user?.name}</span>
              <span className="text-[10px] text-slate-500">
                No: {user?.phone || 'N/A'} · {user?.email}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {activeCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-bold text-white">
                    {activeCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-[#0B2545]">{t('Grievance Status Updates')}</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                    >
                      {t('Close')}
                    </button>
                  </div>
                  <div className="mt-2 space-y-2 max-h-56 overflow-y-auto">
                    {reports.slice(0, 4).map((r) => (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => {
                          setNotifOpen(false);
                          setSelectedReport(r);
                        }}
                        className="w-full text-left rounded-lg bg-slate-50 p-2 border border-slate-200 hover:border-[#1D4ED8]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold text-[#1D4ED8]">{r.id}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-700 truncate">{r.location}</p>
                      </button>
                    ))}
                    {reports.length === 0 && (
                      <p className="py-3 text-center text-xs text-slate-500">{t('No grievances yet')}</p>
                    )}
                  </div>
                </div>
              )}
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

      {/* Main 3-Pane Official Citizen Grievance Cockpit */}
      <main id="main-content" className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* LEFT PANE: My Submitted Grievances with Quick Filters */}
        {leftOpen && (
          <aside className="w-full lg:w-[320px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-3 flex flex-col gap-3 lg:overflow-hidden">
            <div className="space-y-2.5 border-b border-slate-200 pb-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    {t('My Submitted Grievances')}
                  </h2>
                  <p className="text-[10px] text-slate-500">{t('Click any ticket to view official status')}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => loadData(false)}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:text-[#0B2545]"
                    title="Refresh grievances"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingReports ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftOpen(false)}
                    className="hidden lg:inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:text-[#0B2545]"
                    title="Collapse panel"
                  >
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick Filter Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setReportFilter('all')}
                  className={`rounded-md py-1 transition ${
                    reportFilter === 'all' ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('All')} ({reports.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReportFilter('active')}
                  className={`rounded-md py-1 transition ${
                    reportFilter === 'active' ? 'bg-[#1D4ED8] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('Active')} ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setReportFilter('resolved')}
                  className={`rounded-md py-1 transition ${
                    reportFilter === 'resolved' ? 'bg-[#15803D] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('Done')} ({resolvedCount})
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 max-h-[360px] lg:max-h-none">
              {loadingReports ? (
                <div className="py-10 text-center text-xs text-slate-500">{t('Loading grievances...')}</div>
              ) : filteredReports.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <ShieldAlert className="mx-auto h-7 w-7 text-slate-400 mb-2" />
                  <p className="text-xs font-semibold text-slate-700">
                    {reports.length === 0
                      ? t('No grievances submitted yet')
                      : t('No grievances in this filter')}
                  </p>
                </div>
              ) : (
                filteredReports.map((rep) => (
                  <div
                    key={rep.id}
                    onClick={() => {
                      setSelectedReport(rep);
                    }}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs hover:border-[#1D4ED8] hover:shadow-sm transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-[#1D4ED8]">
                            {rep.id}
                          </span>
                          {(rep.reportCount ?? 1) > 1 && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              +{rep.reportCount} reports
                            </span>
                          )}
                        </div>
                        <h3 className="text-xs font-bold text-[#0B2545]">{rep.primaryClassName}</h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <StatusBadge status={rep.status} />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteReport(rep);
                          }}
                          disabled={deletingId === rep.id}
                          title="Delete this uploaded report & photo"
                          className="rounded-md border border-rose-200 bg-rose-50 p-1 text-rose-600 hover:bg-rose-100 hover:text-rose-800 disabled:opacity-50 transition"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {rep.imageUrl && (
                      <img
                        src={rep.imageUrl}
                        alt={rep.primaryClassName}
                        className="h-24 w-full rounded-lg object-cover border border-slate-200"
                      />
                    )}

                    <div className="flex items-start gap-1 text-[11px] text-slate-600">
                      <MapPin className="h-3 w-3 text-[#EA580C] shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{rep.location}</span>
                    </div>

                    <StatusPipelineGraph status={rep.status} />

                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                      <span className="truncate max-w-[145px] font-medium">{rep.ward}</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(rep.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {rep.resolvedImageUrl && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 space-y-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Resolution Proof Photo
                        </span>
                        <img
                          src={rep.resolvedImageUrl}
                          alt="Resolved issue proof"
                          className="h-24 w-full rounded object-cover border border-emerald-200"
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        )}

        {/* CENTER PANE: Full-Height Satellite Pin Map */}
        <section className="flex-1 relative min-h-[340px] lg:min-h-0 bg-slate-200">
          {!leftOpen && (
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              className="hidden lg:inline-flex items-center gap-1 absolute left-3 bottom-12 z-[400] rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] shadow-md backdrop-blur hover:border-[#1D4ED8]"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
              {t('Show My Grievances')}
            </button>
          )}
          {!rightOpen && (
            <button
              type="button"
              onClick={() => setRightOpen(true)}
              className="hidden lg:inline-flex items-center gap-1 absolute right-3 bottom-12 z-[400] rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] shadow-md backdrop-blur hover:border-[#EA580C]"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              {t('Show Grievance Form')}
            </button>
          )}

          <div className="absolute left-3 top-3 z-[400] rounded-xl border border-slate-200 bg-white/95 p-3 backdrop-blur shadow-lg space-y-2 w-[260px]">
            <p className="text-xs font-bold text-[#0B2545] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#EA580C]" />
              {t('Grievance Pin Location')}
            </p>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locatingGps}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B2545] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#133866] disabled:opacity-60"
            >
              <Navigation className={`h-3.5 w-3.5 ${locatingGps ? 'animate-pulse' : ''}`} />
              {locatingGps ? t('Locating...') : t('Get My GPS Location')}
            </button>

            <form onSubmit={handlePlaceSearch} className="flex gap-1">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-2 h-3 w-3 text-slate-400" />
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="Search street / area..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-6 pr-2 py-1 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searchingPlace}
                className="rounded-lg bg-[#1D4ED8] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {searchingPlace ? '...' : 'Go'}
              </button>
            </form>

            {placeResults.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                {placeResults.map((item, idx) => (
                  <button
                    key={`${item.lat}-${item.lng}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="w-full text-left px-2 py-1.5 text-[10px] text-slate-700 hover:bg-blue-50"
                  >
                    <p className="font-semibold text-[#0B2545] line-clamp-2">{item.location}</p>
                  </button>
                ))}
              </div>
            )}

            {coordinates && (
              <p className="text-[10px] font-mono font-semibold text-[#1D4ED8]">
                {coordinates.lat}, {coordinates.lng}
                {coordinates.accuracy ? ` (±${coordinates.accuracy}m)` : ''}
              </p>
            )}
          </div>

          <LocationPickerMap
            coordinates={coordinates}
            zoomTrigger={mapZoomTrigger}
            onSelectCoordinates={handleManualPinSelect}
          />
        </section>

        {/* RIGHT PANE: Guided 3-Step Official Grievance Form */}
        {rightOpen && (
          <aside className="w-full lg:w-[370px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white p-3.5 overflow-y-auto space-y-3.5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h1 className="text-sm font-extrabold text-[#0B2545]">{t('Lodge New Civic Grievance')}</h1>
                <p className="text-[11px] text-slate-500">
                  {t('Complete 3 quick steps to notify your municipal ward.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRightOpen(false)}
                className="hidden lg:inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:text-[#0B2545]"
                title="Collapse panel"
              >
                <PanelRightClose className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 3-Step Checklist Strip */}
            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
              <div
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 ${
                  step1Done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {step1Done ? <Check className="h-3 w-3" /> : <span>1.</span>}
                {t('Photo')}
              </div>
              <div
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 ${
                  step2Done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {step2Done ? <Check className="h-3 w-3" /> : <span>2.</span>}
                {t('Location')}
              </div>
              <div
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 ${
                  step3Done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {step3Done ? <Check className="h-3 w-3" /> : <span>3.</span>}
                {t('Notes')}
              </div>
            </div>

            {submittedReport && (
              <div
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  duplicateNotice
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-emerald-300 bg-emerald-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-bold ${
                      duplicateNotice ? 'text-amber-900' : 'text-emerald-900'
                    }`}
                  >
                    {duplicateNotice
                      ? `Duplicate Merged (+1): ${submittedReport.id}`
                      : `Ticket Registered: ${submittedReport.id}`}
                  </span>
                  <button
                    onClick={() => {
                      setSubmittedReport(null);
                      setDuplicateNotice(null);
                    }}
                    className={`text-[10px] font-semibold underline ${
                      duplicateNotice ? 'text-amber-800' : 'text-emerald-700'
                    }`}
                  >
                    Dismiss
                  </button>
                </div>
                <p
                  className={`text-[11px] ${
                    duplicateNotice ? 'text-amber-800' : 'text-emerald-800'
                  }`}
                >
                  {duplicateNotice ||
                    `Routed to ${submittedReport.ward} · ${submittedReport.department}`}
                </p>
              </div>
            )}

            {cameraError && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                {cameraError}
              </div>
            )}

            {detectError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-[11px] text-rose-800">
                {detectError}
              </div>
            )}

            <form onSubmit={handleSubmitReport} className="space-y-3.5">
              {/* STEP 1: Photo Capture / Drag-Drop / Upload */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B2545]">{t('1. Issue Photo *')}</span>
                  {detectionResult && (
                    <button
                      type="button"
                      onClick={() => setDetectionResult(null)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t('Remove')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={cameraOpen ? stopCamera : startCamera}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#0B2545] px-3 py-2 text-xs font-bold text-white hover:bg-[#133866] transition"
                  >
                    {cameraOpen ? <X className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                    {cameraOpen ? t('Close') : t('Live Photo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B2545] hover:bg-slate-100 transition"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {t('Upload')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                {cameraOpen && (
                  <div className="overflow-hidden rounded-lg border border-[#0B2545] bg-black">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full max-h-44 object-cover"
                    />
                    <div className="flex justify-center bg-[#0B2545] p-2">
                      <button
                        type="button"
                        onClick={captureFromCamera}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#EA580C] px-4 py-1.5 text-xs font-bold text-white"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Capture Photo
                      </button>
                    </div>
                  </div>
                )}

                {analyzing && (
                  <div className="rounded-lg border border-slate-200 bg-white py-6 text-center">
                    <RefreshCw className="mx-auto h-5 w-5 animate-spin text-[#1D4ED8] mb-1.5" />
                    <p className="text-[11px] font-semibold text-[#0B2545]">{t('Analyzing photo with AI...')}</p>
                  </div>
                )}

                {!analyzing && detectionResult && (
                  <div className="space-y-2">
                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {detectionResult.detections.length > 0 ? (
                        <DetectionOverlay
                          imageUrl={detectionResult.imageUrl}
                          detections={detectionResult.detections}
                        />
                      ) : (
                        <img
                          src={detectionResult.imageUrl}
                          alt="Uploaded civic issue"
                          className="block w-full max-h-44 object-contain mx-auto"
                        />
                      )}
                    </div>
                    {detectionResult.recommended ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] text-emerald-900">
                        <span className="font-bold">
                          AI Detected: {detectionResult.recommended.className}
                        </span>{' '}
                        <span className="font-mono text-emerald-700">
                          ({Math.round(detectionResult.recommended.confidence * 100)}%)
                        </span>
                        <p className="text-[10px] text-emerald-800 mt-0.5">
                          Dept: {detectionResult.recommended.department} · Severity:{' '}
                          {detectionResult.recommended.severity}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] text-amber-900">
                        {detectionResult.mode === 'cloud-manual'
                          ? 'Cloud mode: YOLO model runs locally on http://localhost:5000 (or via YOLO_API_URL). Please add a short description below (e.g. "fallen tree", "pothole") so it auto-routes.'
                          : detectionResult.note ||
                            'No hazard detected automatically. Add a short description below so it routes to the right department.'}
                      </div>
                    )}
                  </div>
                )}

                {!analyzing && !detectionResult && !cameraOpen && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-lg border border-dashed p-5 text-center transition ${
                      dragActive
                        ? 'border-[#1D4ED8] bg-blue-50'
                        : 'border-slate-300 bg-white hover:border-[#1D4ED8]'
                    }`}
                  >
                    <Camera className="mx-auto h-6 w-6 text-slate-400 mb-1.5" />
                    <p className="text-[11px] font-medium text-slate-600">
                      {t('Drag & drop a photo here, or click to browse')}
                    </p>
                  </div>
                )}
              </div>

              {/* STEP 2: Location & Ward */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B2545]">{t('2. Location & Ward *')}</span>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    disabled={locatingGps}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1D4ED8] hover:underline"
                  >
                    <Navigation className={`h-3 w-3 ${locatingGps ? 'animate-pulse' : ''}`} />
                    {locatingGps ? t('Locating...') : t('Auto GPS')}
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Click 'Auto GPS' or pin on the center map"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />

                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder="Nearest Municipal Ward"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              {/* STEP 3: Voice / Text Description */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B2545]">{t('3. Description')}</span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={voiceLang}
                      onChange={(e) => setVoiceLang(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[10px] font-medium text-slate-800 max-w-[110px]"
                    >
                      {INDIAN_VOICE_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
                        listening
                          ? 'border-rose-400 bg-rose-50 text-rose-700 animate-pulse'
                          : 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
                      }`}
                    >
                      {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      {listening ? t('Stop') : t('Speak')}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Type or tap 'Speak' in English, हिन्दी, ಕನ್ನಡ, தமிழ், తెలుగు, मराठी..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />

                {nlpInfo && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px]">
                    <span className="inline-flex items-center gap-1 font-bold text-[#1D4ED8]">
                      <Languages className="h-3 w-3" />
                      {nlpInfo.detectedLanguage}
                    </span>
                    {nlpInfo.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-[#1D4ED8]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !detectionResult || !location.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#C2410C] disabled:opacity-45 transition shadow-xs"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting
                  ? t('Submitting Grievance...')
                  : !detectionResult
                  ? t('Upload Photo to Submit Grievance')
                  : !location.trim()
                  ? t('Add Location to Submit Grievance')
                  : t('Submit Official Grievance')}
              </button>
            </form>
          </aside>
        )}
      </main>

      {/* Citizen Grievance Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                    {selectedReport.id}
                  </span>
                  <StatusBadge status={selectedReport.status} />
                </div>
                <h2 className="mt-1 text-base font-extrabold text-[#0B2545]">
                  {selectedReport.primaryClassName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedReport.ward} · {new Date(selectedReport.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedReport(null)}
                className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <StatusPipelineGraph status={selectedReport.status} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedReport.imageUrl && (
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Citizen Uploaded Photo
                  </span>
                  <img
                    src={selectedReport.imageUrl}
                    alt="Reported issue"
                    className="h-44 w-full rounded-xl object-cover border border-slate-200"
                  />
                </div>
              )}
              {selectedReport.resolvedImageUrl && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-emerald-700">
                    After-Repair Proof Photo
                  </span>
                  <img
                    src={selectedReport.resolvedImageUrl}
                    alt="Resolved proof"
                    className="h-44 w-full rounded-xl object-cover border border-emerald-200"
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Location: </span>
                {selectedReport.location}
              </p>
              {selectedReport.description && (
                <p className="text-slate-700">
                  <span className="font-semibold text-slate-900">Your Description: </span>
                  {selectedReport.description}
                </p>
              )}
              {selectedReport.municipalNotes && (
                <p className="text-[#0B2545] bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                  <span className="font-bold text-[#1D4ED8]">Municipal Officer Remark: </span>
                  {selectedReport.municipalNotes}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => handleDeleteReport(selectedReport)}
                disabled={deletingId === selectedReport.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingId === selectedReport.id ? 'Deleting...' : 'Delete Report & Photo'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
