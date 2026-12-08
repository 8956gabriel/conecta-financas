// Chat da Central de Artes: transforma um pedido em português ("arte do terço sexta 19h com a foto do grupo")
// nos campos da arte (modelo, cores, título, texto, informações e legenda).
// Só usuários do painel (rocio_admins) podem usar. A IA roda pelo AI Gateway da Vercel.
const SUPABASE_URL = 'https://fclpcdtnmlpjfgovubra.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZjbHBjZHRubWxwamZnb3Z1YnJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODM3NDUsImV4cCI6MjEwMDg1OTc0NX0.SYo7qhk2Dg33AQO1Rcpm8H6RbJ5ieZGLQR1hcUU16-A';
const MODELO_IA = 'anthropic/claude-haiku-5.5';

const MODELOS = 'aviso, missa, horarios, evento, convite, padroeira, novena, santo, liturgia, versiculo, pastoral, escala, aniversario, batismo, falecimento, dizimo, data, agradecimento';
const TEMAS = 'azul (padrão da paróquia), dourado (festas e celebrações alegres), mariano (Nossa Senhora, novena), roxo (Advento, Quaresma, penitência), verde (Tempo Comum), vermelho (Pentecostes, mártires, Espírito Santo), branco (solenidades, Páscoa, santos), luto (falecimento, oração pelos falecidos), natal';

function sistema(ctx) {
  return `Você é o assistente de comunicação (Pascom) da Paróquia Nossa Senhora do Rocio, em Ivatuba-PR, e cria o TEXTO de artes para Instagram, Facebook e status do WhatsApp.
Responda SOMENTE com um JSON válido, sem nada antes ou depois, com estas chaves:
{"modelo": um de [${MODELOS}],
 "tema": um de [azul, dourado, mariano, roxo, verde, vermelho, branco, luto, natal],
 "formato": "feed" | "retrato" | "story" (use "feed" se o pedido não disser),
 "etiqueta": texto curto em MAIÚSCULAS para a faixa de cima (até 3 palavras),
 "titulo": título forte e curto (até ~8 palavras),
 "sub": frase de apoio acolhedora (até ~25 palavras; pode ser vazia),
 "linhas": informações práticas, uma por linha separadas por \\n, cada uma começando com um emoji (📅 data, 🕒 horário, 📍 local, 🎟️ valor, 🔗 link) — só o que fizer sentido,
 "legenda": legenda pronta para o post (2 a 5 frases, tom católico acolhedor, termine com 3 a 5 hashtags como #ParoquiaNossaSenhoraDoRocio #Ivatuba),
 "resposta": uma frase curta para o coordenador dizendo o que você fez ou perguntando o que faltou}
Regras: escreva em português do Brasil, com linguagem católica respeitosa. Use as cores litúrgicas: ${TEMAS}.
NÃO invente datas, horários, locais ou valores: use os do pedido ou dos dados abaixo; se faltar algo importante, deixe um espaço como "📅 Data" e avise em "resposta".
Hoje é ${ctx.hoje || ''}.
Dados da paróquia (use quando o pedido citar):
${String(ctx.dados || '').slice(0, 6000)}`;
}

async function ehUsuarioDoPainel(token) {
  if (!token) return false;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/rocio_eh_usuario`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!r.ok) return false;
  return (await r.json()) === true;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!(await ehUsuarioDoPainel(token))) return res.status(401).json({ erro: 'Entre no painel para usar o chat de artes.' });

    const corpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const historico = Array.isArray(corpo.historico) ? corpo.historico.slice(-8) : [];
    const pedido = String(corpo.pedido || '').slice(0, 1500).trim();
    if (!pedido) return res.status(400).json({ erro: 'Escreva o que você quer na arte.' });

    const chave = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
    if (!chave) return res.status(500).json({ erro: 'A IA ainda não está ligada neste projeto da Vercel.' });

    const mensagens = [
      { role: 'system', content: sistema(corpo.contexto || {}) },
      ...historico.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 3000) })),
      { role: 'user', content: pedido },
    ];
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODELO_IA, messages: mensagens, max_tokens: 900, temperature: 0.6 }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ erro: 'A IA não respondeu agora. Tente de novo em instantes.', detalhe: j?.error?.message || r.status });
    const texto = j?.choices?.[0]?.message?.content || '';
    const m = texto.match(/\{[\s\S]*\}/);
    if (!m) return res.status(502).json({ erro: 'A IA respondeu num formato inesperado. Tente reformular o pedido.' });
    const arte = JSON.parse(m[0]);
    return res.status(200).json({ arte, bruto: m[0] });
  } catch (e) {
    return res.status(500).json({ erro: 'Erro ao criar a arte: ' + (e.message || e) });
  }
};
