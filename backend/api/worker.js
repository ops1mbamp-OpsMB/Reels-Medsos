import { selectRows, updateRow, insertRow } from '../lib/supabase.js';
import { NotConfiguredError } from '../lib/errors.js';
import * as runway from '../lib/adapters/runway.js';

function authorize(req) {
  const secret = (process.env.WORKER_SECRET || '').trim();
  if (!secret) throw new NotConfiguredError('Worker', ['WORKER_SECRET']);
  if (req.headers.authorization !== `Bearer ${secret}`) {
    const err = new Error('Tidak berwenang');
    err.status = 401;
    throw err;
  }
}

async function logEvent(jobId, level, message) {
  await insertRow('studio_job_events', { job_id: jobId, level, message });
}

// Mengambil satu job antrean dan mengirimnya ke Runway.
async function dispatch() {
  if (!runway.isReady()) throw new NotConfiguredError('Runway', ['RUNWAY_API_KEY']);

  const [job] = await selectRows('studio_jobs', 'status=eq.queued&stage=eq.INPUT&order=created_at.asc&limit=1');
  if (!job) return { picked: null, message: 'Tidak ada job queued.' };

  const attempts = job.attempts + 1;
  await updateRow('studio_jobs', `id=eq.${job.id}`, { status: 'running', provider: 'runway', attempts });

  try {
    const { taskId } = await runway.createTextToVideo({
      prompt: job.payload.prompt,
      ratio: job.payload.ratio,
      duration: 5
    });
    await updateRow('studio_jobs', `id=eq.${job.id}`, { result: { provider_task_id: taskId } });
    await logEvent(job.id, 'info', `Task Runway dibuat: ${taskId}`);
    return { picked: job.id, taskId, status: 'running' };
  } catch (err) {
    const exhausted = attempts >= job.max_attempts;
    await updateRow('studio_jobs', `id=eq.${job.id}`, {
      status: exhausted ? 'failed' : 'queued',
      error: err.message
    });
    await logEvent(job.id, 'error', err.message);
    return { picked: job.id, status: exhausted ? 'failed' : 'queued', error: err.message };
  }
}

// Memeriksa job yang sedang berjalan di Runway dan menyimpan hasilnya.
async function poll() {
  if (!runway.isReady()) throw new NotConfiguredError('Runway', ['RUNWAY_API_KEY']);

  const jobs = await selectRows('studio_jobs', 'status=eq.running&provider=eq.runway&limit=10');
  const results = [];

  for (const job of jobs) {
    const taskId = job.result && job.result.provider_task_id;
    if (!taskId) continue;
    try {
      const task = await runway.getTask(taskId);
      if (task.status === 'SUCCEEDED') {
        const videoUrl = task.output[0] || null;
        await updateRow('studio_jobs', `id=eq.${job.id}`, {
          status: 'completed',
          result: { provider_task_id: taskId, video_url: videoUrl }
        });
        await logEvent(job.id, 'info', 'Video selesai dari Runway.');
        results.push({ id: job.id, status: 'completed', videoUrl });
      } else if (task.status === 'FAILED' || task.status === 'CANCELLED') {
        const message = String(task.failure || task.status);
        await updateRow('studio_jobs', `id=eq.${job.id}`, { status: 'failed', error: message });
        await logEvent(job.id, 'error', `Runway gagal: ${message}`);
        results.push({ id: job.id, status: 'failed', error: message });
      } else {
        results.push({ id: job.id, status: task.status });
      }
    } catch (err) {
      await logEvent(job.id, 'warn', `Gagal memeriksa status: ${err.message}`);
      results.push({ id: job.id, status: 'running', error: err.message });
    }
  }
  return { checked: jobs.length, results };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    authorize(req);
    const action = req.query && req.query.action;
    if (action === 'dispatch') return res.status(200).json(await dispatch());
    if (action === 'poll') return res.status(200).json(await poll());
    return res.status(400).json({ error: 'action harus dispatch atau poll' });
  } catch (err) {
    if (err instanceof NotConfiguredError) {
      return res.status(503).json({ error: err.message, code: err.code, missing: err.missing });
    }
    return res.status(err.status || 500).json({ error: err.message });
  }
}
