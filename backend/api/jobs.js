import { insertRow, selectRows } from '../lib/supabase.js';
import { NotConfiguredError } from '../lib/errors.js';
import { STAGES, RATIOS, RESOLUTIONS, FPS_OPTIONS } from '../lib/pipeline.js';

const MAX_PROMPT = 4000;

function sendError(res, err) {
  if (err instanceof NotConfiguredError) {
    res.status(503).json({ error: err.message, code: err.code, missing: err.missing });
    return;
  }
  res.status(500).json({ error: err.message });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const rows = await selectRows('studio_jobs', 'select=*&order=created_at.desc&limit=50');
      res.status(200).json({ jobs: rows });
      return;
    }
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    const body = req.body || {};
    const prompt = String(body.prompt || '').trim();
    if (!prompt) return res.status(400).json({ error: 'prompt wajib diisi' });
    if (prompt.length > MAX_PROMPT) return res.status(400).json({ error: `prompt maksimal ${MAX_PROMPT} karakter` });
    const ratio = body.ratio || '16:9';
    const resolution = body.resolution || '1080p';
    const fps = Number(body.fps || 30);
    if (!RATIOS.includes(ratio)) return res.status(400).json({ error: 'ratio tidak valid' });
    if (!RESOLUTIONS.includes(resolution)) return res.status(400).json({ error: 'resolution tidak valid' });
    if (!FPS_OPTIONS.includes(fps)) return res.status(400).json({ error: 'fps tidak valid' });

    // Pekerjaan hanya dibuat sebagai antrean. Tidak ada tahap yang dianggap selesai di sini.
    const project = await insertRow('studio_projects', {
      owner_id: body.ownerId || '00000000-0000-0000-0000-000000000000',
      name: String(body.name || prompt.slice(0, 60)),
      ratio, resolution, fps, status: 'queued'
    });
    const job = await insertRow('studio_jobs', {
      project_id: project.id,
      owner_id: project.owner_id,
      stage: STAGES[0],
      status: 'queued',
      payload: { prompt, ratio, resolution, fps }
    });
    res.status(202).json({ project, job });
  } catch (err) {
    sendError(res, err);
  }
}
