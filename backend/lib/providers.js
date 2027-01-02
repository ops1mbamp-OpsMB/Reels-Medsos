// Registry provider. Kunci API hanya dibaca di server dari environment variable.
// Tidak ada panggilan jaringan di sini: status hanya menandai apakah credential sudah diisi.
export const PROVIDERS = [
  { id: 'veo',    name: 'Google Veo',        category: 'AI Video Generation', env: 'GOOGLE_VEO_API_KEY' },
  { id: 'runway', name: 'Runway',            category: 'AI Video Generation', env: 'RUNWAY_API_KEY' },
  { id: 'kling',  name: 'Kling',             category: 'AI Video Generation', env: 'KLING_API_KEY' },
  { id: 'luma',   name: 'Luma AI',           category: 'AI Video Generation', env: 'LUMA_API_KEY' },
  { id: 'tts',    name: 'Provider TTS',      category: 'AI Audio / Voice',    env: 'TTS_API_KEY' },
  { id: 'asr',    name: 'Provider ASR',      category: 'AI Subtitle',         env: 'ASR_API_KEY' },
  { id: 'supabase', name: 'Supabase',        category: 'Database & Storage',  env: 'SUPABASE_URL' },
  { id: 'worker', name: 'Render Worker (FFmpeg/Remotion)', category: 'Video Rendering', env: 'RENDER_WORKER_URL' }
];

export function getProviderStatus() {
  return PROVIDERS.map(p => {
    const configured = Boolean(process.env[p.env] && process.env[p.env].trim());
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      status: configured ? 'Terkonfigurasi' : 'Belum Dikonfigurasi',
      // Nama variabel saja yang dikirim ke klien, nilainya tidak pernah dikirim.
      env: p.env,
      enabled: configured
    };
  });
}
