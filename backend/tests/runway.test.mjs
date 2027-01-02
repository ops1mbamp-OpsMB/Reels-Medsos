import assert from 'node:assert/strict';
import handler from '../api/worker.js';
import { toRunwayRatio, toRunwayDuration } from '../lib/adapters/runway.js';

// Mapping rasio dan durasi
assert.equal(toRunwayRatio('16:9'), '1280:720');
assert.equal(toRunwayRatio('9:16'), '720:1280');
assert.throws(() => toRunwayRatio('4:3'));
assert.equal(toRunwayDuration(5), 5);
assert.equal(toRunwayDuration(8), 10);

function fakeRes() {
  return {
    statusCode: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  };
}

const calls = [];
const store = {
  jobs: [{ id: 'job-1', status: 'queued', stage: 'INPUT', provider: null, attempts: 0, max_attempts: 3,
           payload: { prompt: 'Matahari terbenam di desa', ratio: '16:9' }, result: null, created_at: '2027-01-03' }],
  events: []
};

globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url, method: opts.method || 'GET', body: opts.body, headers: opts.headers });
  const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
  if (url.includes('/rest/v1/studio_jobs') && (opts.method || 'GET') === 'GET') {
    return json(store.jobs.filter(j => j.status === 'queued').slice(0, 1));
  }
  if (url.includes('/rest/v1/studio_jobs') && opts.method === 'PATCH') {
    const id = url.match(/id=eq\.([^&]+)/)[1];
    const job = store.jobs.find(j => j.id === id);
    Object.assign(job, JSON.parse(opts.body));
    return json([job]);
  }
  if (url.includes('/rest/v1/studio_job_events')) { store.events.push(JSON.parse(opts.body)); return json([{}]); }
  if (url.includes('api.dev.runwayml.com/v1/text_to_video')) return json({ id: 'task-abc' });
  throw new Error('URL tak terduga: ' + url);
};

process.env.WORKER_SECRET = 'rahasia';
process.env.SUPABASE_URL = 'https://dummy.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc';

// 1. Tanpa RUNWAY_API_KEY: harus 503, tidak boleh mengklaim job
delete process.env.RUNWAY_API_KEY;
let res = fakeRes();
await handler({ method: 'POST', headers: { authorization: 'Bearer rahasia' }, query: { action: 'dispatch' } }, res);
assert.equal(res.statusCode, 503);
assert.deepEqual(res.body.missing, ['RUNWAY_API_KEY']);
assert.equal(store.jobs[0].status, 'queued');

// 2. Tanpa otorisasi: 401
process.env.RUNWAY_API_KEY = 'dummy-runway';
res = fakeRes();
await handler({ method: 'POST', headers: {}, query: { action: 'dispatch' } }, res);
assert.equal(res.statusCode, 401);

// 3. Dispatch sukses: job diklaim lalu dikirim ke Runway
res = fakeRes();
await handler({ method: 'POST', headers: { authorization: 'Bearer rahasia' }, query: { action: 'dispatch' } }, res);
assert.equal(res.statusCode, 200);
assert.equal(res.body.taskId, 'task-abc');
assert.equal(store.jobs[0].status, 'running');
assert.equal(store.jobs[0].provider, 'runway');
assert.equal(store.jobs[0].result.provider_task_id, 'task-abc');
const runwayCall = calls.find(c => c.url.includes('text_to_video'));
const sent = JSON.parse(runwayCall.body);
assert.equal(sent.ratio, '1280:720');
assert.equal(sent.duration, 5);
assert.equal(sent.promptText, 'Matahari terbenam di desa');
assert.equal(runwayCall.headers['X-Runway-Version'], '2024-11-06');

console.log('semua pemeriksaan runway lolos');
