// Liturgia Diária carregada ao vivo das Edições CNBB e mostrada no estilo da plataforma.
// Os textos são da CNBB: nada é copiado para o nosso banco; sempre com crédito e link para a fonte.
const API_LIT = 'https://api-liturgia.edicoescnbb.com.br/contents/in/date/';
const CORES_CNBB = { branco: ['#f8fafc', '#334155', '⚪'], verde: ['#dcfce7', '#166534', '🟢'], roxo: ['#ede9fe', '#5b21b6', '🟣'], vermelho: ['#fee2e2', '#991b1b', '🔴'], rosa: ['#fce7f3', '#9d174d', '🌸'], preto: ['#e5e7eb', '#111827', '⚫'], dourado: ['#fef3c7', '#92400e', '🟡'] };
const CACHE_LIT = {};

async function buscarLiturgia(iso) {
  if (CACHE_LIT[iso]) return CACHE_LIT[iso];
  const r = await fetch(API_LIT + iso);
  if (!r.ok) throw new Error('Liturgia indisponível para esta data.');
  const c = (await r.json()).content;
  if (!c) throw new Error('Liturgia indisponível para esta data.');
  const txt = (h) => { const d = new DOMParser().parseFromString(h || '', 'text/html'); return [...d.body.querySelectorAll('div')].filter((x) => !x.querySelector('div')).map((x) => x.textContent.trim()).filter(Boolean); };
  const det = txt(c.details);
  const refs = txt(c.leituras).filter((l) => !/^leituras:?$/i.test(l));
  const lit = { iso, tempo: c.title || '', cor: (c.color || '').toLowerCase(), linhas: det, refs, html: limparLit(c.body) };
  // Linha da celebração (ex.: "São Francisco Xavier, presbítero, Memória"): a que não é a data nem a semana.
  lit.celebracao = det.find((l) => !/^\w+-feira|^s[áa]bado|^domingo|\d{4}$/i.test(l) && !/semana|tempo comum|^ano [abc]$/i.test(l)) || '';
  lit.semana = det.find((l) => /semana/i.test(l)) || '';
  return (CACHE_LIT[iso] = lit);
}

function limparLit(html) {
  const d = new DOMParser().parseFromString(html || '', 'text/html');
  d.querySelectorAll('meta,script,style,img,iframe,link').forEach((e) => e.remove());
  d.querySelectorAll('center').forEach((c) => { const h = d.createElement('h3'); h.className = 'lit-sec'; h.textContent = c.textContent.trim(); (c.closest('font') || c).replaceWith(h); });
  d.querySelectorAll('div').forEach((div) => {
    const st = (div.getAttribute('style') || '').replace(/\s/g, '');
    if (!st.includes('flex-direction:row')) return;
    const [num, ...resto] = div.children;
    const p = d.createElement('div'); p.className = 'lit-v';
    if (num && /^\s*\d+[a-z]?\s*$/i.test(num.textContent)) { const s = d.createElement('sup'); s.textContent = num.textContent.trim(); p.append(s, ' '); } else if (num) resto.unshift(num);
    resto.forEach((x) => p.append(...x.childNodes));
    div.replaceWith(p);
  });
  d.querySelectorAll('p[align="right"]').forEach((p) => p.classList.add('lit-tema'));
  d.querySelectorAll('font').forEach((f) => { const s = d.createElement('span'); s.className = 'lit-ref'; s.innerHTML = f.innerHTML; f.replaceWith(s); });
  const ok = new Set(['P', 'I', 'B', 'BR', 'SPAN', 'DIV', 'SUP', 'H3', 'EM', 'STRONG']);
  d.body.querySelectorAll('*').forEach((e) => {
    if (!ok.has(e.tagName)) { e.replaceWith(...e.childNodes); return; }
    [...e.attributes].forEach((a) => { if (a.name !== 'class') e.removeAttribute(a.name); });
  });
  return d.body.innerHTML.replace(/(<br>\s*){3,}/g, '<br><br>');
}

function corLit(cor) {
  const [bg, fg, ic] = CORES_CNBB[cor] || ['#dbeafe', '#1d4ed8', '🔵'];
  return `<span class="badge" style="background:${bg};color:${fg};border-color:${fg}33">${ic} Cor litúrgica: ${esc(cor || '—')}</span>`;
}
const CREDITO_LIT = `<p class="meta lit-cred">Textos: <a href="https://www.cnbb.org.br/liturgia-diaria/" target="_blank" rel="noopener">Liturgia Diária — Edições CNBB</a>. Conteúdo carregado diretamente da CNBB.</p>`;
