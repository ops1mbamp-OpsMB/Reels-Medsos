export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, service: 'unlimited-ai-video-studio-backend', time: new Date().toISOString() });
}
