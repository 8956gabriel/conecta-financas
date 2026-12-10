// TEMPORÁRIO: gera uma única vez a foto do Papai Noel (será removido logo em seguida).
import { createHash } from 'node:crypto';

const HASH = '6048db953b9007f705a8b5b36122a14287bb2340541cd0d38ec1f2b59e13079e';
const PROMPT = 'Cinematic, photorealistic portrait of a kind, traditional Santa Claus: an elderly man with a full, voluminous, well-groomed natural white beard and soft white mustache, rosy cheeks, warm twinkling eyes and a gentle welcoming smile, looking at the viewer with kindness. He wears a classic deep red velvet Santa suit with plush white fur trim and a classic red Santa hat with white fur band and pompom. Upper body, centered, framed from mid-chest up, head and hat fully inside the frame with space above the pompom, slightly turned three-quarters, as if about to speak warmly to a child. Soft golden warm key light, gentle rim light, shallow depth of field. Background: dark warm burgundy-red with soft golden bokeh Christmas lights, cozy and magical, elegant and premium. High-end film still quality, rich detail in beard and fabric, natural skin texture. No text, no logos, no watermark, no glasses.';

export default async function handler(req, res) {
  if (createHash('sha256').update(String(req.query?.k || '')).digest('hex') !== HASH) return res.status(404).end();
  const token = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!token) return res.status(503).json({ erro: 'sem token' });
  const r = await fetch('https://ai-gateway.vercel.sh/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: String(req.query?.m || 'openai/gpt-image-2'), prompt: PROMPT, n: 1, size: '1024x1536', quality: 'high', response_format: 'b64_json' }),
  });
  if (!r.ok) return res.status(502).json({ erro: (await r.text()).slice(0, 400) });
  const j = await r.json();
  const b = Buffer.from(j.data?.[0]?.b64_json || '', 'base64');
  res.setHeader('Content-Type', b.toString('ascii', 1, 4) === 'PNG' ? 'image/png' : 'image/jpeg');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(b);
}
