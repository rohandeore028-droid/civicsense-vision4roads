import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

let supabase = null;

function getClient() {
  if (supabase) return supabase;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || url.includes('YOUR_PROJECT_ID') || key.includes('YOUR_SERVICE_ROLE_KEY')) {
    return null;
  }
  supabase = createClient(url, key, {
    auth: { persistSession: false },
  });
  return supabase;
}

export function isSupabaseEnabled() {
  return getClient() !== null;
}

export async function pingSupabase() {
  const client = getClient();
  if (!client) return { ok: false, reason: 'not_configured' };
  try {
    const { error } = await client.from('reports').select('id').limit(1);
    if (error) return { ok: false, reason: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'fetch_failed' };
  }
}

function toDbUserRow(u) {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    ward: u.ward || '',
    badge_id: u.badgeId || '',
    department: u.department || '',
    password_hash: u.passwordHash,
    created_at: u.createdAt || new Date().toISOString(),
  };
}

function toDbReportRow(r) {
  return {
    id: r.id,
    citizen_id: r.citizenId,
    citizen_name: r.citizenName,
    citizen_email: r.citizenEmail || '',
    citizen_phone: r.citizenPhone || '',
    primary_class_id: Number(r.primaryClassId),
    primary_class_name: r.primaryClassName,
    confidence: Number(r.confidence || 0),
    priority_score: Number(r.priorityScore || 50),
    severity: r.severity || 'Medium',
    needs_manual_inspection: Boolean(r.needsManualInspection),
    classification_source: r.classificationSource || 'yolo',
    conflict_note: r.conflictNote || '',
    department: r.department,
    detections: r.detections || [],
    image_url: r.imageUrl || null,
    cloud_image_url: r.cloudImageUrl || null,
    location: r.location,
    ward: r.ward || '',
    coordinates: r.coordinates || null,
    description: r.description || '',
    description_nlp: r.descriptionNlp || null,
    status: r.status || 'Submitted',
    assigned_to: r.assignedTo || '',
    municipal_notes: r.municipalNotes || '',
    resolved_image_url: r.resolvedImageUrl || null,
    cloud_resolved_image_url: r.cloudResolvedImageUrl || null,
    resolved_at: r.resolvedAt || null,
    model_mode: r.modelMode || 'yolo',
    created_at: r.createdAt || new Date().toISOString(),
    updated_at: r.updatedAt || new Date().toISOString(),
  };
}

export async function syncUserToSupabase(user) {
  const client = getClient();
  if (!client) return;
  try {
    const { error } = await client.from('users').upsert(toDbUserRow(user), { onConflict: 'id' });
    if (error) console.error('[Supabase user sync]', error.message);
  } catch (err) {
    console.error('[Supabase user sync]', err.message);
  }
}

export async function syncReportToSupabase(report) {
  const client = getClient();
  if (!client) return;
  try {
    const { error } = await client
      .from('reports')
      .upsert(toDbReportRow(report), { onConflict: 'id' });
    if (error) console.error('[Supabase report sync]', error.message);
  } catch (err) {
    console.error('[Supabase report sync]', err.message);
  }
}

export async function deleteReportFromSupabase(reportId, filenames = []) {
  const client = getClient();
  if (!client) return;
  try {
    const { error } = await client.from('reports').delete().eq('id', reportId);
    if (error) console.error('[Supabase report delete]', error.message);
  } catch (err) {
    console.error('[Supabase report delete]', err.message);
  }

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'civic-images';
  const cleanNames = filenames.filter(Boolean);
  if (cleanNames.length > 0) {
    try {
      const { error } = await client.storage.from(bucket).remove(cleanNames);
      if (error) console.error('[Supabase storage remove]', error.message);
    } catch (err) {
      console.error('[Supabase storage remove]', err.message);
    }
  }
}

export async function uploadImageToSupabase(localFilePath, filename) {
  const client = getClient();
  if (!client) return null;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'civic-images';
  try {
    const buffer = fs.readFileSync(localFilePath);
    const ext = path.extname(filename).toLowerCase();
    const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const { error } = await client.storage.from(bucket).upload(filename, buffer, {
      contentType,
      upsert: true,
    });
    if (error) {
      console.error('[Supabase storage upload]', error.message);
      return null;
    }
    const { data } = client.storage.from(bucket).getPublicUrl(filename);
    return data?.publicUrl || null;
  } catch (err) {
    console.error('[Supabase storage upload]', err.message);
    return null;
  }
}

export async function syncInitialDataWithSupabase(localDb, saveLocalDb) {
  const client = getClient();
  if (!client) return;

  try {
    // Push existing local users & reports to Supabase
    if (localDb.users.length > 0) {
      await client
        .from('users')
        .upsert(localDb.users.map(toDbUserRow), { onConflict: 'id' });
    }
    if (localDb.reports.length > 0) {
      await client
        .from('reports')
        .upsert(localDb.reports.map(toDbReportRow), { onConflict: 'id' });
    }

    // Pull any cloud reports not yet present locally
    const { data: cloudReports, error } = await client.from('reports').select('*');
    if (!error && Array.isArray(cloudReports)) {
      const localIds = new Set(localDb.reports.map((r) => r.id));
      let added = 0;
      for (const row of cloudReports) {
        if (!localIds.has(row.id)) {
          localDb.reports.push({
            id: row.id,
            citizenId: row.citizen_id,
            citizenName: row.citizen_name,
            citizenEmail: row.citizen_email,
            citizenPhone: row.citizen_phone,
            primaryClassId: row.primary_class_id,
            primaryClassName: row.primary_class_name,
            confidence: row.confidence,
            priorityScore: row.priority_score,
            severity: row.severity,
            needsManualInspection: row.needs_manual_inspection,
            classificationSource: row.classification_source,
            conflictNote: row.conflict_note,
            department: row.department,
            detections: row.detections || [],
            imageUrl: row.image_url || row.cloud_image_url,
            cloudImageUrl: row.cloud_image_url,
            location: row.location,
            ward: row.ward,
            coordinates: row.coordinates,
            description: row.description,
            descriptionNlp: row.description_nlp,
            status: row.status,
            assignedTo: row.assigned_to,
            municipalNotes: row.municipal_notes,
            resolvedImageUrl: row.resolved_image_url || row.cloud_resolved_image_url,
            cloudResolvedImageUrl: row.cloud_resolved_image_url,
            resolvedAt: row.resolved_at,
            modelMode: row.model_mode,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          });
          added++;
        }
      }
      if (added > 0) {
        saveLocalDb(localDb);
      }
    }
    console.log('Supabase dual-sync connected and synchronized');
  } catch (err) {
    console.error('[Supabase initial sync]', err.message);
  }
}
