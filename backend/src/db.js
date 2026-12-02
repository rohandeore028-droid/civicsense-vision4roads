import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp/vision4roads-data' : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function createSeedData() {
  const citizenHash = bcrypt.hashSync('citizen123', 10);
  const municipalHash = bcrypt.hashSync('municipal123', 10);

  return {
    users: [
      {
        id: 'usr-citizen-1',
        role: 'citizen',
        name: 'Aarav Sharma',
        email: 'citizen@vision4roads.local',
        phone: '+91 98765 43210',
        ward: 'Ward 14 - Indiranagar',
        passwordHash: citizenHash,
        createdAt: '2026-11-28T09:00:00.000Z',
      },
      {
        id: 'usr-municipal-1',
        role: 'municipal',
        name: 'Officer Priya Nair',
        email: 'officer@vision4roads.gov',
        phone: '+91 98450 11223',
        badgeId: 'MC-2026-041',
        department: 'Central Civic Command',
        passwordHash: municipalHash,
        createdAt: '2026-11-25T08:00:00.000Z',
      },
    ],
    reports: [],
  };
}

export function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

export function saveDb(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}
