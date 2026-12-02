export const MUNICIPAL_DEPARTMENTS = [
  'Roads & Highways',
  'Sanitation & Waste Management',
  'Traffic & Enforcement',
  'Electrical & Public Property',
  'Others & Manual Inspection',
];

export const CIVIC_CLASSES = {
  [-1]: {
    id: -1,
    name: 'Unclassified / Manual Inspection',
    department: 'Others & Manual Inspection',
    defaultSeverity: 'Medium',
    baseScore: 35,
    slaHours: 24,
    color: '#94a3b8',
  },
  0: {
    id: 0,
    name: 'Damaged Road issues',
    department: 'Roads & Highways',
    defaultSeverity: 'Medium',
    baseScore: 44,
    slaHours: 48,
    color: '#ef4444',
  },
  1: {
    id: 1,
    name: 'Pothole Issues',
    department: 'Roads & Highways',
    defaultSeverity: 'High',
    baseScore: 58,
    slaHours: 24,
    color: '#f97316',
  },
  2: {
    id: 2,
    name: 'Illegal Parking Issues',
    department: 'Traffic & Enforcement',
    defaultSeverity: 'Low',
    baseScore: 18,
    slaHours: 12,
    color: '#eab308',
  },
  3: {
    id: 3,
    name: 'Broken Road Sign Issues',
    department: 'Traffic & Enforcement',
    defaultSeverity: 'Medium',
    baseScore: 40,
    slaHours: 24,
    color: '#3b82f6',
  },
  4: {
    id: 4,
    name: 'Fallen trees',
    department: 'Roads & Highways',
    defaultSeverity: 'Critical',
    baseScore: 80,
    slaHours: 4,
    color: '#10b981',
  },
  5: {
    id: 5,
    name: 'Littering/Garbage on Public Places',
    department: 'Sanitation & Waste Management',
    defaultSeverity: 'Low',
    baseScore: 24,
    slaHours: 24,
    color: '#84cc16',
  },
  6: {
    id: 6,
    name: 'Vandalism Issues',
    department: 'Electrical & Public Property',
    defaultSeverity: 'Low',
    baseScore: 18,
    slaHours: 72,
    color: '#a855f7',
  },
  7: {
    id: 7,
    name: 'Dead Animal Pollution',
    department: 'Sanitation & Waste Management',
    defaultSeverity: 'Medium',
    baseScore: 46,
    slaHours: 8,
    color: '#ec4899',
  },
  8: {
    id: 8,
    name: 'Damaged concrete structures',
    department: 'Roads & Highways',
    defaultSeverity: 'High',
    baseScore: 60,
    slaHours: 36,
    color: '#6366f1',
  },
  9: {
    id: 9,
    name: 'Damaged Electric wires and poles',
    department: 'Electrical & Public Property',
    defaultSeverity: 'Critical',
    baseScore: 86,
    slaHours: 2,
    color: '#f43f5e',
  },
};

export const SEVERITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function computePriority({ classId, confidence = 0.8, detectionsCount = 1, nlpTags = [] }) {
  const meta = CIVIC_CLASSES[Number(classId)] || CIVIC_CLASSES[-1];
  let score = meta.baseScore;

  if (confidence >= 0.85) score += 8;
  else if (confidence >= 0.7) score += 4;
  else if (confidence < 0.5) score -= 8;

  if (detectionsCount > 1) score += 6;
  if (nlpTags.includes('Urgent Attention')) score += 16;
  if (nlpTags.includes('Electrical / Wire Danger')) score += 10;
  if (nlpTags.includes('Waterlogging / Drainage') || nlpTags.includes('Traffic Disruption')) {
    score += 7;
  }

  const priorityScore = Math.max(1, Math.min(100, Math.round(score)));
  let severity = 'Low';
  if (priorityScore >= 80) severity = 'Critical';
  else if (priorityScore >= 55) severity = 'High';
  else if (priorityScore >= 30) severity = 'Medium';

  return { priorityScore, severity };
}

export const REPORT_STATUSES = [
  'Submitted',
  'Under Review',
  'Crew Dispatched',
  'Resolved',
  'Rejected',
];
