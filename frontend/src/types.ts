export type UserRole = 'citizen' | 'municipal';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  phone?: string;
  ward?: string;
  badgeId?: string;
  department?: string;
  createdAt: string;
}

export interface Detection {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox?: [number, number, number, number];
  norm_bbox: [number, number, number, number];
  department?: string;
  severity?: Severity;
  slaHours?: number;
  color?: string;
}

export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
export type ReportStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Crew Dispatched'
  | 'Resolved'
  | 'Rejected';

export interface DetectionResponse {
  imageUrl: string;
  imageHash?: string;
  mode: 'yolo' | 'fallback' | 'cloud-manual' | 'manual-fallback';
  modelFile: string;
  note?: string | null;
  imageWidth: number;
  imageHeight: number;
  detections: Detection[];
  recommended: {
    classId: number;
    className: string;
    confidence: number;
    department: string;
    severity: Severity;
    slaHours: number;
  } | null;
}

export interface NlpAnalysis {
  detectedLanguage: string;
  languageCode: string;
  script: string;
  confidence: number;
  tags: string[];
}

export interface CivicReport {
  id: string;
  citizenId: string;
  citizenName: string;
  citizenEmail?: string;
  citizenPhone?: string;
  primaryClassId: number;
  primaryClassName: string;
  confidence: number;
  priorityScore?: number;
  severity: Severity;
  needsManualInspection?: boolean;
  classificationSource?: string;
  conflictNote?: string;
  department: string;
  detections: Detection[];
  imageUrl: string | null;
  imageHash?: string | null;
  reportCount?: number;
  location: string;
  ward: string;
  coordinates?: { lat: number; lng: number } | null;
  description: string;
  descriptionNlp?: NlpAnalysis;
  status: ReportStatus;
  assignedTo: string;
  municipalNotes: string;
  resolvedImageUrl?: string | null;
  resolvedAt?: string | null;
  modelMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface CivicClassMeta {
  id: number;
  name: string;
  department: string;
  defaultSeverity: Severity;
  slaHours: number;
  color: string;
}

export interface MunicipalStats {
  total: number;
  criticalCount: number;
  highCount: number;
  manualInspectionCount?: number;
  byStatus: Record<string, number>;
  byDepartment?: Record<string, number>;
  byClass: Array<{
    id: number;
    name: string;
    color: string;
    count: number;
  }>;
}
