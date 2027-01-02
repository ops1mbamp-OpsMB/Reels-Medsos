import { getProviderStatus } from '../lib/providers.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ providers: getProviderStatus(), checkedAt: new Date().toISOString() });
}
