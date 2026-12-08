/* Plataforma da Paróquia Nossa Senhora do Rocio — funções comuns a todas as páginas */
'use strict';
const SUPABASE_URL = 'https://fclpcdtnmlpjfgovubra.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZjbHBjZHRubWxwamZnb3Z1YnJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODM3NDUsImV4cCI6MjEwMDg1OTc0NX0.SYo7qhk2Dg33AQO1Rcpm8H6RbJ5ieZGLQR1hcUU16-A';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'rocio-auth' } });

const ABAS = [
  ['/', 'Início'], ['/missas', 'Missas'], ['/eventos', 'Eventos e festas'], ['/pastorais', 'Pastorais'],
  ['/agendamentos', 'Agendamentos'], ['/dizimo', 'Dízimo'], ['/avisos', 'Avisos'], ['/contato', 'Contato'],
];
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
const linkWa = (tel, msg) => { let n = soDigitos(tel); if (n.length <= 11) n = '55' + n; return `https://wa.me/${n}${msg ? '?text=' + encodeURIComponent(msg) : ''}`; };
function dataBox(d) {
  if (!d) return '<div class="data-box"><b>—</b><small>sem data</small></div>';
  const [, m, dia] = d.split('-');
  return `<div class="data-box"><b>${Number(dia)}</b><small>${MESES[Number(m) - 1]}</small></div>`;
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

function montarTopo(ativo, extra = '') {
  const h = document.createElement('header');
  h.className = 'topo';
  h.innerHTML = `<div class="topo-in">
    <a class="marca" href="/"><span class="selo">✦</span><span><b>Paróquia Nossa Senhora do Rocio</b><small>Ivatuba · Paraná</small></span></a>
    <nav class="abas">${ABAS.map(([u, n]) => `<a href="${u}"${u === ativo ? ' class="ativo"' : ''}>${n}</a>`).join('')}${extra}</nav>
  </div>`;
  document.body.prepend(h);
}
function montarRodape() {
  const f = document.createElement('footer');
  const wa = CONFIG.whatsapp;
  f.innerHTML = `<div class="rodape-in">
      <div><b>Paróquia Nossa Senhora do Rocio</b><br>${esc(CONFIG.endereco || 'Ivatuba – PR')}${CONFIG.paroco ? `<br>Pároco: ${esc(CONFIG.paroco)}` : ''}</div>
      <div><b>Secretaria</b><br>${esc(CONFIG.secretaria || 'Horários pelo WhatsApp')}${wa ? `<br><a href="${linkWa(wa)}" target="_blank" rel="noopener">WhatsApp da paróquia</a>` : ''}</div>
      <div><b>Siga a comunidade</b><br>${CONFIG.instagram ? `<a href="https://instagram.com/${esc(CONFIG.instagram)}" target="_blank" rel="noopener">@${esc(CONFIG.instagram)}</a><br>` : ''}<a href="/admin">Área dos coordenadores</a></div>
    </div>
    <div class="creditos">© ${new Date().getFullYear()} Paróquia Nossa Senhora do Rocio · Pascom — Pastoral da Comunicação<br>Desenvolvedor: Gabriel Oliveira</div>`;
  document.body.appendChild(f);
  if (wa && !location.pathname.startsWith('/admin')) {
    const a = document.createElement('a');
    a.className = 'wa-flutua'; a.href = linkWa(wa, 'Olá! Vim pelo site da paróquia.'); a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Falar com a paróquia no WhatsApp'; a.textContent = '💬';
    document.body.appendChild(a);
  }
}
async function iniciarPagina(ativo) {
  montarTopo(ativo);
  try { await carregarConfig(); } catch (e) { /* segue sem config */ }
  montarRodape();
}
