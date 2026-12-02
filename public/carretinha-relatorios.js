/* ============================================================
   📑 RELATÓRIO DE CADA ABA — Excel e PDF
   Botões "⬇ Excel" e "⬇ PDF" no topo da tela. Exportam a aba que
   está aberta, do jeito que está na tela (com os filtros aplicados):
   indicadores (cards), quadros de resumo e todas as tabelas.
   Abas sem tabela (Prêmios, Rifas, Postos e Trajeto, Participação,
   10 anos, Bastidores, Papai Noel, Chat) usam os dados cadastrados.
   Carregar depois de carretinha-natal.js / -extra.js / -mais.js.
   ============================================================ */
(function () {
  const limpa = (s) => String(s ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const semEmoji = (s) => limpa(String(s ?? '').replace(/[\p{Extended_Pictographic}️‍⃣]/gu, ''));
  // As fontes padrão do PDF só têm caracteres latinos: troca/remove o resto
  const pdfTxt = (s) => semEmoji(s).replace(/[→➜]/g, '->').replace(/★/g, '*').replace(/✔|✓/g, 'OK').replace(/∅/g, '-')
    .replace(/[^\u0000-ÿ–—‘’“”•…€]/g, '');
  const visivel = (el) => !!(el && el.getClientRects().length);
  const simNao = (v) => (v === false ? 'Não' : 'Sim');
  const num2 = (n) => String(n ?? '').padStart(2, '0');

  function secaoAtual() { return SECOES.find((x) => x.id === SECAO) || SECOES[0]; }

  // ---------- Leitura da tela ----------
  function textoCelula(td) {
    const c = td.cloneNode(true);
    c.querySelectorAll('select').forEach((s, i) => {
      const orig = td.querySelectorAll('select')[i];
      s.replaceWith(document.createTextNode(orig?.selectedOptions?.[0]?.textContent || ''));
    });
    c.querySelectorAll('input').forEach((inp, i) => {
      const orig = td.querySelectorAll('input')[i];
      inp.replaceWith(document.createTextNode(orig && orig.type !== 'checkbox' ? orig.value : orig?.checked ? 'Sim' : ''));
    });
    c.querySelectorAll('button, .btn, script, style').forEach((b) => b.remove());
    c.querySelectorAll('br').forEach((b) => b.replaceWith(document.createTextNode(' ')));
    return limpa(c.textContent);
  }
  function tituloTabela(tb) {
    // 1) título do card onde a tabela está (o mais próximo acima dela, no mesmo card)
    const card = tb.closest('.card');
    if (card) {
      const hs = [...card.querySelectorAll('h3, h2, .secao-titulo')].filter((h) => visivel(h) && h.closest('.card') === card && (h.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (hs.length) return limpa(hs[hs.length - 1].textContent);
    }
    // 2) título logo antes da tabela (irmão direto)
    let el = tb.closest('.tabela-wrap') || tb;
    for (let i = 0; i < 3 && el && el.id !== 'conteudo'; i++) {
      const p = el.previousElementSibling;
      if (p && p.matches('.secao-titulo, h3, h2')) return limpa(p.textContent);
      if (p) break;
      el = el.parentElement;
    }
    return '';
  }
  function lerTabela(tb) {
    const linhaCels = (tr) => { const out = []; [...tr.children].forEach((c) => { out.push({ t: textoCelula(c), acao: c.classList.contains('acoes') }); for (let k = 1; k < (Number(c.colSpan) || 1); k++) out.push({ t: '', acao: false }); }); return out; };
    const headTr = tb.querySelector('thead tr:last-child') || tb.querySelector('tr');
    const head = headTr ? linhaCels(headTr) : [];
    const corpo = [...tb.querySelectorAll('tbody tr')].filter((tr) => !tr.closest('table table')).map(linhaCels);
    const pe = [...tb.querySelectorAll('tfoot tr')].map(linhaCels);
    const n = Math.max(head.length, ...corpo.map((r) => r.length), ...pe.map((r) => r.length), 0);
    // remove colunas só de botões (Editar, Excluir…)
    const manter = [];
    for (let j = 0; j < n; j++) {
      const h = head[j]?.t || '';
      const vals = [...corpo, ...pe].map((r) => r[j]);
      const soAcao = vals.length && vals.every((v) => !v || v.acao || !v.t);
      if (!h && soAcao) continue;
      if (vals.length && vals.every((v) => !v || v.acao) && !h) continue;
      manter.push(j);
    }
    const pega = (r) => manter.map((j) => r[j]?.t ?? '');
    const rows = corpo.map(pega).filter((r) => r.some((v) => v));
    return { head: manter.map((j) => head[j]?.t || ''), rows, foot: pe.map(pega) };
  }
  function lerFiltros(raiz) {
    const out = [];
    raiz.querySelectorAll('.filtros select, .filtros input, input[type="search"]').forEach((el) => {
      if (!visivel(el) || el.closest('.modal-fundo') || out._vistos?.has(el)) return;
      (out._vistos = out._vistos || new Set()).add(el);
      if (el.tagName === 'SELECT') { if (el.value) out.push(limpa(el.selectedOptions[0]?.textContent)); }
      else if (el.type === 'checkbox') { if (el.checked) out.push(limpa(el.closest('label')?.textContent || 'marcado')); }
      else if (el.value) {
        const lab = el.closest('label') ? limpa(el.closest('label').textContent.replace(el.value, '')) : '';
        out.push(el.type === 'date' ? `${lab || 'Data'} ${dataBR(el.value)}` : `${lab || 'Busca'}: "${el.value}"`);
      }
    });
    raiz.querySelectorAll('.filtros .btn.prim[onclick*="F."]').forEach((b) => { if (visivel(b)) out.push(limpa(b.textContent)); });
    return [...new Set(out)];
  }
  function lerTela() {
    const raiz = $('#conteudo');
    const blocos = [];
    const kpis = [...raiz.querySelectorAll('.kpi')].filter(visivel).map((k) => [limpa(k.querySelector('span')?.textContent), limpa(k.querySelector('b')?.textContent), limpa(k.querySelector('small')?.textContent)]);
    if (kpis.length) blocos.push({ titulo: 'Indicadores', head: ['Indicador', 'Valor', 'Detalhe'], rows: kpis, resumo: true });
    raiz.querySelectorAll('.relatorio-bloco').forEach((rb) => {
      if (!visivel(rb) || rb.closest('.modal-fundo')) return;
      const rows = [...rb.querySelectorAll('.lin')].map((l) => [limpa(l.querySelector('span')?.textContent), limpa(l.querySelector('b')?.textContent)]);
      blocos.push({ titulo: limpa(rb.querySelector('.cab')?.textContent) || 'Resumo', head: ['Item', 'Valor'], rows, resumo: true });
    });
    // quadros de cartões (ex.: "Por vendedor", "Total por categoria")
    raiz.querySelectorAll('.cat-cards').forEach((cc) => {
      if (!visivel(cc) || cc.closest('.modal-fundo')) return;
      if (cc.querySelector('ul, ol, table')) return;
      const rows = [...cc.children].filter(visivel).map((d) => {
        const sm = [...d.querySelectorAll('small')].map((x) => limpa(x.textContent));
        return [sm[0] || '', limpa(d.querySelector('b')?.textContent), sm.slice(1).join(' · ')];
      }).filter((r) => r.some(Boolean));
      if (!rows.length) return;
      const card = cc.closest('.card'), h = card && card.querySelector('h3, h2');
      blocos.push({ titulo: limpa(h?.textContent) || 'Resumo por grupo', head: ['Item', 'Valor', 'Detalhe'], rows, resumo: true });
    });
    raiz.querySelectorAll('table').forEach((tb, i) => {
      if (!visivel(tb) || tb.closest('.modal-fundo') || tb.parentElement.closest('table')) return;
      const t = lerTabela(tb);
      if (!t.rows.length && !t.foot.length) return;
      blocos.push({ titulo: tituloTabela(tb), head: t.head, rows: [...t.rows, ...t.foot], totais: t.foot.length });
    });
    const aba = raiz.querySelector('.abas button.on');
    return { blocos, filtros: lerFiltros(raiz), aba: aba && visivel(aba) ? limpa(aba.textContent) : '' };
  }

  // ---------- Dados das abas sem tabela ----------
  const DADOS = {
    dashboard: () => {
      const al = typeof alertas === 'function' ? alertas() : [];
      return al.length ? [{ titulo: 'Alertas', head: ['Alerta', 'Detalhe'], rows: al.map((a) => [a.t, a.d]) }] : [];
    },
    premios: () => [{ titulo: 'Prêmios', head: ['Ordem', 'Prêmio', 'Descrição', 'Valor estimado', 'Origem', 'Doado/comprado por', 'Quem pagou', 'Data', 'Situação'],
      rows: [...S.premios].sort((a, b) => (a.ordem_sorteio ?? 999) - (b.ordem_sorteio ?? 999)).map((p) => [p.ordem_sorteio ? p.ordem_sorteio + 'º' : '', p.nome, p.descricao || '', brl(p.valor_estimado), p.origem === 'doado' ? 'Doado' : 'Comprado', p.doador_ou_comprador || '', p.quem_pagou || '', dataBR(p.data), ST_PREMIO[p.situacao] || p.situacao || '']) }],
    rifas: () => {
      const f = F.rifas || {}, q = (f.q || '').trim().toLowerCase();
      const ok = (n) => (!f.bloq || n.bloquinho_id === f.bloq)
        && (!f.st || (f.st === 'naopago' ? ['vendido', 'pendente'].includes(n.status) : n.status === f.st))
        && (!q || String(n.numero) === q.replace(/^0+/, '') || [n.comprador_nome, n.comprador_telefone, n.vendedor].join(' ').toLowerCase().includes(q));
      const ns = S.numeros.filter(ok).sort((a, b) => (S.bloqPorId[a.bloquinho_id]?.numero ?? 0) - (S.bloqPorId[b.bloquinho_id]?.numero ?? 0) || a.numero - b.numero);
      return [{ titulo: 'Números da rifa', head: ['Bloquinho', 'Nº', 'Responsável', 'Comprador', 'Telefone', 'Vendedor', 'Valor', 'Pago', 'Falta', 'Data venda', 'Forma', 'Situação'],
        rows: ns.map((n) => { const b = S.bloqPorId[n.bloquinho_id]; return [pad3(b?.numero ?? ''), num2(n.numero), b?.responsavel_nome || '', n.comprador_nome || '', n.comprador_telefone || '', n.vendedor || '', brl(n.valor), brl(n.valor_pago), n.status === 'disponivel' || n.status === 'cancelado' ? '' : brl(Math.max(0, n.valor - n.valor_pago)), dataBR(n.data_venda), n.forma_pagamento || '', ST_NUM[n.status] || n.status]; }) }];
    },
    onde: () => [
      { titulo: 'Trajetos', head: ['Trajeto', 'Região', 'Data', 'Saída', 'Ponto de saída', 'Pontos', 'Ruas do percurso', 'Público'],
        rows: [...(S.trajetos || [])].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999')).map((t) => [t.nome, t.regiao || '', dataBR(t.data), t.hora_saida || '', t.ponto_saida || '', (t.pontos || []).length, (t.pontos || []).map((p, i) => `${i + 1}. ${p.rua || 'Ponto'}${p.hora ? ' (' + p.hora + ')' : ''}`).join(' | '), simNao(t.publico)]) },
      { titulo: 'Postos de arrecadação', head: ['Posto', 'Endereço', 'Referência', 'Horário', 'O que recebe', 'Telefone', 'Público'],
        rows: [...(S.postos || [])].sort((a, b) => (a.ordem ?? 999) - (b.ordem ?? 999)).map((p) => [p.nome, p.endereco || '', p.referencia || '', p.horario || '', p.o_que_recebe || '', p.telefone || '', simNao(p.publico)]) }],
    participacao: () => {
      const f = F.part || {};
      const tipos = typeof TIPO_INT !== 'undefined' ? TIPO_INT : {}, st = typeof ST_INT !== 'undefined' ? ST_INT : {};
      return [{ titulo: 'Participação do público', head: ['Data', 'Tipo', 'Nome', 'Bairro', 'Nota', 'Texto', 'Resposta da equipe', 'Situação'],
        rows: (S.interacoes || []).filter((x) => !f.st || x.status === f.st).map((x) => [dataHoraBR(x.criado_em), tipos[x.tipo] || x.tipo, x.nome || '', x.bairro || '', x.nota || '', x.texto || '', x.resposta || '', st[x.status]?.[0] || x.status]) }];
    },
    papainoel: () => {
      const st = typeof ST_INT !== 'undefined' ? ST_INT : {};
      return [{ titulo: 'Recados para o Papai Noel', head: ['Data', 'Nome', 'Recado', 'Resposta', 'Situação'],
        rows: (S.interacoes || []).filter((x) => x.tipo === 'recado').map((x) => [dataHoraBR(x.criado_em), x.nome || '', x.texto || '', x.resposta || '', st[x.status]?.[0] || x.status]) }];
    },
    dezanos: () => [
      { titulo: 'História de cada ano', head: ['Ano', 'Título', 'Destaque', 'História', 'Fotos', 'Público'],
        rows: [...(S.anos || [])].sort((a, b) => b.ano - a.ano).map((a) => [a.ano, a.titulo || '', a.destaque || '', a.texto || '', (S.memorias || []).filter((m) => m.ano === a.ano).length, simNao(a.publico)]) },
      { titulo: 'Depoimentos da equipe', head: ['Nome', 'Função', 'Desde', 'Depoimento', 'Público'],
        rows: (S.equipeDepo || []).map((d) => [d.nome, d.funcao || '', d.desde_ano || '', d.texto || '', simNao(d.publico)]) }],
    bastidores: () => {
      const f = F.bast || {};
      return [{ titulo: 'Fotos dos bastidores', head: ['Data', 'Etapa', 'Legenda', 'Postado por', 'Público'],
        rows: (S.bastidores || []).filter((b) => !f.etapa || b.etapa === f.etapa).sort((a, b) => (b.criado_em || '').localeCompare(a.criado_em || '')).map((b) => [dataBR(b.data || b.criado_em), b.etapa || '', b.legenda || '', b.autor_nome || '', simNao(b.publico)]) }];
    },
    programacao: () => {
      const es = [...(S.escala || [])].sort((a, b) => (a.funcao || '').localeCompare(b.funcao || '') || (a.ordem ?? 999) - (b.ordem ?? 999));
      return [{ titulo: 'Escala da equipe', head: ['Função', 'Nome', 'Observações'], rows: es.map((e) => [e.funcao || '', e.nome || '', e.observacoes || '']) }];
    },
    divulgacao: () => [{ titulo: 'Avisos', head: ['Data', 'Título', 'Texto', 'Fixado', 'Público'],
      rows: [...(S.avisos || [])].sort((a, b) => (b.data || '').localeCompare(a.data || '')).map((v) => [dataBR(v.data), v.titulo || '', v.texto || '', v.fixado ? 'Sim' : 'Não', simNao(v.publico)]) }],
    chat: () => {
      const f = F.chat || {}, q = (f.q || '').trim().toLowerCase();
      return [{ titulo: 'Mensagens da equipe', head: ['Data e hora', 'Autor', 'Tipo', 'Mensagem', 'Anexo'],
        rows: (S.chat || []).filter((m) => (!f.tipo || (f.tipo === 'anexo' ? m.anexo_path : m.tipo === f.tipo)) && (!q || [m.texto, m.autor_nome, m.anexo_nome].join(' ').toLowerCase().includes(q)))
          .map((m) => [dataHoraBR(m.criado_em), m.autor_nome || '', m.tipo || '', m.texto || '', m.anexo_nome || '']) }];
    },
  };

  function montarRelatorio() {
    const s = secaoAtual();
    const tela = lerTela();
    let blocos = tela.blocos;
    if (DADOS[s.id]) {
      try {
        const extra = DADOS[s.id]().filter((b) => b.rows.length);
        // não repete tabelas que já vieram da tela (mesmo título)
        const chave = (t) => semEmoji(t).toLowerCase().replace(/\s*\(\d+\)\s*$/, '');
        const ja = new Set(blocos.map((b) => chave(b.titulo)));
        blocos = blocos.concat(extra.filter((b) => !ja.has(chave(b.titulo))));
      } catch (e) { console.warn('[relatorio]', e); }
    }
    const titulo = semEmoji(s.l) + (tela.aba ? ' — ' + semEmoji(tela.aba) : '');
    blocos.forEach((b) => { if (!b.titulo) b.titulo = tela.aba ? semEmoji(tela.aba) : semEmoji(s.l); });
    return { id: s.id, titulo, blocos, filtros: ['config', 'divulgacao'].includes(s.id) ? [] : tela.filtros };
  }

  // ---------- Excel ----------
  function celulaExcel(v) {
    if (typeof v === 'number') return { v, t: 'n' };
    const t = limpa(v);
    let m = t.match(/^(-?)\s*R\$\s*(-?)([\d.]+,\d{2})$/);
    if (m) { const n = Number(m[3].replace(/\./g, '').replace(',', '.')) * (m[1] || m[2] ? -1 : 1); return { v: n, t: 'n', z: '"R$" #,##0.00;-"R$" #,##0.00' }; }
    m = t.match(/^(-?\d+(?:,\d+)?)%$/);
    if (m) return { v: Number(m[1].replace(',', '.')) / 100, t: 'n', z: '0.0%' };
    if (/^-?[1-9]\d{0,8}$/.test(t) || t === '0') return { v: Number(t), t: 'n' };
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(t)) { const [d, mm, a] = t.split('/'); return { v: new Date(Date.UTC(+a, +mm - 1, +d, 12)), t: 'd', z: 'dd/mm/yyyy' }; }
    return { v: t, t: 's' };
  }
  function folha(linhas) {
    const ws = {};
    let maxC = 0;
    const larg = [];
    linhas.forEach((r, i) => r.forEach((v, j) => {
      if (v === '' || v == null) return;
      const c = linhas._cru?.[i] ? { v: String(v), t: 's' } : celulaExcel(v);
      ws[XLSX.utils.encode_cell({ r: i, c: j })] = c;
      maxC = Math.max(maxC, j);
      larg[j] = Math.min(60, Math.max(larg[j] || 8, String(v).length + 2));
    }));
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, linhas.length - 1), c: maxC } });
    ws['!cols'] = larg.map((w) => ({ wch: w || 10 }));
    return ws;
  }
  function nomeFolha(nome, usados) {
    let n = semEmoji(nome).replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Planilha';
    let k = 2; const base = n;
    while (usados.has(n.toLowerCase())) n = (base.slice(0, 27) + ' (' + k++ + ')');
    usados.add(n.toLowerCase());
    return n;
  }
  function arquivo(rel, ext) {
    const slug = rel.titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `carretinha-${slug || rel.id}-${hoje()}.${ext}`;
  }
  function excelAba() {
    if (!window.XLSX) return toast('Biblioteca de Excel não carregou. Verifique a internet.', true);
    const rel = montarRelatorio();
    if (!rel.blocos.length) return toast('Esta aba não tem dados para exportar.', true);
    const wb = XLSX.utils.book_new(), usados = new Set();
    // Capa/resumo com indicadores e quadros
    const capa = [[`${S.config.nome_evento || 'Carretinha de Natal'} ${S.config.ano}`], [rel.titulo], [`Gerado em ${new Date().toLocaleString('pt-BR')} por ${CLAIMS.email || ''}`]];
    capa._cru = { 0: 1, 1: 1, 2: 1 };
    if (rel.filtros.length) { capa.push(['Filtros: ' + rel.filtros.join(' · ')]); capa._cru[capa.length - 1] = 1; }
    const resumos = rel.blocos.filter((b) => b.resumo), tabelas = rel.blocos.filter((b) => !b.resumo);
    resumos.forEach((b) => { capa.push([]); capa.push([b.titulo]); capa._cru[capa.length - 1] = 1; capa.push(b.head); capa._cru[capa.length - 1] = 1; b.rows.forEach((r) => capa.push(r)); });
    if (!resumos.length) { capa.push([]); tabelas.forEach((b) => { capa.push([b.titulo, `${b.rows.length - (b.totais || 0)} registro(s)`]); }); }
    XLSX.utils.book_append_sheet(wb, folha(capa), nomeFolha('Resumo', usados));
    tabelas.forEach((b) => {
      const linhas = [b.head, ...b.rows];
      linhas._cru = { 0: 1 };
      XLSX.utils.book_append_sheet(wb, folha(linhas), nomeFolha(b.titulo, usados));
    });
    XLSX.writeFile(wb, arquivo(rel, 'xlsx'));
    toast('Excel gerado');
  }

  // ---------- PDF ----------
  function pdfAba() {
    if (!window.jspdf) return toast('Biblioteca de PDF não carregou. Verifique a internet.', true);
    const rel = montarRelatorio();
    if (!rel.blocos.length) return toast('Esta aba não tem dados para exportar.', true);
    const largo = rel.blocos.some((b) => b.head.length > 7);
    const doc = new window.jspdf.jsPDF({ orientation: largo ? 'landscape' : 'portrait' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    doc.setFillColor(15, 61, 36); doc.rect(0, 0, W, 26, 'F');
    doc.setFillColor(201, 162, 39); doc.rect(0, 26, W, 2, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text(pdfTxt(`${S.config.nome_evento || 'Carretinha de Natal'} ${S.config.ano}`), 14, 12);
    doc.setFontSize(11); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(rel.titulo), 14, 20);
    doc.setFontSize(8); doc.text(pdfTxt('Gerado em ' + new Date().toLocaleString('pt-BR') + ' por ' + (CLAIMS.email || '')), W - 14, 20, { align: 'right' });
    doc.setTextColor(28, 42, 34);
    let y = 36;
    if (rel.filtros.length) { doc.setFontSize(8.5); const l = doc.splitTextToSize(pdfTxt('Filtros aplicados: ' + rel.filtros.join(' · ')), W - 28); doc.text(l, 14, y); y += l.length * 4 + 4; }
    const cores = [[15, 61, 36], [185, 28, 28], [138, 106, 0], [37, 99, 235]];
    rel.blocos.forEach((b, i) => {
      if (y > H - 40) { doc.addPage(); y = 16; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(pdfTxt(b.titulo).toUpperCase(), 14, y);
      const head = b.head.map(pdfTxt), nTot = b.totais || 0;
      doc.autoTable({
        startY: y + 3, head: [head], body: b.rows.map((r) => head.map((_, j) => pdfTxt(r[j] ?? ''))),
        theme: 'striped', headStyles: { fillColor: b.resumo ? cores[i % cores.length] : [15, 61, 36] },
        styles: { fontSize: b.head.length > 9 ? 7 : 8.5, cellPadding: 1.6, overflow: 'linebreak' }, margin: { left: 14, right: 14 },
        didParseCell: (d) => {
          if (d.section !== 'body') return;
          if (nTot && d.row.index >= b.rows.length - nTot) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [250, 247, 239]; }
          if (/^-?R\$|^-?\d+([.,]\d+)?%?$/.test(String(d.cell.raw).trim())) d.cell.styles.halign = 'right';
        },
      });
      y = doc.lastAutoTable.finalY + 9;
    });
    const pg = doc.getNumberOfPages();
    for (let i = 1; i <= pg; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(`Página ${i} de ${pg} · Conecta Finanças — Carretinha de Natal`, W / 2, H - 7, { align: 'center' }); }
    doc.save(arquivo(rel, 'pdf'));
    toast('PDF gerado');
  }
  window.excelAba = excelAba;
  window.pdfAba = pdfAba;

  // ---------- Botões ao lado das sub-abas (Pagamentos, Extrato PIX…) ----------
  const BTNS = '<span class="rel-aba-btns" style="display:inline-flex;gap:6px"><button class="btn peq" title="Baixar esta aba em Excel" onclick="excelAba()">⬇ Excel</button><button class="btn peq" title="Baixar esta aba em PDF" onclick="pdfAba()">⬇ PDF</button></span>';
  function botoesSubabas() {
    document.querySelectorAll('#conteudo .abas').forEach((ab) => {
      if (ab.parentElement.classList.contains('rel-linha')) return;
      const w = document.createElement('div');
      w.className = 'rel-linha';
      w.style.cssText = 'display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:' + (getComputedStyle(ab).marginBottom || '0');
      ab.parentElement.insertBefore(w, ab);
      w.appendChild(ab);
      w.insertAdjacentHTML('beforeend', BTNS);
    });
  }
  const cont = document.getElementById('conteudo');
  if (cont) new MutationObserver(botoesSubabas).observe(cont, { childList: true, subtree: true });

  // ---------- Botões no topo ----------
  const acoes = document.querySelector('.topo .acoes');
  if (acoes && !document.getElementById('btn-xls-aba')) {
    acoes.insertAdjacentHTML('afterbegin',
      '<button class="btn peq" id="btn-xls-aba" title="Baixar o relatório desta aba em Excel" onclick="excelAba()">⬇ Excel</button>'
      + '<button class="btn peq" id="btn-pdf-aba" title="Baixar o relatório desta aba em PDF" onclick="pdfAba()">⬇ PDF</button>');
  }
})();
