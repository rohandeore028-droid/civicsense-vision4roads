import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { loadDb, saveDb } from './db.js';
import {
  CIVIC_CLASSES,
  MUNICIPAL_DEPARTMENTS,
  REPORT_STATUSES,
  SEVERITY_RANK,
  computePriority,
} from './constants.js';
import { analyzeIndianDescription, inferClassFromText } from './nlp.js';
import {
  deleteReportFromSupabase,
  isSupabaseEnabled,
  pingSupabase,
  syncInitialDataWithSupabase,
  syncReportToSupabase,
  syncUserToSupabase,
  uploadImageToSupabase,
} from './supabaseSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });
const IS_VERCEL = Boolean(process.env.VERCEL);
const ROOT_DIR = path.join(__dirname, '..', '..');
const UPLOADS_DIR = IS_VERCEL
  ? '/tmp/vision4roads-uploads'
  : path.join(__dirname, '..', 'uploads');
const MODEL_PATH = path.join(ROOT_DIR, 'civic_10cls_best.pt');
const INFER_WORKER_SCRIPT = path.join(__dirname, '..', 'infer_worker.py');
const FRONTEND_DIST = path.join(ROOT_DIR, 'frontend', 'dist');

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'vision4roads-dev-secret-key-2026';

const PYTHON_312_PATH = 'C:\\Users\\Admin\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
const PYTHON_BIN =
  process.env.PYTHON_BIN || (fs.existsSync(PYTHON_312_PATH) ? PYTHON_312_PATH : 'python');
const YOLO_CONFIG_DIR = IS_VERCEL
  ? '/tmp/vision4roads-ultralytics'
  : path.join(__dirname, '..', '.ultralytics');
if (!fs.existsSync(YOLO_CONFIG_DIR)) {
  fs.mkdirSync(YOLO_CONFIG_DIR, { recursive: true });
}

// Persistent YOLO worker to avoid Python/PyTorch cold-start on every photo
let yoloWorker = null;
let yoloBuffer = '';
let yoloReqSeq = 1;
const yoloPending = new Map();

function ensureYoloWorker() {
  if (yoloWorker && !yoloWorker.killed) return yoloWorker;
  yoloBuffer = '';
  yoloWorker = spawn(PYTHON_BIN, [INFER_WORKER_SCRIPT, '--model', MODEL_PATH], {
    env: { ...process.env, YOLO_CONFIG_DIR },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  yoloWorker.stdout.on('data', (chunk) => {
    yoloBuffer += chunk.toString();
    const lines = yoloBuffer.split(/\r?\n/);
    yoloBuffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.ready) {
          console.log(`YOLO worker ready (${msg.model_file})`);
          continue;
        }
        const pending = yoloPending.get(msg.id);
        if (pending) {
          yoloPending.delete(msg.id);
          clearTimeout(pending.timer);
          if (msg.error) pending.reject(new Error(msg.error));
          else pending.resolve(msg);
        }
      } catch {
        // ignore non-JSON line
      }
    }
  });

  yoloWorker.stderr.on('data', (d) => {
    const text = d.toString().trim();
    if (text && !text.includes('Ultralytics')) {
      console.error('[YOLO worker]', text);
    }
  });

  yoloWorker.on('exit', () => {
    for (const [id, pending] of yoloPending.entries()) {
      clearTimeout(pending.timer);
      pending.reject(new Error('YOLO worker exited unexpectedly'));
      yoloPending.delete(id);
    }
    yoloWorker = null;
  });

  return yoloWorker;
}

function runYoloDetection(imagePath) {
  return new Promise((resolve, reject) => {
    const worker = ensureYoloWorker();
    const id = yoloReqSeq++;
    const timer = setTimeout(() => {
      yoloPending.delete(id);
      reject(new Error('YOLO detection timed out'));
    }, 30000);

    yoloPending.set(id, { resolve, reject, timer });
    worker.stdin.write(JSON.stringify({ id, image: imagePath }) + '\n');
  });
}

// Pre-warm YOLO model immediately on local server startup (skip on Vercel serverless)
if (!IS_VERCEL) {
  ensureYoloWorker();
}

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg') || '.jpg';
    const safeName = `civic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// On Vercel serverless cold starts, hydrate /tmp/db.json from Supabase before handling API routes
let vercelSyncPromise = null;
if (IS_VERCEL) {
  app.use(async (_req, _res, next) => {
    if (!vercelSyncPromise) {
      vercelSyncPromise = syncInitialDataWithSupabase(loadDb(), saveDb).catch((err) => {
        console.error('Vercel initial Supabase sync error:', err.message);
      });
    }
    await vercelSyncPromise;
    next();
  });
}

function sanitizeUser(user) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: `Access restricted to ${role} accounts` });
    }
    return next();
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    modelExists: fs.existsSync(MODEL_PATH),
    modelFile: 'civic_10cls_best.pt',
    supabaseConnected: isSupabaseEnabled(),
    localStore: 'backend/data/db.json',
  });
});

app.get('/api/keepalive', async (_req, res) => {
  const result = await pingSupabase();
  return res.status(result.ok ? 200 : 503).json({
    status: result.ok ? 'awake' : 'degraded',
    supabase: result,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/classes', (_req, res) => {
  res.json({
    classes: Object.values(CIVIC_CLASSES),
    departments: MUNICIPAL_DEPARTMENTS,
    statuses: REPORT_STATUSES,
  });
});

function toPublicReport(r) {
  return {
    id: r.id,
    primaryClassName: r.primaryClassName,
    department: CIVIC_CLASSES[r.primaryClassId]?.department || r.department,
    ward: r.ward,
    location: r.location,
    status: r.status,
    severity: r.severity,
    coordinates: r.coordinates || null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt || r.createdAt,
    resolvedAt: r.resolvedAt || null,
    municipalNotes: r.municipalNotes || '',
    resolvedImageUrl: r.resolvedImageUrl || null,
  };
}

app.get('/api/public/overview', (_req, res) => {
  const db = loadDb();
  const reports = db.reports || [];
  const resolved = reports.filter((r) => r.status === 'Resolved').length;
  const inProgress = reports.filter(
    (r) => r.status === 'Under Review' || r.status === 'Crew Dispatched'
  ).length;
  const submitted = reports.filter((r) => r.status === 'Submitted').length;
  const wards = new Set(reports.map((r) => r.ward).filter(Boolean));

  res.json({
    total: reports.length,
    resolved,
    inProgress,
    submitted,
    wardsCount: wards.size,
    recentReports: reports.slice(0, 25).map(toPublicReport),
  });
});

app.get('/api/public/track/:id', (req, res) => {
  const targetId = String(req.params.id || '').trim().toUpperCase();
  if (!targetId) {
    return res.status(400).json({ error: 'Grievance Ticket ID is required.' });
  }
  const db = loadDb();
  const found = (db.reports || []).find((r) => String(r.id).toUpperCase() === targetId);
  if (!found) {
    return res.status(404).json({ error: `No grievance found with Ticket ID "${targetId}".` });
  }
  return res.json({ report: toPublicReport(found) });
});

app.get('/api/geocode', authMiddleware, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required' });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const geoRes = await fetch(url, {
      headers: { 'User-Agent': 'Vision4Roads-CivicApp/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (!geoRes.ok) throw new Error('Geocoder unavailable');
    const data = await geoRes.json();
    const addr = data.address || {};
    const parts = [
      addr.house_number ? `${addr.house_number}` : '',
      addr.road || addr.pedestrian || addr.residential || addr.footway || '',
      addr.neighbourhood || addr.suburb || addr.quarter || addr.village || '',
      addr.city || addr.town || addr.state_district || '',
      addr.state || '',
      addr.postcode || '',
    ].filter(Boolean);
    const uniqueParts = [...new Set(parts)];
    const shortLocation =
      uniqueParts.join(', ') ||
      data.display_name ||
      `GPS Pin (${lat.toFixed(6)}, ${lng.toFixed(6)})`;
    const wardLocality =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.village ||
      addr.town ||
      addr.city ||
      '';
    const cityName = addr.city || addr.town || addr.state_district || '';
    const wardHint = wardLocality
      ? cityName && wardLocality.toLowerCase() !== cityName.toLowerCase()
        ? `${wardLocality} Ward (${cityName})`
        : `${wardLocality} Municipal Ward`
      : `Nearest Ward (${lat.toFixed(3)}, ${lng.toFixed(3)})`;

    return res.json({
      location: shortLocation,
      ward: wardHint,
      municipality: cityName,
      fullAddress: data.display_name || shortLocation,
    });
  } catch {
    return res.json({
      location: `GPS Pin (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      ward: `Nearest Ward (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      municipality: '',
      fullAddress: `GPS Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    });
  }
});

app.get('/api/geocode/search', authMiddleware, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.status(400).json({ error: 'Search query must be at least 2 characters' });
  }
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`;
    const geoRes = await fetch(url, {
      headers: { 'User-Agent': 'Vision4Roads-CivicApp/1.0' },
      signal: AbortSignal.timeout(4000),
    });
    if (!geoRes.ok) throw new Error('Search unavailable');
    const list = await geoRes.json();
    const results = (Array.isArray(list) ? list : []).map((item) => {
      const lat = Number(Number(item.lat).toFixed(6));
      const lng = Number(Number(item.lon).toFixed(6));
      const addr = item.address || {};
      const wardLocality =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city_district ||
        addr.village ||
        addr.town ||
        addr.city ||
        '';
      const cityName = addr.city || addr.town || addr.state_district || '';
      const ward = wardLocality
        ? cityName && wardLocality.toLowerCase() !== cityName.toLowerCase()
          ? `${wardLocality} Ward (${cityName})`
          : `${wardLocality} Municipal Ward`
        : `Nearest Ward (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
      return {
        lat,
        lng,
        location: item.display_name,
        ward,
      };
    });
    return res.json({ results });
  } catch {
    return res.status(502).json({ error: 'Location search service temporarily unavailable' });
  }
});

app.post('/api/nlp/analyze-description', authMiddleware, (req, res) => {
  const { text = '' } = req.body || {};
  return res.json(analyzeIndianDescription(text));
});

app.get('/api/ip-location', authMiddleware, async (req, res) => {
  // Prefer Vercel edge geolocation headers when deployed on Vercel
  const vLat = Number(req.headers['x-vercel-ip-latitude']);
  const vLng = Number(req.headers['x-vercel-ip-longitude']);
  if (Number.isFinite(vLat) && Number.isFinite(vLng) && (vLat !== 0 || vLng !== 0)) {
    const vCity = decodeURIComponent(String(req.headers['x-vercel-ip-city'] || '')).trim();
    const vRegion = decodeURIComponent(
      String(req.headers['x-vercel-ip-country-region'] || '')
    ).trim();
    const loc = [vCity, vRegion].filter(Boolean).join(', ');
    return res.json({
      lat: Number(vLat.toFixed(6)),
      lng: Number(vLng.toFixed(6)),
      location: loc || `${vLat.toFixed(5)}, ${vLng.toFixed(5)}`,
      ward: vCity ? `${vCity} Municipal Ward` : `Nearest Ward (${vLat.toFixed(3)}, ${vLng.toFixed(3)})`,
      source: 'vercel-edge',
    });
  }

  // Forward client IP instead of using server's own IP
  const rawFwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const isPrivateIp =
    !rawFwd ||
    rawFwd === '127.0.0.1' ||
    rawFwd === '::1' ||
    rawFwd.startsWith('10.') ||
    rawFwd.startsWith('192.168.');
  const targetIp = isPrivateIp ? '' : rawFwd;

  try {
    const url = targetIp
      ? `http://ip-api.com/json/${encodeURIComponent(targetIp)}?fields=status,lat,lon,city,regionName,zip`
      : 'http://ip-api.com/json/?fields=status,lat,lon,city,regionName,zip';
    const r = await fetch(url, {
      signal: AbortSignal.timeout(2500),
    });
    const d = await r.json();
    if (d.status === 'success' && Number.isFinite(d.lat) && Number.isFinite(d.lon)) {
      const loc = [d.city, d.regionName, d.zip].filter(Boolean).join(', ');
      return res.json({
        lat: Number(d.lat.toFixed(6)),
        lng: Number(d.lon.toFixed(6)),
        location: loc || `${d.lat}, ${d.lon}`,
        ward: d.city ? `${d.city} Municipal Ward` : '',
        source: 'ip',
      });
    }
  } catch {
    // try backup
  }

  try {
    const backupUrl = targetIp ? `https://ipapi.co/${encodeURIComponent(targetIp)}/json/` : 'https://ipapi.co/json/';
    const r2 = await fetch(backupUrl, {
      headers: { 'User-Agent': 'Vision4Roads-CivicApp/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    const d2 = await r2.json();
    if (Number.isFinite(d2.latitude) && Number.isFinite(d2.longitude)) {
      const loc = [d2.city, d2.region, d2.postal].filter(Boolean).join(', ');
      return res.json({
        lat: Number(d2.latitude.toFixed(6)),
        lng: Number(d2.longitude.toFixed(6)),
        location: loc || `${d2.latitude}, ${d2.longitude}`,
        ward: d2.city || '',
        source: 'ip',
      });
    }
  } catch {
    // fall through
  }

  return res.status(503).json({ error: 'Unable to determine network location' });
});

app.post('/api/auth/register', (req, res) => {
  const {
    name,
    email,
    password,
    phone = '',
    ward = '',
    role = 'citizen',
    badgeId = '',
    department = 'Central Civic Command',
  } = req.body || {};
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ error: 'Name, email, phone number, and password are required' });
  }
  const db = loadDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const accountRole = role === 'municipal' ? 'municipal' : 'citizen';
  const newUser = {
    id: `usr-${accountRole}-${Date.now()}`,
    role: accountRole,
    name: String(name).trim(),
    email: normalizedEmail,
    phone: String(phone).trim(),
    ...(accountRole === 'citizen'
      ? { ward: String(ward).trim() || 'Ward 14 - Indiranagar' }
      : {
          badgeId: String(badgeId).trim() || `MC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
          department: String(department).trim() || 'Central Civic Command',
        }),
    passwordHash: bcrypt.hashSync(password, 10),
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  saveDb(db);
  syncUserToSupabase(newUser);

  const token = signToken(newUser);
  return res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, email, password, role } = req.body || {};
  const loginKey = String(identifier || email || '').trim().toLowerCase();
  if (!loginKey || !password || !role) {
    return res.status(400).json({ error: 'Credentials and portal role are required' });
  }

  const db = loadDb();
  const user = db.users.find(
    (u) =>
      u.role === role &&
      (u.email.toLowerCase() === loginKey ||
        (u.badgeId && u.badgeId.toLowerCase() === loginKey))
  );

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({
      error:
        role === 'municipal'
          ? 'Invalid municipal email/badge ID or password'
          : 'Invalid citizen email or password',
    });
  }

  const token = signToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  return res.json({ user: sanitizeUser(user) });
});

app.post('/api/detect', authMiddleware, upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please upload or capture an image' });
  }

  const imagePath = req.file.path;
  const imageUrl = `/uploads/${req.file.filename}`;

  try {
    const runDetection = async () => {
      const remoteYoloUrl = process.env.YOLO_API_URL?.trim();
      if (remoteYoloUrl) {
        try {
          const buf = fs.readFileSync(imagePath);
          const form = new FormData();
          form.append(
            'image',
            new Blob([buf], { type: req.file.mimetype || 'image/jpeg' }),
            req.file.filename
          );
          const r = await fetch(`${remoteYoloUrl.replace(/\/$/, '')}/detect`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(25000),
          });
          if (!r.ok) throw new Error(`Remote YOLO returned ${r.status}`);
          return await r.json();
        } catch (err) {
          console.error('[Remote YOLO error]', err?.message || err);
        }
      }
      if (IS_VERCEL) {
        return {
          mode: 'cloud-manual',
          model_file: 'civic_10cls_best.pt',
          note: 'Vercel cannot run Python/PyTorch YOLO directly. Set YOLO_API_URL or run on http://localhost:5000 for live AI bounding boxes.',
          detections: [],
        };
      }
      return runYoloDetection(imagePath).catch((err) => {
        console.error('[Local YOLO error]', err?.message || err);
        return {
          mode: 'manual-fallback',
          model_file: 'civic_10cls_best.pt',
          note: `Local YOLO error: ${err?.message || 'unavailable'}. Routed for manual inspection.`,
          detections: [],
        };
      });
    };

    const [parsed, cloudImageUrl] = await Promise.all([
      runDetection(),
      uploadImageToSupabase(imagePath, req.file.filename),
    ]);

    let finalImageUrl = imageUrl;
    const rawBuf = fs.readFileSync(imagePath);
    const imageHash = crypto.createHash('sha256').update(rawBuf).digest('hex');
    if (cloudImageUrl) {
      finalImageUrl = cloudImageUrl;
    } else if (IS_VERCEL) {
      const mime = req.file.mimetype || 'image/jpeg';
      finalImageUrl = `data:${mime};base64,${rawBuf.toString('base64')}`;
    }

    const enrichedDetections = (parsed.detections || []).map((det) => {
      const meta = CIVIC_CLASSES[det.class_id] || {
        id: det.class_id,
        name: det.class_name,
        department: 'General Civic Maintenance',
        defaultSeverity: 'Medium',
        slaHours: 24,
        color: '#64748b',
      };
      return {
        ...det,
        department: meta.department,
        severity: meta.defaultSeverity,
        slaHours: meta.slaHours,
        color: meta.color,
      };
    });

    const top = enrichedDetections[0] || null;

    return res.json({
      imageUrl: finalImageUrl,
      cloudImageUrl: cloudImageUrl || null,
      imageHash,
      mode: parsed.mode,
      modelFile: parsed.model_file || 'civic_10cls_best.pt',
      note: parsed.note || null,
      imageWidth: parsed.image_width,
      imageHeight: parsed.image_height,
      detections: enrichedDetections,
      recommended: top
        ? {
            classId: top.class_id,
            className: top.class_name,
            confidence: top.confidence,
            department: top.department,
            severity: top.severity,
            slaHours: top.slaHours,
          }
        : null,
    });
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to analyze image with civic detection model',
      details: err.message,
    });
  }
});

app.get('/api/reports', authMiddleware, (req, res) => {
  const db = loadDb();
  let reports = [...db.reports];

  if (req.user.role === 'citizen') {
    reports = reports.filter((r) => r.citizenId === req.user.id);
    reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    reports = reports.map((r) => ({
      ...r,
      department: CIVIC_CLASSES[r.primaryClassId]?.department || r.department || 'Others & Manual Inspection',
      priorityScore:
        r.priorityScore ??
        computePriority({
          classId: r.primaryClassId,
          confidence: r.confidence,
          detectionsCount: r.detections?.length || 1,
          nlpTags: r.descriptionNlp?.tags || [],
        }).priorityScore,
    }));

    const { status, classId, severity, department, search } = req.query;
    if (status && status !== 'All') {
      reports = reports.filter((r) => r.status === status);
    }
    if (department && department !== 'All') {
      reports = reports.filter((r) => r.department === department);
    }
    if (req.query.ward && req.query.ward !== 'All') {
      reports = reports.filter((r) => r.ward === req.query.ward);
    }
    if (classId !== undefined && classId !== '' && classId !== 'All') {
      reports = reports.filter((r) => String(r.primaryClassId) === String(classId));
    }
    if (severity && severity !== 'All') {
      reports = reports.filter((r) => r.severity === severity);
    }
    if (search) {
      const q = String(search).toLowerCase();
      reports = reports.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.primaryClassName.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.ward.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q) ||
          r.citizenName.toLowerCase().includes(q)
      );
    }
    // Sort by Priority Score descending (open issues first, then priorityScore, then newest)
    reports.sort((a, b) => {
      const aDone = a.status === 'Resolved' || a.status === 'Rejected' ? 1 : 0;
      const bDone = b.status === 'Resolved' || b.status === 'Rejected' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const scoreDiff = (b.priorityScore || 0) - (a.priorityScore || 0);
      if (scoreDiff !== 0) return scoreDiff;
      const rankDiff = (SEVERITY_RANK[b.severity] || 2) - (SEVERITY_RANK[a.severity] || 2);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  return res.json({ reports });
});

function distanceMeters(a, b) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return Infinity;
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function normalizeLocText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

app.post('/api/reports', authMiddleware, (req, res) => {
  const {
    primaryClassId,
    primaryClassName,
    confidence,
    detections = [],
    imageUrl,
    imageHash = null,
    location,
    ward = 'Ward 14 - Indiranagar',
    coordinates = null,
    description = '',
    modelMode = 'yolo',
  } = req.body || {};

  if (primaryClassId === undefined || !location) {
    return res.status(400).json({
      error: 'Detected issue class and location are required to send a report',
    });
  }

  let clsId = Number(primaryClassId);
  const rawConf = clsId === -1 ? 0 : Number(confidence) || 0;
  const nlp = analyzeIndianDescription(description);
  const nlpClass = inferClassFromText(description);

  let classificationSource = clsId === -1 ? 'manual' : 'yolo';
  let conflictNote = '';

  if (clsId === -1 && nlpClass) {
    // Vision found nothing, but citizen description clearly specifies an issue class
    clsId = nlpClass.classId;
    classificationSource = 'nlp';
  } else if (clsId !== -1 && nlpClass && nlpClass.classId !== clsId) {
    // Vision and citizen text disagree at any confidence -> Manual Inspection
    const visionName = CIVIC_CLASSES[clsId]?.name || primaryClassName || `Class ${clsId}`;
    conflictNote = `Photo AI detected "${visionName}" (${Math.round(rawConf * 100)}%), but description mentions "${nlpClass.className}". Routed to Others & Manual Inspection.`;
    clsId = -1;
    classificationSource = 'conflict_manual';
  } else if (clsId !== -1 && !nlpClass && nlp.tags.length > 0) {
    // Only flag a conflict for issue-type tags, not generic context like "Traffic Disruption" or "Urgent Attention"
    const conflictingTags = nlp.tags.filter(
      (tag) => tag !== 'Traffic Disruption' && tag !== 'Urgent Attention'
    );
    if (conflictingTags.length > 0) {
      const visionName = CIVIC_CLASSES[clsId]?.name || primaryClassName || `Class ${clsId}`;
      conflictNote = `Photo AI detected "${visionName}" (${Math.round(rawConf * 100)}%), but description indicates "${conflictingTags.join(', ')}". Routed to Others & Manual Inspection.`;
      clsId = -1;
      classificationSource = 'conflict_manual';
    }
  } else if (clsId !== -1 && !nlpClass && rawConf < 0.6 && String(description || '').trim().length >= 4) {
    // Low-confidence AI detection (< 60%) with a citizen description that doesn't confirm it -> Manual Inspection
    const visionName = CIVIC_CLASSES[clsId]?.name || primaryClassName || `Class ${clsId}`;
    conflictNote = `Low-confidence Photo AI "${visionName}" (${Math.round(rawConf * 100)}%) did not match citizen description "${String(description).trim()}". Routed to Others & Manual Inspection.`;
    clsId = -1;
    classificationSource = 'conflict_manual';
  }

  const meta = CIVIC_CLASSES[clsId] || CIVIC_CLASSES[-1];

  const db = loadDb();
  const now = new Date().toISOString();
  const normLoc = normalizeLocText(location);

  // Duplicate detection: same uploaded photo hash from the same location -> +1 to existing open ticket
  const duplicate = imageHash
    ? db.reports.find((r) => {
        if (r.status === 'Resolved' || r.status === 'Rejected') return false;
        if (!r.imageHash || r.imageHash !== imageHash) return false;
        const sameText = normLoc && normalizeLocText(r.location) === normLoc;
        const nearCoords =
          coordinates && r.coordinates && distanceMeters(coordinates, r.coordinates) <= 200;
        return Boolean(sameText || nearCoords);
      })
    : null;

  if (duplicate) {
    duplicate.reportCount = (duplicate.reportCount || 1) + 1;
    if (!Array.isArray(duplicate.upvotedBy)) {
      duplicate.upvotedBy = duplicate.citizenId ? [duplicate.citizenId] : [];
    }
    if (!duplicate.upvotedBy.includes(req.user.id)) {
      duplicate.upvotedBy.push(req.user.id);
    }
    duplicate.priorityScore = Math.min(100, (duplicate.priorityScore || 50) + 5);
    duplicate.updatedAt = now;
    saveDb(db);
    syncReportToSupabase(duplicate);

    return res.status(200).json({
      report: duplicate,
      duplicateMerged: true,
      message: `Duplicate photo & location detected! Added +1 to existing ticket ${duplicate.id} (total reports: ${duplicate.reportCount}).`,
    });
  }

  const citizenRecord = db.users.find((u) => u.id === req.user.id);
  const maxNum = db.reports.reduce((max, r) => {
    const n = Number(String(r.id).split('-').pop());
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  const nextNum = maxNum + 1;
  const conf = clsId === -1 ? rawConf : rawConf || 0.85;

  const { priorityScore, severity } = computePriority({
    classId: clsId,
    confidence: conf,
    detectionsCount: detections.length,
    nlpTags: nlp.tags,
  });

  const newReport = {
    id: `V4R-2026-${nextNum}`,
    citizenId: req.user.id,
    citizenName: citizenRecord?.name || req.user.name,
    citizenEmail: citizenRecord?.email || req.user.email,
    citizenPhone: citizenRecord?.phone || '',
    primaryClassId: clsId,
    primaryClassName: clsId === -1 ? meta.name : meta.name,
    confidence: conf,
    priorityScore,
    severity,
    needsManualInspection: clsId === -1,
    classificationSource,
    conflictNote,
    department: meta.department,
    detections,
    imageUrl: imageUrl || null,
    imageHash: imageHash || null,
    reportCount: 1,
    upvotedBy: [req.user.id],
    cloudImageUrl: typeof imageUrl === 'string' && imageUrl.startsWith('http') ? imageUrl : null,
    location: String(location).trim(),
    ward: String(ward).trim(),
    coordinates,
    description: String(description).trim(),
    descriptionNlp: nlp,
    status: 'Submitted',
    assignedTo: '',
    municipalNotes: '',
    modelMode,
    createdAt: now,
    updatedAt: now,
  };

  db.reports.unshift(newReport);
  saveDb(db);
  syncReportToSupabase(newReport);

  return res.status(201).json({ report: newReport });
});

app.post(
  '/api/upload-resolved-image',
  authMiddleware,
  requireRole('municipal'),
  upload.single('image'),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Please capture or upload a resolution photo' });
    }
    const cloudUrl = await uploadImageToSupabase(req.file.path, req.file.filename);
    let finalUrl = `/uploads/${req.file.filename}`;
    if (cloudUrl) {
      finalUrl = cloudUrl;
    } else if (IS_VERCEL) {
      const buf = fs.readFileSync(req.file.path);
      const mime = req.file.mimetype || 'image/jpeg';
      finalUrl = `data:${mime};base64,${buf.toString('base64')}`;
    }
    return res.json({
      imageUrl: finalUrl,
      cloudImageUrl: cloudUrl || null,
    });
  }
);

app.patch('/api/reports/:id', authMiddleware, requireRole('municipal'), (req, res) => {
  const { id } = req.params;
  const { status, assignedTo, municipalNotes, severity, resolvedImageUrl } = req.body || {};

  const db = loadDb();
  const idx = db.reports.findIndex((r) => r.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Report not found' });
  }

  if (status && !REPORT_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid report status' });
  }

  const updated = {
    ...db.reports[idx],
    ...(status !== undefined ? { status } : {}),
    ...(assignedTo !== undefined ? { assignedTo: String(assignedTo).trim() } : {}),
    ...(municipalNotes !== undefined ? { municipalNotes: String(municipalNotes).trim() } : {}),
    ...(severity !== undefined ? { severity } : {}),
    ...(resolvedImageUrl !== undefined
      ? {
          resolvedImageUrl: resolvedImageUrl || null,
          resolvedAt: resolvedImageUrl ? new Date().toISOString() : null,
        }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  db.reports[idx] = updated;
  saveDb(db);
  syncReportToSupabase(updated);

  return res.json({ report: updated });
});

app.delete('/api/reports/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const db = loadDb();
  const idx = db.reports.findIndex((r) => r.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Report not found' });
  }

  const report = db.reports[idx];
  if (req.user.role !== 'municipal' && report.citizenId !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own uploaded reports' });
  }

  db.reports.splice(idx, 1);
  saveDb(db);

  // Extract filenames for local and Supabase cleanup
  const candidates = [report.imageUrl, report.cloudImageUrl, report.resolvedImageUrl].filter(
    (u) => typeof u === 'string' && !u.startsWith('data:')
  );
  const storageFilenames = [];
  for (const urlStr of candidates) {
    const base = path.basename(urlStr.split('?')[0]);
    if (!base) continue;
    storageFilenames.push(base);
    if (urlStr.startsWith('/uploads/')) {
      const localPath = path.join(UPLOADS_DIR, base);
      try {
        if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
      } catch {
        // ignore local delete errors
      }
    }
  }

  deleteReportFromSupabase(id, [...new Set(storageFilenames)]);
  return res.json({ deleted: true, id });
});

app.get('/api/stats', authMiddleware, requireRole('municipal'), (_req, res) => {
  const db = loadDb();
  const reports = db.reports;
  const byStatus = {};
  for (const s of REPORT_STATUSES) {
    byStatus[s] = reports.filter((r) => r.status === s).length;
  }

  const byClass = Object.values(CIVIC_CLASSES).map((cls) => ({
    id: cls.id,
    name: cls.name,
    color: cls.color,
    count: reports.filter((r) => r.primaryClassId === cls.id).length,
  }));

  const byDepartment = {};
  for (const dept of MUNICIPAL_DEPARTMENTS) {
    byDepartment[dept] = reports.filter(
      (r) => (CIVIC_CLASSES[r.primaryClassId]?.department || r.department) === dept
    ).length;
  }

  res.json({
    total: reports.length,
    criticalCount: reports.filter((r) => r.severity === 'Critical' && r.status !== 'Resolved').length,
    highCount: reports.filter((r) => r.severity === 'High' && r.status !== 'Resolved').length,
    manualInspectionCount: reports.filter((r) => r.primaryClassId === -1 && r.status !== 'Resolved').length,
    byStatus,
    byDepartment,
    byClass,
  });
});

app.use((err, _req, res, _next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Image is too large (max 15 MB). Please choose a smaller photo.' });
  }
  return res.status(500).json({ error: err?.message || 'Internal server error' });
});

app.use((err, _req, res, next) => {
  if (!err) return next();
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error:
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image is too large (max 15 MB). Please choose a smaller photo.'
          : `Upload error: ${err.message}`,
    });
  }
  return res.status(500).json({ error: err.message || 'Server error' });
});

if (fs.existsSync(FRONTEND_DIST)) {
  app.use(
    express.static(FRONTEND_DIST, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
}

if (!IS_VERCEL) {
  app.listen(PORT, () => {
    console.log(`Vision4Roads API running on http://localhost:${PORT}`);
    syncInitialDataWithSupabase(loadDb(), saveDb);
  });
}

export default app;
