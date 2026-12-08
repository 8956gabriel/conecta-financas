/* ============================================================
   Central de Artes — gera artes prontas para redes sociais e WhatsApp
   (feed 1080×1080, retrato 1080×1350 e story 1080×1920), no navegador.
   Usa os dados do painel (D) e o logo da paróquia (LOGO).
   ============================================================ */
'use strict';

const TEMAS_ARTE = {
  azul: { nome: 'Azul da paróquia', fundo: ['#1d4ed8', '#1e3a5f', '#0a1628'], destaque: '#67e8f9', texto: '#ffffff' },
  dourado: { nome: 'Dourado festivo', fundo: ['#7c2d12', '#b45309', '#1c1917'], destaque: '#fde68a', texto: '#ffffff' },
  mariano: { nome: 'Celeste (Maria)', fundo: ['#38bdf8', '#1d4ed8', '#1e3a8a'], destaque: '#fef9c3', texto: '#ffffff' },
  roxo: { nome: 'Roxo (Advento e Quaresma)', fundo: ['#7e22ce', '#4c1d95', '#1e1b4b'], destaque: '#f5d0fe', texto: '#ffffff' },
  verde: { nome: 'Verde (Tempo Comum)', fundo: ['#16a34a', '#14532d', '#052e16'], destaque: '#bbf7d0', texto: '#ffffff' },
  vermelho: { nome: 'Vermelho (Pentecostes e mártires)', fundo: ['#dc2626', '#7f1d1d', '#1c0a0a'], destaque: '#fecaca', texto: '#ffffff' },
  branco: { nome: 'Branco e dourado (solenidades)', fundo: ['#ffffff', '#f8fafc', '#e2e8f0'], destaque: '#b45309', texto: '#0f172a' },
  luto: { nome: 'Sóbrio (luto e oração)', fundo: ['#334155', '#1e293b', '#020617'], destaque: '#cbd5e1', texto: '#ffffff' },
  natal: { nome: 'Natal', fundo: ['#b91c1c', '#7f1d1d', '#14532d'], destaque: '#fde68a', texto: '#ffffff' },
};
const FORMATOS_ARTE = { feed: ['Feed (quadrado)', 1080, 1080], retrato: ['Feed retrato', 1080, 1350], story: ['Story / Status', 1080, 1920] };

const proxEvento = (tipo) => (D.ev || []).filter((e) => e.data && e.data >= hojeISO() && (!tipo || e.tipo === tipo)).sort((a, b) => a.data.localeCompare(b.data))[0];
const dataExtenso = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : '');
const horaTxt = (h) => (h ? String(h).slice(0, 5).replace(':', 'h').replace('h00', 'h') : '');
const prim = (n) => String(n || '').split(' ')[0];

// Cada modelo: rótulo, tema padrão, campos e valores iniciais (puxados do banco quando dá)
const MODELOS_ARTE = {
  aviso: { ic: '📢', nome: 'Aviso para a comunidade', tema: 'azul', etiqueta: 'AVISO', ini: () => { const a = (D.av || [])[0]; return { titulo: a?.titulo || 'Aviso importante', sub: a?.texto?.slice(0, 160) || '', linhas: '' }; } },
  missa: { ic: '⛪', nome: 'Missa / Celebração', tema: 'azul', etiqueta: 'SANTA MISSA', ini: () => { const e = proxEvento('celebracao'); return e ? { titulo: e.titulo, sub: 'Participe com a sua família!', linhas: `📅 ${dataExtenso(e.data)}\n🕒 ${horaTxt(e.hora)}\n📍 ${e.local || 'Igreja Matriz'}` } : { titulo: 'Santa Missa', sub: 'Venha celebrar conosco!', linhas: '📅 Domingo\n🕒 8h e 19h\n📍 Paróquia Nossa Senhora do Rocio' }; } },
  horarios: { ic: '🕒', nome: 'Horários de missa da semana', tema: 'azul', etiqueta: 'HORÁRIOS DE MISSA', ini: () => { const por = {}; for (const m of D.mi || []) (por[m.dia_semana] ||= []).push(horaTxt(m.hora)); return { titulo: 'Horários de Missa', sub: 'Paróquia Nossa Senhora do Rocio', linhas: Object.entries(por).map(([d, hs]) => `${DIAS[d]}: ${hs.join(' e ')}`).join('\n') }; } },
  evento: { ic: '🎉', nome: 'Evento / Festa', tema: 'dourado', etiqueta: 'EVENTO', ini: () => { const e = proxEvento(); return e ? { titulo: e.titulo, sub: (e.descricao || '').slice(0, 140), linhas: `📅 ${dataExtenso(e.data)}${e.hora ? `\n🕒 ${horaTxt(e.hora)}` : ''}${e.local ? `\n📍 ${e.local}` : ''}${e.valor > 0 ? `\n🎟️ ${brl(e.valor)}` : ''}` } : { titulo: 'Nome do evento', sub: 'Venha participar!', linhas: '📅 Data\n🕒 Horário\n📍 Local' }; } },
  convite: { ic: '🎟️', nome: 'Convite / Inscrições abertas', tema: 'dourado', etiqueta: 'INSCRIÇÕES ABERTAS', ini: () => { const e = (D.ev || []).find((x) => x.inscricoes_abertas && x.data >= hojeISO()) || proxEvento(); return { titulo: e?.titulo || 'Retiro / Encontro', sub: 'Garanta a sua vaga pelo site da paróquia!', linhas: e ? `📅 ${dataExtenso(e.data)}${e.valor > 0 ? `\n🎟️ ${brl(e.valor)}` : ''}\n🔗 ${location.host}/eventos` : `🔗 ${location.host}/eventos` }; } },
  padroeira: { ic: '👑', nome: 'Festa da Padroeira', tema: 'mariano', etiqueta: 'FESTA DA PADROEIRA', ini: () => ({ titulo: 'Nossa Senhora do Rocio', sub: 'Padroeira de Ivatuba — rogai por nós!', linhas: (D.fe || []).filter((x) => /festa/i.test(x.titulo)).map((x) => `📅 ${x.dia} · ${x.horario || ''}`).join('\n') || '📅 15 de novembro\n🕒 Missas às 8h, 10h e 19h' }) },
  novena: { ic: '🕯️', nome: 'Dia de novena', tema: 'mariano', etiqueta: 'NOVENA', ini: () => { const n = (D.fe || [])[0]; return { titulo: n?.titulo || '1º dia da Novena', sub: n?.descricao?.slice(0, 140) || 'Venha rezar conosco!', linhas: `📅 ${n?.dia || 'Data'}\n🕒 ${n?.horario || '19h'}\n📍 Igreja Matriz` }; } },
  santo: { ic: '😇', nome: 'Santo do dia', tema: 'branco', etiqueta: 'SANTO DO DIA', ini: () => { const h = new Date(); const c = typeof celebracoesDoAno === 'function' ? celebracoesDoAno(h.getFullYear()).find((x) => x[0] === h.getMonth() + 1 && x[1] === h.getDate()) : null; return { titulo: c ? c[2] : 'Santos e santas de Deus', sub: c ? '' : 'rogai por nós!', linhas: h.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) }; } },
  liturgia: { ic: '📖', nome: 'Liturgia / Evangelho do dia', tema: 'verde', etiqueta: 'LITURGIA DO DIA', ini: () => { const l = (D.li || []).find((x) => x.data === hojeISO()); return { titulo: l?.titulo || 'Evangelho do dia', sub: l?.reflexao?.slice(0, 160) || '', linhas: l ? [l.leitura1 && `1ª Leitura: ${l.leitura1}`, l.salmo && `Salmo: ${l.salmo}`, l.leitura2 && `2ª Leitura: ${l.leitura2}`, l.evangelho && `Evangelho: ${l.evangelho}`].filter(Boolean).join('\n') : new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) }; } },
  calendario: { ic: '📆', nome: 'Calendário litúrgico do mês', tema: 'azul', etiqueta: 'CALENDÁRIO LITÚRGICO', ini: () => { const d = new Date(); return { titulo: '', sub: '', linhas: '' }; } },
  versiculo: { ic: '✝️', nome: 'Versículo / Frase de fé', tema: 'azul', etiqueta: 'PALAVRA DE DEUS', ini: () => ({ titulo: '“O Senhor é meu pastor, nada me faltará.”', sub: 'Salmo 23,1', linhas: '' }) },
  pastoral: { ic: '👥', nome: 'Encontro de pastoral ou grupo', tema: 'azul', etiqueta: 'PASTORAL', ini: () => { const p = (D.pa || []).find((x) => x.nome === (typeof minhaPastoral === 'function' ? minhaPastoral() : '')) || (D.pa || [])[0]; return { titulo: p?.nome || 'Grupo de Oração', sub: p?.descricao?.slice(0, 140) || 'Venha participar!', linhas: [p?.dia_horario && `🗓️ ${p.dia_horario}`, p?.local && `📍 ${p.local}`].filter(Boolean).join('\n') || '🗓️ Dia e horário\n📍 Local' }; } },
  escala: { ic: '🗓️', nome: 'Escala da semana', tema: 'azul', etiqueta: 'ESCALA', ini: () => { const e = (D.es || [])[0]; const prox = e?.dados?.filter((x) => x.data >= hojeISO()).slice(0, 4) || []; return { titulo: e ? e.titulo.replace(/^Escala\s*—?\s*/, 'Escala ') : 'Escala dos Leitores', sub: '', linhas: prox.map((x) => `${dataBR(x.data).slice(0, 5)} ${x.hora} — ${Object.entries(x.funcoes).map(([f, n]) => `${f}: ${n}`).join(' · ')}`).join('\n') || 'Domingo 8h — Maria, João\nDomingo 19h — Ana, Pedro' }; } },
  aniversario: { ic: '🎂', nome: 'Aniversariante', tema: 'dourado', etiqueta: 'FELIZ ANIVERSÁRIO', ini: () => { const mes = String(new Date().getMonth() + 1).padStart(2, '0'); const d = (D.dz || []).find((x) => x.nascimento && x.nascimento.slice(5, 7) === mes); return { titulo: d ? d.nome : 'Nome do aniversariante', sub: 'Que Nossa Senhora do Rocio interceda por você e Deus abençoe o seu novo ano de vida!', linhas: d ? `🎉 ${d.nascimento.slice(8)}/${mes}` : '' }; } },
  batismo: { ic: '💧', nome: 'Batizados / Sacramentos', tema: 'mariano', etiqueta: 'SACRAMENTOS', ini: () => ({ titulo: 'Bem-vindos à família de Deus!', sub: 'Parabéns aos batizados e às suas famílias.', linhas: 'Nomes das crianças' }) },
  falecimento: { ic: '🕊️', nome: 'Falecimento / Missa de 7º dia', tema: 'luto', etiqueta: 'MISSA DE 7º DIA', ini: () => ({ titulo: 'Nome da pessoa', sub: '“Eu sou a ressurreição e a vida.” (Jo 11,25)', linhas: '📅 Data\n🕒 Horário\n📍 Paróquia Nossa Senhora do Rocio' }) },
  dizimo: { ic: '💙', nome: 'Campanha do dízimo', tema: 'azul', etiqueta: 'DÍZIMO', ini: () => ({ titulo: 'Seja dizimista!', sub: '“Deus ama quem dá com alegria.” (2Cor 9,7)', linhas: `${D.cf?.pix_chave ? `PIX: ${D.cf.pix_chave}\n` : ''}🔗 ${location.host}/dizimo` }) },
  data: { ic: '🌹', nome: 'Data comemorativa (Natal, Páscoa, Mães…)', tema: 'natal', etiqueta: 'FELIZ NATAL', ini: () => ({ titulo: 'Feliz e Santo Natal!', sub: 'Que o Menino Jesus renove a esperança em cada lar de Ivatuba.', linhas: 'Paróquia Nossa Senhora do Rocio' }) },
  agradecimento: { ic: '🙏', nome: 'Agradecimento', tema: 'dourado', etiqueta: 'GRATIDÃO', ini: () => ({ titulo: 'Muito obrigado!', sub: 'A todos que ajudaram e participaram. Deus recompense a generosidade de cada um!', linhas: '' }) },
};

let ARTE = null;     // estado atual
let FOTO_ARTE = null; // Image da foto de fundo
let LOGO_IMG = null;

function carregarLogoArte() {
  return new Promise((ok) => {
    if (LOGO_IMG) return ok(LOGO_IMG);
    const svg = LOGO.replace('<svg ', '<svg width="400" height="400" ');
    const img = new Image();
    img.onload = () => { LOGO_IMG = img; ok(img); };
    img.onerror = () => ok(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function novaArte(modelo) {
  const m = MODELOS_ARTE[modelo];
  const v = m.ini();
  ARTE = { modelo, tema: m.tema, formato: ARTE?.formato || 'feed', etiqueta: m.etiqueta, titulo: v.titulo, sub: v.sub || '', linhas: v.linhas || '', rodape: true, dia: ARTE?.dia || hojeISO(), mes: ARTE?.mes || hojeISO().slice(0, 7) };
  if (modelo === 'calendario') { ARTE.formato = 'story'; preencherCalendario(); }
  if (modelo === 'santo' || modelo === 'liturgia') preencherDoDia();
  if (modelo === 'data') {
    const mes = new Date().getMonth();
    if (mes >= 2 && mes <= 3) Object.assign(ARTE, { tema: 'branco', etiqueta: 'FELIZ PÁSCOA', titulo: 'Cristo ressuscitou! Aleluia!', sub: 'Uma santa e abençoada Páscoa a todas as famílias.' });
    else if (mes === 4) Object.assign(ARTE, { tema: 'mariano', etiqueta: 'DIA DAS MÃES', titulo: 'Feliz Dia das Mães!', sub: 'Que Maria, Mãe de Deus, abençoe todas as mães da nossa comunidade.' });
  }
}

function rArtes() {
  if (!ARTE) novaArte('aviso');
  const T = TEMAS_ARTE;
  $('#conteudo').innerHTML = `<div class="card chat-arte" style="margin-bottom:16px">
    <div class="secao-tit" style="margin:0 0 8px"><h3 style="margin:0">💬 Peça a sua arte</h3><small class="meta" style="margin:0">Escreva do seu jeito — a IA preenche a arte para você</small></div>
    <div id="chat-hist" class="chat-hist">${HIST_IA.map((m) => `<div class="msg ${m.role === 'user' ? 'eu' : 'ia'}">${esc(m.mostrar || m.content)}</div>`).join('')}</div>
    <form id="f-chat" class="chat-linha"><textarea name="pedido" rows="2" placeholder="Ex.: arte do Terço dos Homens nesta sexta às 19h30 na Matriz, com cores de Nossa Senhora, para o status do WhatsApp"></textarea><button class="btn ouro" id="b-chat">✨ Criar</button></form>
    <div class="acoes" style="margin-top:10px">
      <button class="btn peq" onclick="abrirChatGPT()">🤖 Pedir ideias ao ChatGPT</button>
      <button class="btn peq" onclick="abrirCanva()">🎨 Editar no Canva</button>
      ${HIST_IA.length ? '<button class="btn peq" onclick="HIST_IA=[];rArtes()">Limpar conversa</button>' : ''}
    </div>
  </div>
  <p class="meta" style="margin-top:0">Ou escolha a ocasião, ajuste o texto e baixe a arte pronta para o Instagram, o Facebook e o status do WhatsApp.</p>
  <div class="chips">${Object.entries(MODELOS_ARTE).map(([k, m]) => `<button class="${ARTE.modelo === k ? 'on' : ''}" onclick="novaArte('${k}');rArtes()">${m.ic} ${m.nome}</button>`).join('')}</div>
  <div class="grade g2" style="align-items:start">
    <div class="card">
      <form class="form" id="f-arte" onsubmit="return false">
        <div class="l2"><label>Formato<select name="formato">${Object.entries(FORMATOS_ARTE).map(([k, [n, w, h]]) => `<option value="${k}"${ARTE.formato === k ? ' selected' : ''}>${n} (${w}×${h})</option>`).join('')}</select></label>
        <label>Cores<select name="tema">${Object.entries(T).map(([k, t]) => `<option value="${k}"${ARTE.tema === k ? ' selected' : ''}>${t.nome}</option>`).join('')}</select></label></div>
        ${ARTE.modelo === 'santo' || ARTE.modelo === 'liturgia' ? `<label>📅 Dia (preenche sozinho pela Liturgia da CNBB)<input type="date" name="dia" value="${ARTE.dia}"></label>` : ''}
        ${ARTE.modelo === 'calendario' ? `<label>📆 Mês do calendário<input type="month" name="mes" value="${ARTE.mes}"></label>` : ''}
        <label>Etiqueta (texto pequeno em cima)<input name="etiqueta" value="${esc(ARTE.etiqueta)}" maxlength="40"></label>
        <label>Título<textarea name="titulo" style="min-height:60px">${esc(ARTE.titulo)}</textarea></label>
        <label>Texto de apoio<textarea name="sub" style="min-height:60px">${esc(ARTE.sub)}</textarea></label>
        <label>Informações (uma por linha: data, horário, local…)<textarea name="linhas">${esc(ARTE.linhas)}</textarea></label>
        <label>Foto de fundo (opcional)<input type="file" name="foto" accept="image/*"></label>
        ${(D.ga || []).length ? `<label>…ou uma foto da galeria<select name="galeria"><option value="">— sem foto —</option>${D.ga.map((f) => `<option value="${esc(urlFoto(f))}">${esc(f.titulo || f.categoria || 'foto')} ${dataBR(f.data)}</option>`).join('')}</select></label>` : ''}
        <label class="check"><input type="checkbox" name="rodape"${ARTE.rodape ? ' checked' : ''}> Mostrar Instagram e WhatsApp no rodapé</label>
      </form>
    </div>
    <div>
      <div class="card" style="padding:12px;text-align:center"><canvas id="cv-arte" style="width:100%;height:auto;border-radius:10px;box-shadow:0 10px 30px #0002"></canvas></div>
      <div class="acoes" style="justify-content:center">
        <button class="btn ouro" onclick="baixarArte()">⬇️ Baixar imagem</button>
        <button class="btn verde" onclick="compartilharArte()">📤 Enviar (WhatsApp, Instagram…)</button>
        <button class="btn" onclick="copiarLegenda()">📋 Copiar legenda</button>
      </div>
      <p class="meta" style="justify-content:center">No celular, "Enviar" abre direto o WhatsApp ou o Instagram com a imagem.</p>
    </div>
  </div>`;
  const f = $('#f-arte');
  f.oninput = (e) => {
    if (e.target.name === 'foto' || e.target.name === 'galeria') return;
    if (e.target.name === 'dia') { if (e.target.value) { ARTE.dia = e.target.value; preencherDoDia(true); } return; }
    if (e.target.name === 'mes') { if (e.target.value) { ARTE.mes = e.target.value; preencherCalendario(); rArtes(); } return; }
    for (const k of ['formato', 'tema', 'etiqueta', 'titulo', 'sub', 'linhas']) ARTE[k] = f.elements[k].value;
    ARTE.rodape = f.elements.rodape.checked;
    desenharArte();
  };
  f.elements.foto.onchange = (e) => {
    const arq = e.target.files[0]; if (!arq) return;
    const img = new Image(); img.onload = () => { FOTO_ARTE = img; desenharArte(); }; img.src = URL.createObjectURL(arq);
  };
  if (f.elements.galeria) f.elements.galeria.onchange = (e) => {
    if (!e.target.value) { FOTO_ARTE = null; desenharArte(); return; }
    const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { FOTO_ARTE = img; desenharArte(); }; img.onerror = () => toast('Não consegui abrir essa foto', true); img.src = e.target.value;
  };
  $('#f-chat').onsubmit = (e) => { e.preventDefault(); pedirIA(e.target.pedido.value); };
  $('#f-chat').pedido.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pedirIA(e.target.value); } };
  const h = $('#chat-hist'); if (h) h.scrollTop = h.scrollHeight;
  carregarLogoArte().then(() => (document.fonts?.ready || Promise.resolve()).then(desenharArte));
}

function quebrar(ctx, texto, larg) {
  const out = [];
  for (const par of String(texto || '').split('\n')) {
    let linha = '';
    for (const p of par.split(' ')) {
      const t = linha ? linha + ' ' + p : p;
      if (ctx.measureText(t).width > larg && linha) { out.push(linha); linha = p; } else linha = t;
    }
    out.push(linha);
  }
  return out;
}

function desenharArte() {
  const cv = $('#cv-arte'); if (!cv || !ARTE) return;
  const [, W, H] = FORMATOS_ARTE[ARTE.formato];
  const T = TEMAS_ARTE[ARTE.tema] || TEMAS_ARTE.azul;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // fundo
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, T.fundo[0]); g.addColorStop(0.5, T.fundo[1]); g.addColorStop(1, T.fundo[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (FOTO_ARTE) {
    const r = Math.max(W / FOTO_ARTE.width, H / FOTO_ARTE.height);
    const fw = FOTO_ARTE.width * r, fh = FOTO_ARTE.height * r;
    ctx.drawImage(FOTO_ARTE, (W - fw) / 2, (H - fh) / 2, fw, fh);
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, '#000000aa'); v.addColorStop(0.45, '#00000066'); v.addColorStop(1, '#000000dd');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  } else {
    // auréola decorativa
    ctx.save(); ctx.globalAlpha = 0.14; ctx.strokeStyle = T.destaque; ctx.lineWidth = 3;
    for (const [x, y, r] of [[W * 0.88, H * 0.1, W * 0.32], [W * 0.88, H * 0.1, W * 0.25], [W * 0.05, H * 0.95, W * 0.28]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  const corTxt = FOTO_ARTE ? '#ffffff' : T.texto;
  const corDest = FOTO_ARTE && ARTE.tema === 'branco' ? '#fde68a' : T.destaque;
  const M = 90;
  // cabeçalho: logo + nome da paróquia
  const tamLogo = 120;
  if (LOGO_IMG) ctx.drawImage(LOGO_IMG, M, M - 20, tamLogo, tamLogo);
  ctx.fillStyle = corTxt; ctx.textBaseline = 'middle';
  ctx.font = '700 34px Inter, Arial, sans-serif';
  ctx.fillText('Paróquia Nossa Senhora do Rocio', M + tamLogo + 26, M + 18);
  ctx.globalAlpha = 0.8; ctx.font = '500 26px Inter, Arial, sans-serif';
  ctx.fillText('Ivatuba – PR', M + tamLogo + 26, M + 58);
  ctx.globalAlpha = 1;
  const larg = W - M * 2;
  if (ARTE.modelo === 'calendario') { desenharCalendario(ctx, W, H, M, tamLogo, T, corTxt, corDest); return; }
  // bloco de texto (centralizado na vertical)
  ctx.textBaseline = 'alphabetic';
  let tamT = ARTE.formato === 'story' ? 96 : 84;
  ctx.font = `800 ${tamT}px Inter, Arial, sans-serif`;
  let linT = quebrar(ctx, ARTE.titulo, larg);
  while (linT.length > 4 && tamT > 54) { tamT -= 6; ctx.font = `800 ${tamT}px Inter, Arial, sans-serif`; linT = quebrar(ctx, ARTE.titulo, larg); }
  ctx.font = '500 38px Inter, Arial, sans-serif';
  const linS = ARTE.sub ? quebrar(ctx, ARTE.sub, larg) : [];
  ctx.font = '600 40px Inter, Arial, sans-serif';
  const linI = ARTE.linhas ? quebrar(ctx, ARTE.linhas, larg - 40) : [];
  const altT = linT.length * tamT * 1.12, altS = linS.length * 52, altI = linI.length ? linI.length * 62 + 50 : 0;
  const altEt = ARTE.etiqueta ? 80 : 0;
  const total = altEt + altT + (altS ? altS + 30 : 0) + (altI ? altI + 30 : 0);
  const topo = M + tamLogo + 60, base = H - M - (ARTE.rodape ? 90 : 20);
  let y = Math.max(topo, topo + (base - topo - total) / 2);
  // etiqueta
  if (ARTE.etiqueta) {
    ctx.font = '800 30px Inter, Arial, sans-serif';
    const tw = ctx.measureText(ARTE.etiqueta.toUpperCase()).width + 50;
    ctx.fillStyle = corDest; rRect(ctx, M, y, tw, 56, 28); ctx.fill();
    ctx.fillStyle = ARTE.tema === 'branco' && !FOTO_ARTE ? '#ffffff' : T.fundo[2];
    ctx.textBaseline = 'middle'; ctx.fillText(ARTE.etiqueta.toUpperCase(), M + 25, y + 29); ctx.textBaseline = 'alphabetic';
    y += altEt;
  }
  // título
  ctx.fillStyle = corTxt; ctx.font = `800 ${tamT}px Inter, Arial, sans-serif`;
  for (const l of linT) { y += tamT * 1.05; ctx.fillText(l, M, y); }
  y += tamT * 0.07;
  // linha decorativa
  ctx.fillStyle = corDest; ctx.fillRect(M, y + 18, 120, 8); y += 30;
  // subtítulo
  if (linS.length) { ctx.fillStyle = corTxt; ctx.globalAlpha = 0.9; ctx.font = '500 38px Inter, Arial, sans-serif'; for (const l of linS) { y += 52; ctx.fillText(l, M, y); } ctx.globalAlpha = 1; y += 30; }
  // caixa de informações
  if (linI.length) {
    y += 20;
    const h = linI.length * 62 + 40;
    ctx.fillStyle = FOTO_ARTE || ARTE.tema !== 'branco' ? '#ffffff22' : '#0f172a10'; rRect(ctx, M, y, larg, h, 26); ctx.fill();
    ctx.fillStyle = corTxt; ctx.font = '600 40px Inter, Arial, sans-serif';
    let yy = y + 20;
    for (const l of linI) { yy += 62; ctx.fillText(l, M + 30, yy - 12); }
  }
  rodapeArte(ctx, H, M, corTxt);
}
function rodapeArte(ctx, H, M, corTxt) {
  if (ARTE.rodape) {
    const ig = D.cf?.instagram ? '@' + D.cf.instagram : '@rocioivatuba';
    const wa = D.cf?.whatsapp ? telBR(D.cf.whatsapp) : '';
    ctx.fillStyle = corTxt; ctx.globalAlpha = 0.85; ctx.font = '600 30px Inter, Arial, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText(`📷 ${ig}${wa ? '   ·   💬 ' + wa : ''}`, M, H - M + 10);
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }
}
function rRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

function nomeArquivoArte() { return 'arte-' + (ARTE.titulo || 'paroquia').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.png'; }
function blobArte() { return new Promise((ok, erro) => { try { $('#cv-arte').toBlob((b) => (b ? ok(b) : erro(new Error('Não foi possível gerar a imagem'))), 'image/png'); } catch (e) { erro(e); } }); }
async function baixarArte() {
  try { const b = await blobArte(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomeArquivoArte(); a.click(); }
  catch (e) { toast('Essa foto da galeria não pode ser usada na arte. Envie a foto pelo campo "Foto de fundo".', true); }
}
function legendaArte() {
  if (ARTE.legenda) return ARTE.legenda;
  const tags = '#ParoquiaNossaSenhoraDoRocio #Ivatuba #IgrejaCatolica' + (ARTE.modelo === 'padroeira' || ARTE.modelo === 'novena' ? ' #NossaSenhoraDoRocio' : '');
  return `${ARTE.titulo}\n\n${ARTE.sub ? ARTE.sub + '\n\n' : ''}${ARTE.linhas ? ARTE.linhas + '\n\n' : ''}${tags}`;
}
async function compartilharArte() {
  try {
    const b = await blobArte();
    const arq = new File([b], nomeArquivoArte(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [arq] })) { await navigator.share({ files: [arq], text: legendaArte() }); return; }
    toast('Neste aparelho, baixe a imagem e envie pelo WhatsApp ou Instagram.'); baixarArte();
  } catch (e) { if (e?.name !== 'AbortError') toast('Não foi possível compartilhar. Use "Baixar imagem".', true); }
}
function copiarLegenda() { navigator.clipboard.writeText(legendaArte()).then(() => toast('Legenda copiada')); }

// ============================================================
// Chat com IA, ChatGPT e Canva
// ============================================================
let HIST_IA = [];
function contextoIA() {
  const linhas = [];
  linhas.push('Missas fixas: ' + (D.mi || []).map((m) => `${DIAS[m.dia_semana]} ${horaTxt(m.hora)} (${m.local || 'Matriz'})`).join('; '));
  const ev = (D.ev || []).filter((e) => !e.data || e.data >= hojeISO()).slice(0, 12);
  if (ev.length) linhas.push('Próximos eventos: ' + ev.map((e) => `${e.titulo} — ${dataBR(e.data)} ${horaTxt(e.hora)} ${e.local || ''}${e.valor > 0 ? ' — ' + brl(e.valor) : ''}${e.inscricoes_abertas ? ' (inscrições abertas no site)' : ''}`).join('; '));
  linhas.push('Pastorais e grupos: ' + (D.pa || []).map((p) => `${p.nome}${p.dia_horario ? ' — ' + p.dia_horario : ''}${p.local ? ' — ' + p.local : ''}`).join('; '));
  if ((D.fe || []).length) linhas.push('Festa da Padroeira (15/11): ' + D.fe.map((x) => `${x.dia} ${x.titulo} ${x.horario || ''}`).join('; '));
  if ((D.av || []).length) linhas.push('Avisos recentes: ' + D.av.slice(0, 5).map((a) => a.titulo).join('; '));
  if (D.cf?.instagram) linhas.push('Instagram: @' + D.cf.instagram);
  if (D.cf?.pix_chave) linhas.push('PIX do dízimo: ' + D.cf.pix_chave);
  linhas.push('Site: ' + location.host);
  return { hoje: new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), dados: linhas.join('\n') };
}
async function pedirIA(texto) {
  texto = String(texto || '').trim();
  if (!texto) return;
  const b = $('#b-chat'); if (b) { b.disabled = true; b.textContent = 'Criando…'; }
  HIST_IA.push({ role: 'user', content: texto });
  rArtes();
  $('#b-chat').disabled = true; $('#b-chat').textContent = 'Criando…';
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch('/api/arte-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session?.access_token || '') },
      body: JSON.stringify({ pedido: texto, historico: HIST_IA.slice(0, -1).map((m) => ({ role: m.role, content: m.content })), contexto: contextoIA() }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error(j.erro || 'Entre no painel para usar o chat.');
    const a = r.ok && j.arte ? j.arte : interpretarLocal(texto);
    if (!r.ok) j.bruto = JSON.stringify(a);
    if (a.modelo && MODELOS_ARTE[a.modelo]) novaArte(a.modelo);
    Object.assign(ARTE, {
      tema: TEMAS_ARTE[a.tema] ? a.tema : ARTE.tema, formato: FORMATOS_ARTE[a.formato] ? a.formato : ARTE.formato,
      etiqueta: a.etiqueta ?? ARTE.etiqueta, titulo: a.titulo ?? ARTE.titulo, sub: a.sub ?? '', linhas: a.linhas ?? '', legenda: a.legenda || '',
    });
    HIST_IA.push({ role: 'assistant', content: j.bruto || JSON.stringify(a), mostrar: (a.resposta || 'Pronto! Veja a arte abaixo.') + (/foto/i.test(texto) && !FOTO_ARTE ? ' 📷 Agora escolha a foto no campo "Foto de fundo".' : '') });
  } catch (e) {
    HIST_IA.push({ role: 'assistant', content: 'erro', mostrar: '⚠️ ' + e.message });
  }
  rArtes();
}
function promptChatGPT() {
  return `Sou da Pascom da Paróquia Nossa Senhora do Rocio (Ivatuba-PR). Estou criando uma arte para redes sociais.
Ocasião: ${MODELOS_ARTE[ARTE.modelo]?.nome || ARTE.modelo}
Título atual: ${ARTE.titulo}
Texto atual: ${ARTE.sub}
Informações: ${ARTE.linhas.replace(/\n/g, ' | ')}
Me sugira 3 opções de título curto, uma frase de apoio acolhedora e uma legenda para Instagram com hashtags, em linguagem católica.`;
}
function abrirChatGPT() {
  const p = promptChatGPT();
  navigator.clipboard?.writeText(p).catch(() => {});
  window.open('https://chatgpt.com/?q=' + encodeURIComponent(p), '_blank', 'noopener');
  toast('Abrimos o ChatGPT com o pedido pronto (também copiado).');
}
async function abrirCanva() {
  await baixarArte();
  const destino = ARTE.formato === 'story' ? 'https://www.canva.com/create/instagram-stories/' : 'https://www.canva.com/create/instagram-posts/';
  window.open(destino, '_blank', 'noopener');
  toast('A arte foi baixada. No Canva, toque em "Enviar uploads" e coloque a imagem para editar.');
}

// Modo simples (sem IA): entende ocasião, dia, horário, local e cores pelo texto.
function interpretarLocal(t) {
  const n = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tem = (re) => re.test(n);
  let modelo = 'evento';
  [[/falec|luto|setimo dia|7o dia|exequias/, 'falecimento'], [/aniversar/, 'aniversario'], [/batismo|batizado/, 'batismo'], [/novena/, 'novena'],
   [/padroeira|festa do rocio|15 de novembro/, 'padroeira'], [/escala/, 'escala'], [/dizimo/, 'dizimo'], [/versiculo|palavra de deus/, 'versiculo'],
   [/liturgia|evangelho do dia/, 'liturgia'], [/santo do dia|sao |santa /, 'santo'], [/agradec|obrigad/, 'agradecimento'], [/horarios/, 'horarios'],
   [/convite|convida/, 'convite'], [/aviso|comunicado|atencao/, 'aviso'], [/missa/, 'missa'], [/terco|reuniao|encontro|grupo|pastoral/, 'pastoral']]
    .some(([re, m]) => re.test(n) && (modelo = m));
  let tema = MODELOS_ARTE[modelo]?.tema || 'azul';
  if (tem(/nossa senhora|mariano|maria|terco|rocio/)) tema = 'mariano';
  if (tem(/advento|quaresma|roxo|penitencia/)) tema = 'roxo';
  if (tem(/natal|natalin/)) tema = 'natal';
  if (tem(/pentecostes|espirito santo|vermelh/)) tema = 'vermelho';
  if (tem(/falec|luto/)) tema = 'luto';
  if (tem(/festa|dourad|celebra/) && tema === 'azul') tema = 'dourado';
  const formato = tem(/status|story|stories/) ? 'story' : tem(/retrato|vertical/) ? 'retrato' : 'feed';
  const hm = n.match(/(?:as\s*)?(\d{1,2})\s*(?:h|:)\s*(\d{2})?/);
  const horaT = hm ? `${hm[1]}h${hm[2] || ''}` : '';
  const dm = n.match(/\b(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/) || n.match(/\b(hoje|amanha|(?:nest[ae]\s+|neste\s+|proxim[oa]\s+)?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?)\b/);
  const diaT = dm ? dm[1].replace(/\b\w/g, (c) => c.toUpperCase()).replace('Terca', 'Terça').replace('Sabado', 'Sábado').replace('Amanha', 'Amanhã') : '';
  const lm = t.match(/\b(n[ao]s?\s+(?:matriz|igreja|capela|salao|salão|comunidade|centro|pra[çc]a|casa)[^,.;]*)/i);
  const localT = lm ? lm[1].replace(/^n[ao]s?\s+/i, '').replace(/\s+(com|para|pro|pra)\s.*$/i, '').trim() : '';
  let tit = (t.match(/arte\s+(?:d[aoe]s?|para|pro|pra)\s+(.+)/i) || [, t])[1];
  tit = tit.split(/\s+(?:nest[ae]|neste|hoje|amanh[ãa]|[àa]s?\s*\d|\d{1,2}\s*h|\d{1,2}\/|n[ao]s?\s+(?:matriz|igreja|capela|sal[ãa]o|comunidade)|com\s|para\s|pra\s|pro\s|,|\.)/i)[0].trim();
  if (/^(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)/i.test(tit) || tit.length < 3) tit = MODELOS_ARTE[modelo]?.nome || 'Paróquia Nossa Senhora do Rocio';
  tit = tit.charAt(0).toUpperCase() + tit.slice(1);
  const linhas = [diaT && '📅 ' + diaT, horaT && '🕒 ' + horaT, '📍 ' + (localT ? localT.charAt(0).toUpperCase() + localT.slice(1) : 'Igreja Matriz')].filter(Boolean).join('\n');
  const base = MODELOS_ARTE[modelo]; const tmp = Object.assign({}, ARTE); novaArte(modelo); const pad = Object.assign({}, ARTE); Object.assign(ARTE, tmp);
  return { modelo, tema, formato, etiqueta: pad.etiqueta || (base?.etiqueta || 'PARÓQUIA'), titulo: tit, sub: pad.sub || 'Participe! Sua presença é muito importante para a nossa comunidade.', linhas,
    legenda: `${tit}${diaT ? ' — ' + diaT : ''}${horaT ? ', às ' + horaT : ''}${localT ? ', ' + localT : ''}. Participe e convide sua família! 🙏\n\n#ParoquiaNossaSenhoraDoRocio #Ivatuba #Pascom #FéCatólica`,
    resposta: 'Montei a arte com o que entendi do seu pedido (modo simples). Confira e ajuste os campos se precisar.' };
}

// ============================================================
// Artes automáticas: Santo do dia, Liturgia do dia (CNBB) e Calendário do mês
// ============================================================
const MESES_ARTE = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TEMA_DA_COR = { branco: 'branco', verde: 'verde', roxo: 'roxo', vermelho: 'vermelho', rosa: 'roxo', preto: 'luto', dourado: 'dourado' };
function diaExtenso(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); }
async function preencherDoDia(redesenhar) {
  const modelo = ARTE.modelo, iso = ARTE.dia || hojeISO();
  if (typeof buscarLiturgia !== 'function') return;
  try {
    const l = await buscarLiturgia(iso);
    if (ARTE.modelo !== modelo || ARTE.dia !== iso) return;
    const cel = (l.celebracao || '').split(',').map((x) => x.trim()).filter((x) => x && !/^ano [abc]$/i.test(x));
    const grau = cel.length > 1 && /solenidade|festa|mem[óo]ria/i.test(cel[cel.length - 1]) ? cel.pop() : '';
    const nome = cel[0] || '', titulo = cel.slice(1).join(', ');
    const tema = TEMA_DA_COR[l.cor] || ARTE.tema;
    if (modelo === 'santo') {
      Object.assign(ARTE, nome && !/^tempo/i.test(nome)
        ? { tema, etiqueta: grau ? 'SANTO DO DIA · ' + grau.toUpperCase() : 'SANTO DO DIA', titulo: nome, sub: (titulo ? titulo.charAt(0).toUpperCase() + titulo.slice(1) + '. ' : '') + 'Rogai por nós!', linhas: `📅 ${diaExtenso(iso)}\n${l.semana || l.tempo}` }
        : { tema, etiqueta: 'SANTO DO DIA', titulo: 'Santos e santas de Deus', sub: 'Rogai por nós!', linhas: `📅 ${diaExtenso(iso)}\n${l.semana || l.tempo}` });
      ARTE.legenda = `${ARTE.titulo}${grau ? ' — ' + grau : ''}\n${diaExtenso(iso)} · ${l.semana || l.tempo}\n\n${titulo ? titulo.charAt(0).toUpperCase() + titulo.slice(1) + ', rogai' : 'Rogai'} por nós! 🙏\n\n📖 Liturgia do dia: ${location.host}/liturgia\n\n#SantoDoDia #ParoquiaNossaSenhoraDoRocio #Ivatuba #IgrejaCatolica`;
    } else {
      const nomes = ['1ª Leitura', 'Salmo', '2ª Leitura', 'Evangelho'];
      const refs = l.refs.length === 3 ? [l.refs[0], l.refs[1], null, l.refs[2]] : l.refs;
      Object.assign(ARTE, { tema, etiqueta: 'LITURGIA DO DIA', titulo: nome && !/^tempo/i.test(nome) ? nome : (l.semana || l.tempo),
        sub: diaExtenso(iso).replace(/^./, (c) => c.toUpperCase()) + (nome && !/^tempo/i.test(nome) ? ' · ' + (l.semana || l.tempo) : ''),
        linhas: refs.map((r, i) => r && `📖 ${nomes[i] || 'Leitura'}: ${r}`).filter(Boolean).join('\n') });
      ARTE.legenda = `Liturgia de ${diaExtenso(iso)}\n${ARTE.titulo}\n\n${ARTE.linhas.replace(/📖 /g, '')}\n\nLeia as leituras completas no nosso site: ${location.host}/liturgia\n\n#LiturgiaDiaria #PalavraDeDeus #ParoquiaNossaSenhoraDoRocio #Ivatuba`;
    }
    if ($('#cv-arte')) rArtes();
  } catch (e) { if (redesenhar) toast('Não consegui buscar a liturgia desse dia.', true); }
}
function celebracoesDoMes() {
  const [a, m] = ARTE.mes.split('-').map(Number);
  return typeof celebracoesDoAno === 'function' ? celebracoesDoAno(a).filter((c) => c[0] === m) : [];
}
function preencherCalendario() {
  const [a, m] = ARTE.mes.split('-').map(Number);
  ARTE.titulo = `${MESES_ARTE[m - 1]} ${a}`;
  ARTE.sub = ''; ARTE.linhas = '';
  const cel = celebracoesDoMes();
  ARTE.legenda = `📆 Calendário litúrgico de ${MESES_ARTE[m - 1]} de ${a}\n\n${cel.map(([, d, n, t]) => `${String(d).padStart(2, '0')} — ${n}${t === 'S' ? ' (Solenidade)' : t === 'F' ? ' (Festa)' : ''}`).join('\n')}\n\nCalendário completo: ${location.host}/calendario-liturgico\n\n#CalendarioLiturgico #ParoquiaNossaSenhoraDoRocio #Ivatuba #IgrejaCatolica`;
}
function desenharCalendario(ctx, W, H, M, tamLogo, T, corTxt, corDest) {
  const [a, m] = ARTE.mes.split('-').map(Number);
  const cel = celebracoesDoMes(), porDia = {};
  for (const c of cel) (porDia[c[1]] ||= []).push(c);
  const CORT = { S: '#3b82f6', F: '#22c55e', M: '#f59e0b' };
  const larg = W - M * 2;
  let y = M + tamLogo + 40;
  // etiqueta
  ctx.font = '800 30px Inter, Arial, sans-serif';
  const et = (ARTE.etiqueta || 'CALENDÁRIO LITÚRGICO').toUpperCase();
  const tw = ctx.measureText(et).width + 50;
  ctx.fillStyle = corDest; rRect(ctx, M, y, tw, 56, 28); ctx.fill();
  ctx.fillStyle = ARTE.tema === 'branco' && !FOTO_ARTE ? '#ffffff' : T.fundo[2]; ctx.textBaseline = 'middle'; ctx.fillText(et, M + 25, y + 29); ctx.textBaseline = 'alphabetic';
  y += 56 + 90;
  ctx.fillStyle = corTxt; ctx.font = '800 84px Inter, Arial, sans-serif'; ctx.fillText(ARTE.titulo, M, y);
  y += 40;
  // grade do mês
  const cw = larg / 7, compacto = ARTE.formato === 'feed', ch = compacto ? 66 : 92;
  ctx.font = '700 26px Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.globalAlpha = 0.75;
  ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach((d, i) => ctx.fillText(d, M + cw * i + cw / 2, y + 30));
  ctx.globalAlpha = 1; y += 48;
  const ini = new Date(a, m - 1, 1).getDay(), total = new Date(a, m, 0).getDate();
  for (let d = 1; d <= total; d++) {
    const pos = ini + d - 1, col = pos % 7, lin = Math.floor(pos / 7);
    const x = M + col * cw + 5, yy = y + lin * ch + 5, c = porDia[d]?.[0];
    ctx.fillStyle = c ? CORT[c[3]] : (FOTO_ARTE || ARTE.tema !== 'branco' ? '#ffffff1a' : '#0f172a0d');
    rRect(ctx, x, yy, cw - 10, ch - 10, 16); ctx.fill();
    ctx.fillStyle = c ? '#ffffff' : corTxt; ctx.font = `${c ? 800 : 600} ${compacto ? 30 : 36}px Inter, Arial, sans-serif`; ctx.textBaseline = 'middle';
    ctx.fillText(String(d), x + (cw - 10) / 2, yy + (ch - 10) / 2 + 2); ctx.textBaseline = 'alphabetic';
  }
  ctx.textAlign = 'left';
  y += Math.ceil((ini + total) / 7) * ch + 24;
  // legenda das cores
  ctx.font = '600 26px Inter, Arial, sans-serif'; let lx = M;
  for (const [k, n] of [['S', 'Solenidade'], ['F', 'Festa'], ['M', 'Memória']]) { ctx.fillStyle = CORT[k]; ctx.beginPath(); ctx.arc(lx + 12, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = corTxt; ctx.fillText(n, lx + 32, y + 9); lx += ctx.measureText(n).width + 80; }
  y += 40;
  // lista das celebrações
  const base = H - M - (ARTE.rodape ? 80 : 10);
  if (!compacto && cel.length) {
    let tam = 32, alt = 48;
    while (cel.length * alt > base - y - 10 && tam > 20) { tam -= 2; alt = Math.round(tam * 1.45); }
    let yy = y + 10;
    for (const [, d, n, t] of cel) {
      if (yy + alt > base) break;
      ctx.fillStyle = CORT[t]; rRect(ctx, M, yy + 4, 64, alt - 10, 10); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = `800 ${tam}px Inter, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(d).padStart(2, '0'), M + 32, yy + alt / 2); ctx.textAlign = 'left';
      ctx.fillStyle = corTxt; ctx.font = `${t === 'S' ? 700 : 500} ${tam}px Inter, Arial, sans-serif`;
      let txt = n; while (ctx.measureText(txt).width > larg - 90 && txt.length > 5) txt = txt.slice(0, -2);
      ctx.fillText(txt === n ? n : txt.trim() + '…', M + 84, yy + alt / 2); ctx.textBaseline = 'alphabetic';
      yy += alt;
    }
  } else if (compacto) {
    ctx.globalAlpha = 0.85; ctx.fillStyle = corTxt; ctx.font = '500 28px Inter, Arial, sans-serif';
    ctx.fillText('Veja todas as celebrações na legenda e no site.', M, y + 10); ctx.globalAlpha = 1;
  }
  rodapeArte(ctx, H, M, corTxt);
}
// Abrir a Central de Artes já num modelo (ex.: /admin?arte=santo&dia=2026-12-08#artes)
(function () {
  const q = new URLSearchParams(location.search), mod = q.get('arte');
  if (!mod || !MODELOS_ARTE[mod]) return;
  ARTE = { formato: 'feed', dia: /^\d{4}-\d{2}-\d{2}$/.test(q.get('dia') || '') ? q.get('dia') : hojeISO(), mes: /^\d{4}-\d{2}$/.test(q.get('mes') || '') ? q.get('mes') : hojeISO().slice(0, 7) };
  const go = () => { novaArte(mod); if (location.hash !== '#artes') location.hash = '#artes'; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
