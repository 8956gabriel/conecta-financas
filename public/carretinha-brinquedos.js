/* ============================================================
   CARRETINHA DE NATAL — 🧸 Orçamento de Brinquedos
   Cotação dos brinquedos (menino, menina e unissex), quantidades,
   divisão automática do orçamento e lista de compras por loja.
   Carregado depois de carretinha-natal.js, -extra.js e -mais.js.
   Banco: supabase/011_carretinha_orcamento_brinquedos.sql
   ============================================================ */
'use strict';

const CAT_BRINQ = { menino: { l: 'Menino', ic: '👦', cor: 'b-azul' }, menina: { l: 'Menina', ic: '👧', cor: 'b-roxo' }, unissex: { l: 'Unissex', ic: '🧒', cor: 'b-verde' } };
const SEM_011 = '<div class="erro-box">O Orçamento de Brinquedos ainda não foi instalado no banco. O administrador precisa rodar o arquivo <b>supabase/011_carretinha_orcamento_brinquedos.sql</b> no Supabase (SQL Editor) e depois clicar em ↻ Atualizar.</div>';
const tem011 = () => S.brinqOk === true;

// Cotação feita a partir das fotos de 08/12/2026 (Master Atacado e loja de etiqueta branca)
const BRINQ_COTACAO = [
  ['Kit Radical X-Trick (2 skates de dedo)', 'menino', 'Master Atacado', 3.90, null, 22],
  ['Boneco soldado W-Force', 'menino', 'Master Atacado', 3.70, null, 22, 'Conferir etiqueta (3,70 ou 3,50)'],
  ['Boneco paraquedas VB1488', 'menino', 'Loja etiqueta branca', 3.99, 3.79, 22],
  ['Duplo Car (2 carrinhos) BS Toys', 'menino', 'Master Atacado', 4.20, null, 22],
  ['Pick-up Collection (2 carrinhos) BS Toys', 'menino', 'Master Atacado', 5.75, null, 22],
  ['Moto Storm Sport Kendy', 'menino', 'Master Atacado', 6.50, null, 22],
  ['Ferramentas Toys-23943', 'menino', 'Loja etiqueta branca', 6.90, 6.56, 22],
  ['Skate de dedo Samba', 'menino', 'Master Atacado', 3.50, null, 0, 'Conferir etiqueta'],
  ['Mestre Construtor', 'menino', 'Loja etiqueta branca', 15.99, null, 0],
  ['Boneca Maria Júlia', 'menina', 'Master Atacado', 3.30, null, 22],
  ['Boneca Gatíssima', 'menina', 'Loja etiqueta branca', 3.99, 3.79, 22],
  ['Kit Hora de Brincar Sayuri', 'menina', 'Master Atacado', 4.70, null, 22, 'Conferir o que vem no kit'],
  ['Boneca Madi', 'menina', 'Loja etiqueta branca', 4.79, null, 22],
  ['Kit panelinhas', 'menina', 'Master Atacado', 4.90, null, 22],
  ['Boneca Helô Fashion Girl', 'menina', 'Master Atacado', 4.98, null, 22],
  ['Boneca Mary', 'menina', 'Loja etiqueta branca', 5.90, 5.61, 22],
  ['Boneca Happy', 'menina', 'Loja etiqueta branca', 2.49, 2.37, 0],
  ['Boneca da Moda', 'menina', 'Loja etiqueta branca', 4.99, 4.74, 0],
  ['Boneca Annie', 'menina', 'Loja etiqueta branca', 5.39, null, 0],
  ['Bola de vinil PD-001154', 'unissex', 'Loja etiqueta branca', 2.90, 2.76, 23],
  ['Bola de vinil arco-íris', 'unissex', 'Master Atacado', 2.98, null, 23],
  ['Ioiô', 'unissex', 'Master Atacado', 3.30, null, 23, 'Conferir etiqueta'],
  ['Sinuca pequena Toys-190744', 'unissex', 'Loja etiqueta branca', 3.59, 3.41, 23],
  ['Bola parque nº 14', 'unissex', 'Loja etiqueta branca', 4.19, null, 23],
  ['Viola plástica Dutati', 'unissex', 'Loja etiqueta branca', 4.89, 4.65, 23],
  ['Bola 80 g Hiperbool', 'unissex', 'Loja etiqueta branca', 3.99, 3.79, 0],
  ['Sinuca Billiard Futuro', 'unissex', 'Master Atacado', 4.30, null, 0],
  ['Bola parque nº 18', 'unissex', 'Loja etiqueta branca', 5.99, 5.69, 0],
  ['Sinuca GK2029', 'unissex', 'Loja etiqueta branca', 7.49, null, 0],
  ['Bola 180 g Hiperbool', 'unissex', 'Loja etiqueta branca', 8.29, 7.88, 0],
  ['Mini basquete 8 peças', 'unissex', 'Loja etiqueta branca', 8.99, 8.54, 0],
];

// ---------- Carregamento ----------
const _carregarExtrasBrinq0 = window.carregarExtras;
window.carregarExtras = async function () {
  if (_carregarExtrasBrinq0) await _carregarExtrasBrinq0();
  try {
    S.brinquedos = await todos('natal_brinquedos', 'nome');
    S.brinqOk = true;
  } catch (e) {
    S.brinquedos = []; S.brinqOk = false;
  }
};

// ---------- Menu ----------
(function () {
  const i = SECOES.findIndex((s) => s.id === 'divulgacao');
  SECOES.splice(i < 0 ? SECOES.length : i, 0,
    { id: 'brinquedos', n: '🧸', l: 'Orçamento de Brinquedos', visivel: () => true, render: rBrinquedos });
})();

// ---------- Cálculos ----------
const brinqOrc = () => Number(S.grupo?.brinq_orcamento ?? 2000) || 0;
function brinqPcts() {
  const m = Number(S.grupo?.brinq_pct_menino ?? 40), f = Number(S.grupo?.brinq_pct_menina ?? 40);
  return { menino: m, menina: f, unissex: Math.max(0, 100 - m - f) };
}
const subBrinq = (b) => Math.round(Number(b.preco) * Number(b.quantidade) * 100) / 100;
function totaisBrinq() {
  const t = { total: 0, qtd: 0, comprado: 0, cat: {} };
  for (const k of Object.keys(CAT_BRINQ)) t.cat[k] = { valor: 0, qtd: 0, itens: 0 };
  for (const b of S.brinquedos || []) {
    const v = subBrinq(b), c = t.cat[b.categoria] || t.cat.unissex;
    c.valor += v; c.qtd += Number(b.quantidade); if (Number(b.quantidade) > 0) c.itens++;
    t.total += v; t.qtd += Number(b.quantidade);
    if (b.comprado) t.comprado += v;
  }
  t.sobra = brinqOrc() - t.total;
  return t;
}

// ============================================================
// 🧸 TELA
// ============================================================
function rBrinquedos() {
  if (!tem011()) { $('#conteudo').innerHTML = SEM_011; return; }
  const ed = pode('despesas');
  const f = F.brinquedos || (F.brinquedos = { cat: '', busca: '', so: '' });
  const t = totaisBrinq();
  const orc = brinqOrc();
  const pcts = brinqPcts();
  const pctUso = orc ? Math.min(100, Math.round((t.total / orc) * 100)) : 0;

  let lista = [...(S.brinquedos || [])];
  if (f.cat) lista = lista.filter((b) => b.categoria === f.cat);
  if (f.so === 'selecionados') lista = lista.filter((b) => Number(b.quantidade) > 0);
  if (f.so === 'comprar') lista = lista.filter((b) => Number(b.quantidade) > 0 && !b.comprado);
  if (f.busca) { const q = f.busca.toLowerCase(); lista = lista.filter((b) => `${b.nome} ${b.loja || ''}`.toLowerCase().includes(q)); }
  const ordemCat = { menino: 1, menina: 2, unissex: 3 };
  lista.sort((a, b) => (ordemCat[a.categoria] - ordemCat[b.categoria]) || (Number(b.quantidade) > 0) - (Number(a.quantidade) > 0) || Number(a.preco) - Number(b.preco));

  const vazio = !(S.brinquedos || []).length;
  $('#conteudo').innerHTML = `
    <div class="kpis">
      <div class="kpi destaque"><span>Orçamento</span><b>${brl(orc)}</b><small>${PAPEL === 'admin' ? '<button class="link" onclick="configBrinq()">alterar orçamento e divisão</button>' : '&nbsp;'}</small></div>
      <div class="kpi"><span>Total selecionado</span><b>${brl(t.total)}</b><div class="barra${t.total > orc ? ' verm' : ''}" style="margin-top:6px"><i style="width:${pctUso}%"></i></div></div>
      <div class="kpi ${t.sobra < 0 ? 'v' : 'a'}"><span>${t.sobra < 0 ? 'Passou do orçamento' : 'Sobra'}</span><b>${brl(Math.abs(t.sobra))}</b><small>${t.sobra < 0 ? 'diminua as quantidades' : 'ainda dá para gastar'}</small></div>
      <div class="kpi"><span>Total de brinquedos</span><b>${t.qtd}</b><small>${brl(t.comprado)} já comprado</small></div>
    </div>
    <div class="grade3" style="margin-top:14px">
      ${Object.entries(CAT_BRINQ).map(([k, c]) => {
        const x = t.cat[k], meta = (orc * pcts[k]) / 100;
        const p = meta ? Math.min(100, Math.round((x.valor / meta) * 100)) : 0;
        return `<div class="card" style="cursor:pointer" onclick="filtroBrinq('cat','${f.cat === k ? '' : k}')">
          <h3>${c.ic} ${c.l} <span class="badge ${c.cor}" style="float:right">${pcts[k]}%</span></h3>
          <div class="cat-cards"><div><small>Brinquedos</small><b>${x.qtd}</b></div><div><small>Valor</small><b>${brl(x.valor)}</b></div><div><small>Meta</small><b>${brl(meta)}</b></div></div>
          <div class="barra${x.valor > meta + 0.009 ? ' verm' : ''}" style="margin-top:8px"><i style="width:${p}%"></i></div>
          <small class="dica">${x.itens} tipo(s) de brinquedo escolhido(s)</small></div>`;
      }).join('')}
    </div>
    <div class="card" style="margin-top:14px">
      <div class="entre"><div class="filtros">
        <input type="search" placeholder="Buscar brinquedo ou loja…" value="${esc(f.busca)}" oninput="filtroBrinq('busca',this.value,true)">
        <select onchange="filtroBrinq('cat',this.value)"><option value="">Todas as categorias</option>${Object.entries(CAT_BRINQ).map(([k, c]) => `<option value="${k}"${f.cat === k ? ' selected' : ''}>${c.l}</option>`).join('')}</select>
        <select onchange="filtroBrinq('so',this.value)"><option value="">Todos os itens</option><option value="selecionados"${f.so === 'selecionados' ? ' selected' : ''}>Só os selecionados</option><option value="comprar"${f.so === 'comprar' ? ' selected' : ''}>Falta comprar</option></select>
      </div><div class="filtros">
        <button class="btn" onclick="listaComprasBrinq()">🛒 Lista por loja</button>
        <button class="btn" onclick="exportarBrinq()">⬇️ Excel</button>
        ${ed ? '<button class="btn" onclick="distribuirBrinq()">⚖️ Dividir orçamento</button><button class="btn prim" onclick="formBrinq()">+ Brinquedo</button>' : ''}
      </div></div>
      ${vazio ? `<div class="vazio" style="padding:24px;text-align:center">Nenhum brinquedo cadastrado ainda.${ed ? '<br><br><button class="btn prim" onclick="importarCotacaoBrinq()">📸 Carregar a cotação das fotos (31 brinquedos)</button>' : ''}</div>` : `
      <div class="tabela-wrap" style="margin-top:12px"><table>
        <thead><tr><th>Brinquedo</th><th>Categoria</th><th class="num">Preço</th><th class="num">Qtd.</th><th class="num">Subtotal</th><th>Loja</th><th class="num">À vista</th><th>Comprado</th>${ed ? '<th></th>' : ''}</tr></thead>
        <tbody>${lista.map((b) => `<tr${Number(b.quantidade) ? '' : ' style="opacity:.6"'}>
          <td><b>${esc(b.nome)}</b>${b.observacao ? `<br><small class="dica">${esc(b.observacao)}</small>` : ''}</td>
          <td><span class="badge ${CAT_BRINQ[b.categoria]?.cor || 'b-cinza'}">${CAT_BRINQ[b.categoria]?.l || b.categoria}</span></td>
          <td class="num">${brl(b.preco)}</td>
          <td class="num">${ed ? `<input type="number" min="0" step="1" value="${Number(b.quantidade)}" style="width:72px;text-align:right;padding:6px" onchange="qtdBrinq('${b.id}',this.value)">` : Number(b.quantidade)}</td>
          <td class="num"><b>${brl(subBrinq(b))}</b></td>
          <td>${esc(b.loja)}</td>
          <td class="num">${b.preco_vista ? brl(b.preco_vista) : '—'}</td>
          <td style="text-align:center"><input type="checkbox" style="width:auto"${b.comprado ? ' checked' : ''}${ed ? '' : ' disabled'} onchange="compradoBrinq('${b.id}',this.checked)"></td>
          ${ed ? `<td><button class="btn peq" onclick="formBrinq('${b.id}')">Editar</button></td>` : ''}
        </tr>`).join('')}</tbody>
        <tfoot><tr><th colspan="3">Total ${f.cat || f.so || f.busca ? 'filtrado' : 'geral'}</th><th class="num">${soma(lista, 'quantidade')}</th><th class="num">${brl(soma(lista, subBrinq))}</th><th colspan="${ed ? 4 : 3}"></th></tr></tfoot>
      </table></div>
      <p class="dica" style="margin-top:10px">O subtotal usa o preço normal da etiqueta. A coluna "À vista" mostra o desconto que a loja dá no pagamento à vista — se pagar assim, sobra um pouco mais.</p>`}
    </div>`;
}

window.filtroBrinq = (k, v, manterFoco) => {
  F.brinquedos = { ...(F.brinquedos || {}), [k]: v };
  rBrinquedos();
  if (manterFoco) { const el = document.querySelector('#conteudo input[type=search]'); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); } }
};

// ---------- Edição rápida ----------
window.qtdBrinq = async (id, v) => {
  const b = S.brinquedos.find((x) => x.id === id); if (!b) return;
  const q = Math.max(0, Math.floor(Number(v) || 0));
  const antes = b.quantidade;
  b.quantidade = q; rBrinquedos();
  const { error } = await sb.from('natal_brinquedos').update({ quantidade: q }).eq('id', id);
  if (error) { b.quantidade = antes; rBrinquedos(); toast(msgErro(error), true); }
};
window.compradoBrinq = async (id, v) => {
  const b = S.brinquedos.find((x) => x.id === id); if (!b) return;
  b.comprado = v; rBrinquedos();
  const { error } = await sb.from('natal_brinquedos').update({ comprado: v }).eq('id', id);
  if (error) { b.comprado = !v; rBrinquedos(); toast(msgErro(error), true); }
};

// ---------- Formulário ----------
window.formBrinq = (id) => {
  const b = id ? S.brinquedos.find((x) => x.id === id) : null;
  abrirForm({
    titulo: b ? 'Editar brinquedo' : 'Novo brinquedo',
    valores: b ? { ...b, incluir: b.incluir ? 'sim' : 'nao' } : { categoria: F.brinquedos?.cat || 'unissex', quantidade: 0, incluir: 'sim' },
    campos: [
      { k: 'nome', l: 'Brinquedo', req: true, full: true },
      { k: 'categoria', l: 'Categoria', t: 'select', op: Object.entries(CAT_BRINQ).map(([k, c]) => [k, c.l]), req: true },
      { k: 'loja', l: 'Loja', t: 'datalist', lista: [...new Set((S.brinquedos || []).map((x) => x.loja).filter(Boolean))] },
      { k: 'preco', l: 'Preço (R$)', t: 'money', req: true },
      { k: 'preco_vista', l: 'Preço à vista (R$)', t: 'money' },
      { k: 'quantidade', l: 'Quantidade', t: 'number' },
      { k: 'incluir', l: 'Entra na divisão automática?', t: 'select', op: [['sim', 'Sim'], ['nao', 'Não']] },
      { k: 'observacao', l: 'Observação', t: 'textarea', full: true },
    ],
    salvar: (d) => gravar('natal_brinquedos', id, { ...d, quantidade: Math.max(0, Math.floor(d.quantidade || 0)), incluir: d.incluir !== 'nao' }),
    excluir: id ? () => apagar('natal_brinquedos', id) : null,
  });
};

window.configBrinq = () => {
  const p = brinqPcts();
  abrirForm({
    titulo: 'Orçamento de brinquedos',
    valores: { brinq_orcamento: brinqOrc(), brinq_pct_menino: p.menino, brinq_pct_menina: p.menina },
    campos: [
      { k: 'brinq_orcamento', l: 'Orçamento total (R$)', t: 'money', req: true, full: true },
      { k: 'brinq_pct_menino', l: '% para menino', t: 'number', req: true },
      { k: 'brinq_pct_menina', l: '% para menina', t: 'number', req: true },
    ],
    extra: '<p class="dica">O que sobrar dos 100% vai para os brinquedos unissex. Ex.: 40% menino + 40% menina = 20% unissex.</p>',
    salvar: async (d) => {
      if ((d.brinq_pct_menino || 0) + (d.brinq_pct_menina || 0) > 100) throw new Error('Menino + menina não pode passar de 100%.');
      await salvarGrupo(d);
    },
  });
};

// ---------- Carregar cotação das fotos ----------
window.importarCotacaoBrinq = async () => {
  if (!(await confirmar(`Cadastrar os ${BRINQ_COTACAO.length} brinquedos da cotação (fotos de 08/12) com as quantidades sugeridas para ${brl(2000)}?`, 'Cadastrar', false))) return;
  const linhas = BRINQ_COTACAO.map(([nome, categoria, loja, preco, preco_vista, quantidade, observacao]) => ({ nome, categoria, loja, preco, preco_vista, quantidade, observacao: observacao || null }));
  const { error } = await sb.from('natal_brinquedos').insert(linhas);
  if (error) return toast(msgErro(error), true);
  await recarregar(false);
  toast('Cotação cadastrada');
};

// ---------- Divisão automática do orçamento ----------
function calcularDivisao() {
  const orc = brinqOrc(), pcts = brinqPcts(), novo = {};
  for (const k of Object.keys(CAT_BRINQ)) {
    const itens = (S.brinquedos || []).filter((b) => b.categoria === k);
    const usar = itens.filter((b) => b.incluir && Number(b.preco) > 0).sort((a, b) => Number(a.preco) - Number(b.preco));
    for (const b of itens) novo[b.id] = 0;
    if (!usar.length) continue;
    let resto = Math.round(orc * pcts[k]) / 100;            // em reais
    const somaP = soma(usar, 'preco');
    const q = Math.floor((resto + 1e-9) / somaP);
    for (const b of usar) novo[b.id] = q;
    resto -= q * somaP;
    // completa com 1 a mais dos mais baratos enquanto couber
    let mudou = true;
    while (mudou) {
      mudou = false;
      for (const b of usar) if (Number(b.preco) <= resto + 1e-9) { novo[b.id]++; resto -= Number(b.preco); mudou = true; }
    }
  }
  return novo;
}
window.distribuirBrinq = async () => {
  const pcts = brinqPcts();
  const novo = calcularDivisao();
  const total = (S.brinquedos || []).reduce((s, b) => s + Number(b.preco) * (novo[b.id] || 0), 0);
  const qtd = Object.values(novo).reduce((s, v) => s + v, 0);
  if (!(await confirmar(`Dividir ${brl(brinqOrc())} assim: menino ${pcts.menino}%, menina ${pcts.menina}%, unissex ${pcts.unissex}%.<br><br>Cada brinquedo marcado para a divisão recebe a mesma quantidade dentro da sua categoria. Resultado: <b>${qtd} brinquedos</b> por <b>${brl(total)}</b>.<br><br>As quantidades atuais serão substituídas.`, 'Aplicar divisão', false))) return;
  const mud = (S.brinquedos || []).filter((b) => Number(b.quantidade) !== (novo[b.id] || 0));
  try {
    for (let i = 0; i < mud.length; i += 8) {
      const res = await Promise.all(mud.slice(i, i + 8).map((b) => sb.from('natal_brinquedos').update({ quantidade: novo[b.id] || 0 }).eq('id', b.id)));
      const err = res.find((r) => r.error); if (err) throw err.error;
    }
    await recarregar(false);
    toast('Orçamento dividido');
  } catch (e) { toast(msgErro(e), true); await recarregar(false); }
};

// ---------- Lista de compras por loja ----------
window.listaComprasBrinq = () => {
  const sel = (S.brinquedos || []).filter((b) => Number(b.quantidade) > 0);
  const lojas = {};
  for (const b of sel) (lojas[b.loja || 'Sem loja'] ||= []).push(b);
  const corpo = sel.length ? Object.entries(lojas).map(([loja, it]) => `
    <h3 style="margin:14px 0 6px">🏬 ${esc(loja)} — ${brl(soma(it, subBrinq))}</h3>
    <div class="tabela-wrap"><table><thead><tr><th>✓</th><th>Brinquedo</th><th class="num">Qtd.</th><th class="num">Preço</th><th class="num">Subtotal</th></tr></thead>
    <tbody>${it.sort((a, b) => a.nome.localeCompare(b.nome)).map((b) => `<tr><td>${b.comprado ? '✅' : '⬜'}</td><td>${esc(b.nome)} <small class="dica">(${CAT_BRINQ[b.categoria]?.l})</small></td><td class="num">${b.quantidade}</td><td class="num">${brl(b.preco)}</td><td class="num">${brl(subBrinq(b))}</td></tr>`).join('')}</tbody></table></div>`).join('')
    + `<p style="margin-top:14px"><b>Total geral: ${brl(soma(sel, subBrinq))} · ${soma(sel, 'quantidade')} brinquedos</b></p>`
    : '<p class="vazio">Nenhum brinquedo com quantidade ainda.</p>';
  abrirModal({ titulo: '🛒 Lista de compras por loja', corpo, largo: true, rodape: '<button class="btn" onclick="window.print()">🖨️ Imprimir</button>' });
};

// ---------- Exportar Excel ----------
window.exportarBrinq = () => {
  if (typeof XLSX === 'undefined') return toast('Biblioteca do Excel não carregou.', true);
  const linhas = (S.brinquedos || []).map((b) => ({
    Brinquedo: b.nome, Categoria: CAT_BRINQ[b.categoria]?.l || b.categoria, Loja: b.loja || '', 'Preço': Number(b.preco),
    'Preço à vista': b.preco_vista ? Number(b.preco_vista) : '', Quantidade: Number(b.quantidade), Subtotal: subBrinq(b), Comprado: b.comprado ? 'Sim' : 'Não', 'Observação': b.observacao || '',
  }));
  const t = totaisBrinq();
  linhas.push({}, { Brinquedo: 'Orçamento', Subtotal: brinqOrc() }, { Brinquedo: 'Total selecionado', Quantidade: t.qtd, Subtotal: Math.round(t.total * 100) / 100 }, { Brinquedo: 'Sobra', Subtotal: Math.round(t.sobra * 100) / 100 });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), 'Brinquedos');
  XLSX.writeFile(wb, `orcamento-brinquedos-${hoje()}.xlsx`);
};
