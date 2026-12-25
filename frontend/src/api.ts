import type {
  CivicClassMeta,
  CivicReport,
  DetectionResponse,
  MunicipalStats,
  NlpAnalysis,
  ReportStatus,
  Severity,
  User,
  UserRole,
} from './types';

const TOKEN_KEY = 'v4r_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  login: (payload: { identifier: string; password: string; role: UserRole }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerCitizen: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    ward?: string;
  }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, role: 'citizen' }),
    }),

  registerMunicipal: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    badgeId?: string;
    department?: string;
  }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, role: 'municipal' }),
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getClasses: () =>
    request<{ classes: CivicClassMeta[]; departments: string[]; statuses: ReportStatus[] }>(
      '/api/classes'
    ),

  getPublicOverview: () =>
    request<{
      total: number;
      resolved: number;
      inProgress: number;
      submitted: number;
      wardsCount: number;
      recentReports: Array<{
        id: string;
        primaryClassName: string;
        department: string;
        ward: string;
        location: string;
        status: ReportStatus;
        severity: 'Critical' | 'High' | 'Medium' | 'Low';
        coordinates: { lat: number; lng: number } | null;
        createdAt: string;
        updatedAt: string;
        resolvedAt: string | null;
        municipalNotes: string;
        resolvedImageUrl: string | null;
      }>;
    }>('/api/public/overview'),

  trackPublicReport: (id: string) =>
    request<{
      report: {
        id: string;
        primaryClassName: string;
        department: string;
        ward: string;
        location: string;
        status: ReportStatus;
        severity: 'Critical' | 'High' | 'Medium' | 'Low';
        coordinates: { lat: number; lng: number } | null;
        createdAt: string;
        updatedAt: string;
        resolvedAt: string | null;
        municipalNotes: string;
        resolvedImageUrl: string | null;
      };
    }>(`/api/public/track/${encodeURIComponent(id.trim())}`),

  detectIssue: (file: File | Blob, filename = 'capture.jpg') => {
    const form = new FormData();
    form.append('image', file, filename);
    return request<DetectionResponse>('/api/detect', {
      method: 'POST',
      body: form,
    });
  },

  getReports: (filters?: {
    status?: string;
    classId?: string;
    severity?: string;
    department?: string;
    ward?: string;
    search?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.classId) params.set('classId', filters.classId);
    if (filters?.severity) params.set('severity', filters.severity);
    if (filters?.department) params.set('department', filters.department);
    if (filters?.ward) params.set('ward', filters.ward);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    return request<{ reports: CivicReport[] }>(`/api/reports${qs ? `?${qs}` : ''}`);
  },

  submitReport: (payload: {
    primaryClassId: number;
    primaryClassName: string;
    confidence: number;
    detections: DetectionResponse['detections'];
    imageUrl: string;
    imageHash?: string;
    location: string;
    ward: string;
    coordinates?: { lat: number; lng: number } | null;
    description: string;
    modelMode: string;
  }) =>
    request<{ report: CivicReport; duplicateMerged?: boolean; message?: string }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadResolvedImage: (file: File | Blob, filename = 'resolved.jpg') => {
    const form = new FormData();
    form.append('image', file, filename);
    return request<{ imageUrl: string }>('/api/upload-resolved-image', {
      method: 'POST',
      body: form,
    });
  },

  updateReport: (
    id: string,
    payload: {
      status?: ReportStatus;
      assignedTo?: string;
      municipalNotes?: string;
      severity?: Severity;
      resolvedImageUrl?: string | null;
    }
  ) =>
    request<{ report: CivicReport }>(`/api/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteReport: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getStats: () => request<MunicipalStats>('/api/stats'),

  reverseGeocode: (lat: number, lng: number) =>
    request<{ location: string; ward: string; fullAddress: string }>(
      `/api/geocode?lat=${lat}&lng=${lng}`
    ),

  searchLocation: (q: string) =>
    request<{
      results: Array<{ lat: number; lng: number; location: string; ward: string }>;
    }>(`/api/geocode/search?q=${encodeURIComponent(q)}`),

  getIpLocation: () =>
    request<{ lat: number; lng: number; location: string; ward: string; source: string }>(
      '/api/ip-location'
    ),

  analyzeDescription: (text: string) =>
    request<NlpAnalysis>('/api/nlp/analyze-description', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
};
