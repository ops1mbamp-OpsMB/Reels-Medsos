import { NotConfiguredError } from '../errors.js';

// Sesuai dokumentasi API Runway yang dikenal saat ini. Verifikasi ulang endpoint,
// nama model, dan versi header di docs.dev.runwayml.com sebelum produksi.
const BASE = 'https://api.dev.runwayml.com/v1';
const API_VERSION = '2024-11-06';
const MODEL = 'gen4_turbo';

const RATIO_MAP = {
  '16:9': '1280:720',
  '9:16': '720:1280',
  '1:1': '960:960',
  '21:9': '1584:672'
};

export function getKey() {
  const key = (process.env.RUNWAY_API_KEY || '').trim();
  if (!key) throw new NotConfiguredError('Runway', ['RUNWAY_API_KEY']);
  return key;
}

export function isReady() {
  return Boolean((process.env.RUNWAY_API_KEY || '').trim());
}

export function toRunwayRatio(ratio) {
  const mapped = RATIO_MAP[ratio];
  if (!mapped) throw new Error(`Rasio ${ratio} tidak didukung Runway`);
  return mapped;
}

// gen4_turbo hanya menerima durasi 5 atau 10 detik.
export function toRunwayDuration(seconds) {
  return Number(seconds) > 5 ? 10 : 5;
}

function headers() {
  return {
    Authorization: `Bearer ${getKey()}`,
    'X-Runway-Version': API_VERSION,
    'Content-Type': 'application/json'
  };
}

export async function createTextToVideo({ prompt, ratio = '16:9', duration = 5 }) {
  const body = {
    model: MODEL,
    promptText: String(prompt).slice(0, 1000),
    ratio: toRunwayRatio(ratio),
    duration: toRunwayDuration(duration)
  };
  const res = await fetch(`${BASE}/text_to_video`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Runway createTask gagal: HTTP ${res.status} ${data.error || data.message || ''}`.trim());
  }
  if (!data.id) throw new Error('Runway tidak mengembalikan id task');
  return { taskId: data.id };
}

export async function getTask(taskId) {
  const res = await fetch(`${BASE}/tasks/${encodeURIComponent(taskId)}`, { headers: headers() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Runway getTask gagal: HTTP ${res.status}`);
  return {
    status: data.status,
    output: Array.isArray(data.output) ? data.output : [],
    failure: data.failure || data.error || null
  };
}
