import { NotConfiguredError } from './errors.js';

// Klien REST Supabase tanpa dependensi. Hanya dijalankan di server.
export function requireSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const missing = [];
  if (!url) missing.push('SUPABASE_URL');
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length) throw new NotConfiguredError('Supabase', missing);
  return { url: url.replace(/\/$/, ''), key };
}

export async function insertRow(table, row) {
  const { url, key } = requireSupabase();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify(row)
  });
  if (!res.ok) throw new Error(`Supabase insert ${table} gagal: HTTP ${res.status}`);
  const [created] = await res.json();
  return created;
}

export async function selectRows(table, query = '') {
  const { url, key } = requireSupabase();
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!res.ok) throw new Error(`Supabase select ${table} gagal: HTTP ${res.status}`);
  return res.json();
}
