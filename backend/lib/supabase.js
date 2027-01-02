import { NotConfiguredError } from './errors.js';

export function requireSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const missing = [];
  if (!url) missing.push('SUPABASE_URL');
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length) throw new NotConfiguredError('Supabase', missing);
  return { url: url.replace(/\/$/, ''), key };
}

function baseHeaders(key) {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
}

export async function insertRow(table, row) {
  const { url, key } = requireSupabase();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...baseHeaders(key), Prefer: 'return=representation' },
    body: JSON.stringify(row)
  });
  if (!res.ok) throw new Error(`Supabase insert ${table} gagal: HTTP ${res.status}`);
  const [created] = await res.json();
  return created;
}

export async function selectRows(table, query = '') {
  const { url, key } = requireSupabase();
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, { headers: baseHeaders(key) });
  if (!res.ok) throw new Error(`Supabase select ${table} gagal: HTTP ${res.status}`);
  return res.json();
}

export async function updateRow(table, filter, patch) {
  const { url, key } = requireSupabase();
  const res = await fetch(`${url}/rest/v1/${table}?${filter}`, {
    method: 'PATCH',
    headers: { ...baseHeaders(key), Prefer: 'return=representation' },
    body: JSON.stringify(patch)
  });
  if (!res.ok) throw new Error(`Supabase update ${table} gagal: HTTP ${res.status}`);
  return res.json();
}
