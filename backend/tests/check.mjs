import assert from 'node:assert/strict';
import { selectProvider, runProviderCall, ADAPTERS } from '../lib/adapters/index.js';
import { requireSupabase } from '../lib/supabase.js';
import { NotConfiguredError, NotImplementedError } from '../lib/errors.js';

// 1. Tanpa env: semua provider harus menolak, tidak boleh memilih diam-diam.
for (const k of ADAPTERS.flatMap(a => a.env)) delete process.env[k];
assert.throws(() => selectProvider('text_to_video'), e => e.code === 'NOT_CONFIGURED' && e.missing.includes('RUNWAY_API_KEY'));

// 2. Jika hanya Runway terisi, Runway yang dipilih.
process.env.RUNWAY_API_KEY = 'dummy';
assert.equal(selectProvider('text_to_video').id, 'runway');

// 3. Credential ada tapi panggilan belum diimplementasikan: harus NOT_IMPLEMENTED, bukan sukses palsu.
await assert.rejects(runProviderCall(selectProvider('text_to_video'), 'generate', {}), e => e instanceof NotImplementedError);

// 4. Supabase tanpa env harus menolak.
delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SERVICE_ROLE_KEY;
assert.throws(() => requireSupabase(), e => e instanceof NotConfiguredError && e.missing.length === 2);

console.log('semua pemeriksaan lolos');
