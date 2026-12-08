/* Plataforma da Paróquia Nossa Senhora do Rocio — funções comuns a todas as páginas */
'use strict';
const SUPABASE_URL = 'https://fclpcdtnmlpjfgovubra.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZjbHBjZHRubWxwamZnb3Z1YnJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODM3NDUsImV4cCI6MjEwMDg1OTc0NX0.SYo7qhk2Dg33AQO1Rcpm8H6RbJ5ieZGLQR1hcUU16-A';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'rocio-auth' } });

const ABAS = [
  ['/', 'Início'], ['/paroquia', 'A Paróquia'], ['/missas', 'Missas'], ['/eventos', 'Eventos'], ['/noticias', 'Notícias'],
  ['/pastorais', 'Pastorais'], ['/sacramentos', 'Sacramentos'], ['/agendamentos', 'Agendamentos'], ['/oracoes', 'Orações'], ['/escalas', 'Escalas'],
  ['/liturgia', 'Liturgia'], ['/biblia', 'Bíblia'], ['/catequese-missa', 'Catequese'], ['/padroeira', 'Padroeira'],
  ['/quaresma-sao-miguel', 'Quaresma'], ['/novenas', 'Novenas'], ['/santo-do-dia', 'Santo do Dia'], ['/calendario-liturgico', 'Calendário'],
  ['/dizimo', 'Dízimo'], ['/galeria', 'Galeria'], ['/contato', 'Contato'],
];
const LOGO = `<svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Paróquia Nossa Senhora do Rocio"><circle cx="100" cy="100" r="98" fill="#3a6f7f" stroke="white" stroke-width="2"/><g stroke="white" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M52 148 L62 153 L138 153 L148 148"/><line x1="52" y1="148" x2="52" y2="118"/><line x1="148" y1="148" x2="148" y2="118"/><line x1="62" y1="153" x2="62" y2="113"/><line x1="138" y1="153" x2="138" y2="113"/><line x1="42" y1="118" x2="100" y2="62"/><line x1="158" y1="118" x2="100" y2="62"/><line x1="52" y1="115" x2="100" y2="68"/><line x1="148" y1="115" x2="100" y2="68"/><line x1="72" y1="153" x2="72" y2="108"/><line x1="128" y1="153" x2="128" y2="108"/><line x1="72" y1="108" x2="100" y2="80"/><line x1="128" y1="108" x2="100" y2="80"/><line x1="100" y1="84" x2="100" y2="103"/><line x1="93" y1="91" x2="107" y2="91"/></g><defs><path id="topArc" d="M 25,110 A 82,82 0 0,1 175,110"/><path id="bottomArc" d="M 30,125 A 78,78 0 0,0 170,125"/></defs><text fill="white" font-size="12.5" font-family="Georgia, 'Times New Roman', serif" letter-spacing="2.5"><textPath href="#topArc" startOffset="50%" text-anchor="middle">PAROQUIA NOSSA SENHORA DO ROCIO</textPath></text><text fill="white" font-size="12.5" font-family="Georgia, 'Times New Roman', serif" letter-spacing="3.5"><textPath href="#bottomArc" startOffset="50%" text-anchor="middle">IVATUBA – PR</textPath></text><circle cx="28" cy="132" r="3.5" fill="white"/><circle cx="172" cy="132" r="3.5" fill="white"/></svg>`;
const ICONE_WA = '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.3Z"/></svg>';
/** Faixa azul do topo das páginas internas */
function capaPagina(titulo, sub) {
  return `<section class="capa pagina"><div class="capa-in"><div><h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div></div></section>`;
}
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TIPOS_EVENTO = { evento: 'Evento', festa: 'Festa', retiro: 'Retiro', celebracao: 'Celebração' };
const TIPOS_AGEND = { confissao: ['🙏', 'Confissão'], batismo: ['💧', 'Batismo'], catequese: ['📖', 'Catequese'], casamento: ['💍', 'Casamento'], visita: ['🏠', 'Visita / bênção'], outro: ['✉️', 'Outro assunto'] };

const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const hora = (h) => (h ? String(h).slice(0, 5).replace(':', 'h').replace('h00', 'h') : '');
const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const soDigitos = (s) => String(s || '').replace(/\D/g, '');
const telBR = (t) => { let n = soDigitos(t); if (n.length > 11 && n.startsWith('55')) n = n.slice(2); return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : t; };
const linkWa = (tel, msg) => { let n = soDigitos(tel); if (n.length <= 11) n = '55' + n; return `https://wa.me/${n}${msg ? '?text=' + encodeURIComponent(msg) : ''}`; };
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataLonga = (d) => { if (!d) return ''; const [y, m, dia] = String(d).slice(0, 10).split('-'); return `${Number(dia)} de ${MESES_LONGOS[Number(m) - 1]} de ${y}`; };
function dataBox(d) {
  if (!d) return '<div class="data-box"><b>—</b><small>sem data</small></div>';
  const [y, m, dia] = d.split('-').map(Number);
  const sem = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][new Date(y, m - 1, dia).getDay()];
  return `<div class="data-box"><small>${sem}</small><b>${dia}</b><small>${MESES[m - 1]}</small></div>`;
}
function toast(msg, erro) {
  const t = document.createElement('div');
  t.className = 'toast' + (erro ? ' erro' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
}
function msgErro(e) {
  const m = e?.message || String(e);
  if (/Failed to fetch/i.test(m)) return 'Sem conexão. Verifique a internet e tente de novo.';
  if (/row-level security|permission denied/i.test(m)) return 'Sem permissão para esta ação.';
  if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/does not exist|schema cache/i.test(m)) return 'A plataforma ainda está sendo instalada. Tente mais tarde.';
  return m;
}

let CONFIG = {};
async function carregarConfig() {
  const { data } = await sb.from('rocio_config').select('*');
  CONFIG = Object.fromEntries((data || []).map((c) => [c.chave, c.valor || '']));
  return CONFIG;
}

const GRUPOS_MENU = [
  ['A Paróquia', [['/', '🏠', 'Início'], ['/paroquia', '⛪', 'A Paróquia'], ['/noticias', '📰', 'Notícias'], ['/eventos', '🎉', 'Eventos'], ['/galeria', '📷', 'Galeria'], ['/contato', '📍', 'Contato']]],
  ['Celebrações', [['/missas', '✚', 'Missas'], ['/liturgia', '📖', 'Liturgia'], ['/calendario-liturgico', '📆', 'Calendário'], ['/santo-do-dia', '😇', 'Santo do Dia'], ['/escalas', '🗓️', 'Escalas']]],
  ['Fé e oração', [['/oracoes', '🙏', 'Orações'], ['/biblia', '✝️', 'Bíblia'], ['/catequese-missa', '📚', 'Catequese'], ['/padroeira', '👑', 'Padroeira'], ['/novenas', '🕯️', 'Novenas'], ['/quaresma-sao-miguel', '⚔️', 'Quaresma']]],
  ['Serviços', [['/sacramentos', '💧', 'Sacramentos'], ['/agendamentos', '📅', 'Agendamentos'], ['/pastorais', '👥', 'Pastorais'], ['/dizimo', '💙', 'Dízimo']]],
];
function montarTopo(ativo) {
  const marca = `<a class="marca" href="/">${LOGO}<span><b>Paróquia Nossa Senhora do Rocio</b><small>Ivatuba – PR</small></span></a>`;
  const instalar = JA_INSTALADO() ? '' : '<button class="btn ouro so-instalar btn-lateral-app" onclick="instalarApp()">📲 Instalar app</button>';
  if (ativo === '/admin') {
    // o painel tem o próprio menu lateral: aqui só uma barra simples
    const h = document.createElement('header');
    h.className = 'topo';
    h.innerHTML = `<div class="topo-in">${marca}<a class="btn peq" href="/" style="margin-left:auto">← Ver o site</a></div>`;
    document.body.prepend(h);
    return;
  }
  document.body.classList.add('com-menu');
  const barra = document.createElement('header');
  barra.className = 'topo topo-celular';
  barra.innerHTML = `<div class="topo-in"><button class="btn-menu" aria-label="Abrir menu" onclick="document.body.classList.add('menu-aberto')">☰</button>${marca}</div>`;
  const lat = document.createElement('aside');
  lat.className = 'menu-lateral';
  lat.innerHTML = `<div class="menu-topo">${marca}<button class="fechar-menu" aria-label="Fechar menu" onclick="document.body.classList.remove('menu-aberto')">×</button></div>
    <nav>${GRUPOS_MENU.map(([g, itens]) => `<h6>${g}</h6>${itens.map(([u, i, n]) => `<a href="${u}"${u === ativo ? ' class="ativo"' : ''}><span class="i">${i}</span>${n}</a>`).join('')}`).join('')}</nav>
    <div class="menu-rodape">${instalar}<a class="link-coord" href="/admin">🔐 Área dos coordenadores</a></div>`;
  const veu = document.createElement('div');
  veu.className = 'menu-veu';
  veu.onclick = () => document.body.classList.remove('menu-aberto');
  document.body.prepend(veu);
  document.body.prepend(lat);
  document.body.prepend(barra);
}
function montarRodape() {
  const f = document.createElement('footer');
  const wa = CONFIG.whatsapp;
  f.innerHTML = `<div class="rodape-in">
      <div><b>Paróquia Nossa Senhora do Rocio</b>${esc(CONFIG.endereco || 'Praça XV de Novembro, Ivatuba – PR')}${CONFIG.paroco ? `<br>Pároco: ${esc(CONFIG.paroco)}` : ''}</div>
      <div><b>Secretaria</b><span style="white-space:pre-line">${esc(CONFIG.secretaria || 'Horários pelo WhatsApp')}</span>${wa ? `<br><a href="${linkWa(wa)}" target="_blank" rel="noopener">WhatsApp ${esc(telBR(wa))}</a>` : ''}</div>
      <div><b>Links rápidos</b><a href="/missas">Horários de missa</a> · <a href="/agendamentos">Agendamentos</a> · <a href="/dizimo">Dízimo</a><br>${CONFIG.instagram ? `<a href="https://instagram.com/${esc(CONFIG.instagram)}" target="_blank" rel="noopener">Instagram @${esc(CONFIG.instagram)}</a> · ` : ''}<a href="/admin">Área dos coordenadores</a></div>
    </div>
    <div class="creditos">© ${new Date().getFullYear()} Paróquia Nossa Senhora do Rocio · Ivatuba – PR · Pascom<br>Desenvolvedor: Gabriel Oliveira</div>`;
  document.body.appendChild(f);
  if (wa && !location.pathname.startsWith('/admin')) {
    const a = document.createElement('a');
    a.className = 'wa-flutua'; a.href = linkWa(wa, 'Olá! Vim pelo site da paróquia.'); a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Falar com a paróquia no WhatsApp'; a.innerHTML = ICONE_WA;
    document.body.appendChild(a);
  }
}
async function iniciarPagina(ativo) {
  montarTopo(ativo);
  try { await carregarConfig(); } catch (e) { /* segue sem config */ }
  montarRodape();
}

// ============================================================
// Instalar como aplicativo (igual ao Conecta Comércio)
// ============================================================
let PROMPT_INSTALAR = null;
const EH_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const EH_WEBVIEW = /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(navigator.userAgent);
const JA_INSTALADO = () => ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some((m) => window.matchMedia?.(`(display-mode: ${m})`).matches) || navigator.standalone === true || /[?&]app=1/.test(location.search) || (() => { try { return sessionStorage.getItem('rocio-app') === '1'; } catch (e) { return false; } })();
try { if (JA_INSTALADO()) sessionStorage.setItem('rocio-app', '1'); } catch (e) {}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); PROMPT_INSTALAR = e; });
window.addEventListener('appinstalled', () => { PROMPT_INSTALAR = null; document.querySelectorAll('.so-instalar').forEach((x) => x.remove()); toast('Aplicativo instalado! 🙏'); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
async function instalarApp() {
  if (PROMPT_INSTALAR) { PROMPT_INSTALAR.prompt(); await PROMPT_INSTALAR.userChoice; PROMPT_INSTALAR = null; return; }
  const f = document.createElement('div');
  f.className = 'modal-fundo';
  const passos = EH_WEBVIEW
    ? `<div class="aviso erro" style="margin:8px 0 12px">Você abriu esse link direto pelo WhatsApp/Instagram — esses aplicativos não deixam instalar. Abra no navegador de verdade primeiro.</div>
       <ol><li>Toque nos <b>três pontinhos</b> (⋮) no canto superior da tela.</li><li>Escolha <b>"Abrir no navegador"</b> ou <b>"Abrir no Chrome"</b>.</li><li>Lá, toque em "Instalar aplicativo" de novo.</li></ol>`
    : EH_IOS
      ? `<ol><li>Toque no ícone de <b>compartilhar</b> (quadrado com seta) na barra do Safari.</li><li>Role e toque em <b>"Adicionar à Tela de Início"</b>.</li><li>Toque em <b>"Adicionar"</b> no canto superior direito.</li></ol>`
      : `<ol><li>Abra o menu do seu navegador (geralmente os três pontinhos, no canto superior).</li><li>Procure a opção <b>"Instalar aplicativo"</b> ou <b>"Adicionar à tela inicial"</b>.</li><li>Confirme — o ícone aparece na sua tela como um app normal.</li></ol>
         <p class="meta">Não achou essa opção? Alguns celulares (ex.: Xiaomi) bloqueiam isso no navegador de fábrica — abra o link no <b>Google Chrome</b> e tente de novo.</p>`;
  f.innerHTML = `<div class="modal" style="width:min(420px,100%)"><div class="modal-topo"><h2>Como instalar no seu celular</h2><button aria-label="Fechar">×</button></div><div style="color:var(--txt2);line-height:1.7">${passos}</div><div class="acoes"><button class="btn ouro" style="width:100%">Entendi</button></div></div>`;
  document.body.appendChild(f);
  f.querySelectorAll('button').forEach((b) => (b.onclick = () => f.remove()));
  f.addEventListener('mousedown', (e) => { if (e.target === f) f.remove(); });
}
window.instalarApp = instalarApp;
function faixaInstalar() {
  if (JA_INSTALADO()) return '';
  return `<section class="secao so-instalar"><div class="faixa-app">
    <div><span class="eyebrow">📱 Leve a paróquia no bolso</span><h2>Instale o app da Paróquia no seu celular</h2>
    <p>Horários de missa, eventos, orações e avisos sempre à mão — funciona até sem internet, como um app de verdade.</p></div>
    <button class="btn btn-instalar" onclick="instalarApp()">Instalar aplicativo</button></div></section>`;
}
