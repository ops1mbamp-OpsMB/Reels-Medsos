import { NotConfiguredError, NotImplementedError } from '../errors.js';

// Setiap adapter menyatakan kapabilitas dan variabel env yang dibutuhkan.
// Panggilan API nyata belum ada: adapter yang credential-nya terisi tetap
// melempar NOT_IMPLEMENTED sampai kode request provider ditulis dan diuji.
export const ADAPTERS = [
  { id: 'veo',    capability: 'text_to_video', env: ['GOOGLE_VEO_API_KEY'],  priority: 1 },
  { id: 'runway', capability: 'text_to_video', env: ['RUNWAY_API_KEY'],      priority: 2 },
  { id: 'kling',  capability: 'text_to_video', env: ['KLING_API_KEY'],       priority: 3 },
  { id: 'luma',   capability: 'text_to_video', env: ['LUMA_API_KEY'],        priority: 4 },
  { id: 'tts',    capability: 'voice',         env: ['TTS_API_KEY'],         priority: 1 },
  { id: 'asr',    capability: 'subtitle',      env: ['ASR_API_KEY'],         priority: 1 }
];

export function isAdapterReady(adapter) {
  return adapter.env.every(name => (process.env[name] || '').trim() !== '');
}

// Memilih provider aktif untuk sebuah kapabilitas, berdasarkan prioritas dan credential.
export function selectProvider(capability, { exclude = [] } = {}) {
  const candidates = ADAPTERS
    .filter(a => a.capability === capability && !exclude.includes(a.id))
    .sort((a, b) => a.priority - b.priority);
  const ready = candidates.find(isAdapterReady);
  if (!ready) {
    const missing = candidates.flatMap(a => a.env);
    throw new NotConfiguredError(`Provider untuk ${capability}`, [...new Set(missing)]);
  }
  return ready;
}

export async function runProviderCall(adapter, action, input) {
  if (!isAdapterReady(adapter)) {
    throw new NotConfiguredError(adapter.id, adapter.env);
  }
  throw new NotImplementedError(`Panggilan ${action} ke ${adapter.id}`);
}
