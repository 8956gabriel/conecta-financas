// 🎅 Voz do Papai Noel — gera o áudio (MP3/WAV) da mensagem com o nome da criança.
//
// Ordem de tentativa (a primeira que funcionar é usada):
//   1. ElevenLabs direto ...... só se ELEVENLABS_API_KEY estiver configurada (pago)
//   2. Microsoft "Antonio" (pt-BR-AntonioNeural) — voz neural brasileira GRATUITA, sem chave,
//      pelo serviço de leitura em voz alta do Edge (uso não oficial: pode parar a qualquer momento).
//      Tom levemente mais grave e fala pausada de senhor bondoso (o -2st soava sombrio demais).
//   3. Vercel AI Gateway (Gemini TTS / ElevenLabs) — só se VOZ_GATEWAY=1 (exige crédito na Vercel)
// Se tudo falhar, a página usa a melhor voz pt-BR do próprio aparelho.
//
// Variáveis opcionais (Vercel › Settings › Environment Variables):
//   VOZ_EDGE_NOME / VOZ_EDGE_TOM / VOZ_EDGE_RITMO → voz, tom (padrão -6%) e ritmo (padrão -12%)
//   VOZ_GATEWAY=1, VOZ_MODELO, VOZ_NOME, AI_GATEWAY_API_KEY → usar a AI Gateway da Vercel
//   ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID → usar uma conta própria da ElevenLabs
//
// Privacidade: nada é salvo. O texto só é usado para gerar o áudio; a resposta fica
// em cache na CDN da Vercel, então repetir a mesma mensagem não gera custo de novo.

import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const GATEWAY = 'https://ai-gateway.vercel.sh/v4/ai/speech-model';
const MODELO = process.env.VOZ_MODELO || 'google/gemini-3.8-flash-tts';
const VOZ_GEMINI = process.env.VOZ_NOME || 'Algenib';
const VOZ_ELEVEN = process.env.ELEVENLABS_VOICE_ID || 'pqHfZKP75CyOlbR8g6SU'; // "Bill": masculina, madura e grave

const DIRECAO = [
  'Você é o Papai Noel brasileiro gravando um recado de voz para uma criança.',
  'Fale em português do Brasil, com sotaque brasileiro natural (nunca de Portugal).',
  'Voz masculina de um senhor bondoso: madura, grave, encorpada, aveludada e acolhedora.',
  'Tom carinhoso, alegre e emocionado, com um sorriso na voz e um toque de magia natalina.',
  'Ritmo calmo e moderado, nunca acelerado, com pausas naturais entre as frases.',
  'O "Rou, rou, rou!" é a risada clássica do Papai Noel: uma gargalhada gostosa, grave e de barriga.',
  'Pronuncie o nome da criança com clareza, devagar e com muito carinho.',
  'Sem efeitos exagerados e sem voz infantilizada: soe como uma pessoa de verdade conversando.',
].join(' ');

function limpar(bruto) {
  return String(bruto || '')
    .normalize('NFC')
    .replace(/[<>&{}\[\]\\]/g, ' ') // nada de marcação/código no texto falado
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);
}

function formato(buf) {
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF') return 'audio/wav';
  if (buf.length > 4 && buf.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
  return 'audio/mpeg';
}

async function viaGateway(token, modelo, corpo) {
  const r = await fetch(GATEWAY, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'ai-gateway-protocol-version': '0.0.1',
      'ai-speech-model-specification-version': '4',
      'ai-model-id': modelo,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) throw new Error(`${modelo}: HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
  const j = await r.json();
  const audio = Buffer.from(j.audio || '', 'base64');
  if (audio.length < 2000) throw new Error(`${modelo}: áudio vazio`);
  return audio;
}

async function viaEdge(texto) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 10000, synthesisTimeoutMs: 30000 });
  try {
    await tts.setMetadata(process.env.VOZ_EDGE_NOME || 'pt-BR-AntonioNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(texto, { pitch: process.env.VOZ_EDGE_TOM || '-6%', rate: process.env.VOZ_EDGE_RITMO || '-12%' });
    const partes = [];
    await new Promise((ok, falha) => {
      audioStream.on('data', (d) => partes.push(Buffer.from(d)));
      audioStream.on('close', ok); audioStream.on('end', ok);
      audioStream.on('error', falha);
    });
    const audio = Buffer.concat(partes);
    if (audio.length < 2000) throw new Error('edge: áudio vazio');
    return audio;
  } finally { try { tts.close(); } catch (e) {} }
}

async function viaElevenLabs(chave, texto) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOZ_ELEVEN)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': chave, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: texto,
      model_id: 'eleven_multilingual_v2', // (este modelo não aceita language_code — enviar quebrava a chamada)
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true, speed: 0.9 },
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) throw new Error(`elevenlabs: HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
  const audio = Buffer.from(await r.arrayBuffer());
  if (audio.length < 2000) throw new Error('elevenlabs: áudio vazio');
  return audio;
}

export default async function handler(req, res) {
  const texto = limpar(req.method === 'POST' ? req.body?.texto : req.query?.texto);
  if (!texto) return res.status(400).json({ erro: 'Texto vazio' });

  const tentativas = [];
  if (process.env.ELEVENLABS_API_KEY) tentativas.push(() => viaElevenLabs(process.env.ELEVENLABS_API_KEY, texto));
  tentativas.push(() => viaEdge(texto));
  const token = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (token && process.env.VOZ_GATEWAY === '1') {
    tentativas.push(() => viaGateway(token, MODELO, { text: texto, voice: VOZ_GEMINI, instructions: DIRECAO, language: 'pt-BR', outputFormat: 'mp3' }));
    tentativas.push(() => viaGateway(token, 'elevenlabs/eleven-multilingual-v2', { text: texto, voice: VOZ_ELEVEN, outputFormat: 'mp3', speed: 0.92 }));
  }

  const erros = [];
  for (const t of tentativas) {
    try {
      const audio = await t();
      res.setHeader('Content-Type', formato(audio));
      res.setHeader('Content-Length', audio.length);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
      return res.status(200).send(audio);
    } catch (e) {
      erros.push(String(e?.message || e).slice(0, 200));
    }
  }
  console.error('voz-papai-noel', erros.join(' | '));
  res.setHeader('Cache-Control', 'no-store');
  return res.status(502).json({ erro: 'Não foi possível gerar a voz agora' });
}
