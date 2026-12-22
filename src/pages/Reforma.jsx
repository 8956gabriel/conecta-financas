import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../store'
import { supabase, erroMsg } from '../supabase'
import { brl, dataBR, hojeISO, num } from '../lib'
import Modal from '../components/Modal'
import Acoes from '../components/Acoes'
import { baixarCSV, CelData, CelLista, CelTexto, CelValor, dataValida, lerValor } from '../components/Celulas'
import { FORMAS_PAGAMENTO } from './Planilha'

export const CATS_REFORMA = {
  deposito: { nome: 'Depósito (material)', ic: '🧱', cor: '#f97316' },
  pedreiro: { nome: 'Pedreiro', ic: '👷', cor: '#eab308' },
  vidro: { nome: 'Vidro (porta e janela)', ic: '🪟', cor: '#0ea5e9' },
  calha: { nome: 'Calha e rufo', ic: '🌧️', cor: '#14b8a6' },
  outro: { nome: 'Outro', ic: '🔧', cor: '#8b5cf6' },
}
export const SITUACOES = {
  orcando: { nome: 'Orçando', cls: 'st-pendente' },
  aprovado: { nome: 'Fechado / aprovado', cls: 'st-agendado' },
  em_andamento: { nome: 'Em andamento', cls: 'st-fatura' },
  concluido: { nome: 'Concluído', cls: 'st-concluido' },
  cancelado: { nome: 'Cancelado', cls: '' },
}
const SEM_TABELA = /reforma_(itens|parcelas)|does not exist|schema cache/i

const addMesesData = (iso, n) => {
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  const ult = new Date(y, m - 1 + n + 1, 0).getDate()
  const dt = new Date(y, m - 1 + n, Math.min(d, ult))
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}
const opcoesForma = (atual) => [['', '—'], ...[...FORMAS_PAGAMENTO, ...(atual && !FORMAS_PAGAMENTO.includes(atual) ? [atual] : [])].map((f) => [f, f])]
// Pagamentos avulsos ficam em reforma_parcelas com numero acima de 1000 (as parcelas do plano vão até 120)
const AVULSO = 1000
const ehAvulso = (p) => p.numero > AVULSO
const dataPag = (p) => (p.pago && p.data_pagamento) || p.vencimento
const semColunaForma = (e) => /pagamento/i.test(e.message || '') && /column|schema/i.test(e.message || '')
// À vista = sem parcelas e sem entrada parcial. O pagamento único fica gravado como entrada do valor inteiro.
const aVista = (it) => !it.num_parcelas && (!Number(it.entrada) || Number(it.entrada) === Number(it.valor_total))
const erroForma = (e) => (semColunaForma(e)
  ? 'Falta atualizar o banco: rode supabase/014_reforma_pagamento.sql e 015_reforma_pagamentos_avulsos.sql no SQL Editor do Supabase.' : erroMsg(e))
const r2 = (v) => Math.round(v * 100) / 100

// Quanto já foi pago e quanto falta de um orçamento
function resumo(it, parcelas) {
  const todas = parcelas.filter((p) => p.item_id === it.id)
  const ps = todas.filter((p) => !ehAvulso(p)).sort((a, b) => a.numero - b.numero)
  const avulsos = todas.filter(ehAvulso).sort((a, b) => String(dataPag(a) || '9999').localeCompare(String(dataPag(b) || '9999')) || a.numero - b.numero)
  const pagoParc = todas.filter((p) => p.pago).reduce((s, p) => s + Number(p.valor), 0)
  const pago = pagoParc + (it.entrada_paga ? Number(it.entrada) : 0)
  const total = Number(it.valor_total)
  return { ps, avulsos, pago: r2(pago), falta: r2(Math.max(0, total - pago)), total, vista: aVista(it) && !avulsos.length }
}

export default function Reforma() {
  const app = useApp()
  const [dados, setDados] = useState({ carregando: true, itens: [], parcelas: [] })
  const [form, setForm] = useState(null)
  const [aberto, setAberto] = useState({})

  const carregar = useCallback(async () => {
    const [i, p] = await Promise.all([
      supabase.from('reforma_itens').select('*').order('created_at'),
      supabase.from('reforma_parcelas').select('*').order('numero'),
    ])
    const e = i.error || p.error
    if (e) return setDados({ carregando: false, itens: [], parcelas: [], semTabela: SEM_TABELA.test(e.message), erro: erroMsg(e) })
    setDados({ carregando: false, itens: i.data, parcelas: p.data })
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const ativos = dados.itens.filter((it) => it.situacao !== 'cancelado')
  const tot = useMemo(() => {
    let total = 0, pago = 0
    const venc = []
    for (const it of ativos) {
      const r = resumo(it, dados.parcelas)
      total += r.total; pago += r.pago
      if (!it.entrada_paga && Number(it.entrada) > 0) venc.push({ data: it.entrada_data, valor: Number(it.entrada), oque: `Entrada · ${it.fornecedor || CATS_REFORMA[it.categoria]?.nome}` })
      for (const p of [...r.ps, ...r.avulsos]) {
        if (!p.pago) venc.push({ data: p.vencimento, valor: Number(p.valor), oque: `${ehAvulso(p) ? 'Pagamento' : `Parcela ${p.numero}/${it.num_parcelas}`} · ${it.fornecedor || CATS_REFORMA[it.categoria]?.nome}` })
      }
    }
    venc.sort((a, b) => String(a.data || '9999').localeCompare(String(b.data || '9999')))
    return { total: r2(total), pago: r2(pago), falta: r2(total - pago), prox: venc[0] }
  }, [ativos, dados.parcelas])

  async function marcarParcela(p) {
    const pago = !p.pago
    setDados((d) => ({ ...d, parcelas: d.parcelas.map((x) => (x.id === p.id ? { ...x, pago, data_pagamento: pago ? hojeISO() : null } : x)) }))
    const { error } = await supabase.from('reforma_parcelas').update({ pago, data_pagamento: pago ? hojeISO() : null }).eq('id', p.id)
    if (error) { app.avisar(erroMsg(error), 'erro'); carregar() }
  }
  async function marcarEntrada(it) {
    const v = !it.entrada_paga
    setDados((d) => ({ ...d, itens: d.itens.map((x) => (x.id === it.id ? { ...x, entrada_paga: v } : x)) }))
    const { error } = await supabase.from('reforma_itens').update({ entrada_paga: v }).eq('id', it.id)
    if (error) { app.avisar(erroMsg(error), 'erro'); carregar() }
  }

  async function gravar(it, upd) {
    const { error } = await supabase.from('reforma_itens').update(upd).eq('id', it.id)
    if (error) { app.avisar(erroForma(error), 'erro'); return false }
    await carregar()
    app.avisar('Salvo')
    return true
  }
  const pagarAVista = (it) => gravar(it, it.entrada_paga
    ? { entrada: 0, entrada_paga: false, entrada_data: null }
    : { entrada: Number(it.valor_total), entrada_paga: true, entrada_data: hojeISO() })
  // Se o pagamento à vista já foi registrado, ele acompanha o novo valor total
  const mudarTotal = (it, v) => {
    const r = resumo(it, dados.parcelas)
    if (!r.vista && v < r.pago) { app.avisar(`Já foram pagos ${brl(r.pago)}. O valor total não pode ser menor.`, 'erro'); return false }
    return gravar(it, { valor_total: v, ...(Number(it.entrada) > 0 && r.vista ? { entrada: v } : {}) })
  }

  // ---------- vários pagamentos por orçamento ----------
  async function adicionarPagamento(it, { valor, data, forma, pago }) {
    // "À vista" ainda não pago: os pagamentos avulsos passam a valer no lugar dele
    if (resumo(it, dados.parcelas).vista && !it.entrada_paga && Number(it.entrada) > 0) {
      const { error } = await supabase.from('reforma_itens').update({ entrada: 0, entrada_data: null }).eq('id', it.id)
      if (error) { app.avisar(erroMsg(error), 'erro'); return false }
    }
    const numero = dados.parcelas.filter((p) => p.item_id === it.id).reduce((m, p) => Math.max(m, p.numero), AVULSO) + 1
    const linha = { casal_id: app.casal.id, item_id: it.id, numero, valor, vencimento: data, pago, data_pagamento: pago ? data : null }
    let { error } = await supabase.from('reforma_parcelas').insert(forma ? { ...linha, pagamento: forma } : linha)
    const semForma = !!error && !!forma && semColunaForma(error)
    if (semForma) ({ error } = await supabase.from('reforma_parcelas').insert(linha))
    await carregar()
    if (error) { app.avisar(erroMsg(error), 'erro'); return false }
    if (semForma) app.avisar('Pagamento salvo, mas sem a forma: rode supabase/015_reforma_pagamentos_avulsos.sql no Supabase.', 'erro')
    else app.avisar('Pagamento adicionado')
    return true
  }
  async function mudarPagamento(p, upd) {
    const { error } = await supabase.from('reforma_parcelas').update(upd).eq('id', p.id)
    if (error) { app.avisar(erroForma(error), 'erro'); return false }
    await carregar()
    app.avisar('Salvo')
    return true
  }
  async function excluirPagamento(p) {
    const { error } = await supabase.from('reforma_parcelas').delete().eq('id', p.id)
    if (error) return app.avisar(erroMsg(error), 'erro')
    await carregar()
    app.avisar('Pagamento excluído')
  }
  // Não deixa os pagamentos passarem do valor total do orçamento
  const cabe = (it, novo, antigo = 0) => {
    const r = resumo(it, dados.parcelas)
    const max = r2(r.falta + antigo)
    if (novo <= max) return true
    app.avisar(`Só faltam ${brl(max)} neste orçamento. Se o serviço ficou mais caro, aumente antes o valor total.`, 'erro')
    return false
  }

  if (dados.carregando) return <div className="center"><div className="spinner" /></div>
  if (dados.semTabela)
    return <div className="pagina"><div className="aviso erro">A Reforma da casa ainda não foi instalada no banco. Rode o arquivo <b>supabase/013_reforma_casa.sql</b> no Supabase (SQL Editor) e recarregue a página.</div></div>
  if (dados.erro) return <div className="pagina"><div className="aviso erro">Erro ao carregar: {dados.erro}</div></div>

  const pct = tot.total ? Math.min(100, Math.round((tot.pago / tot.total) * 100)) : 0
  const ordem = Object.keys(CATS_REFORMA)
  const porForma = {}
  const somaForma = (forma, v) => { if (v > 0) { const k = forma || 'Sem forma informada'; porForma[k] = r2((porForma[k] || 0) + v) } }
  for (const it of ativos) {
    if (it.entrada_paga) somaForma(it.pagamento, Number(it.entrada))
    for (const p of dados.parcelas) if (p.item_id === it.id && p.pago) somaForma(p.pagamento || it.pagamento, Number(p.valor))
  }
  const exportar = () => baixarCSV('reforma-da-casa', ['Tipo', 'Fornecedor', 'Descrição', 'Valor total', 'Forma de pagamento', 'Condição', 'Pago', 'Falta', 'Situação', 'Observação'],
    lista.map((it) => { const r = resumo(it, dados.parcelas); return [CATS_REFORMA[it.categoria]?.nome, it.fornecedor, it.descricao, r.total, it.pagamento, condicao(it, r), r.pago, r.falta, SITUACOES[it.situacao]?.nome, it.observacao] }))
  const lista = [...dados.itens].sort((a, b) => (a.situacao === 'cancelado') - (b.situacao === 'cancelado') || ordem.indexOf(a.categoria) - ordem.indexOf(b.categoria))

  return (
    <div className="pagina">
      <div className="kpis">
        <div className="kpi roxo"><span>Total da reforma</span><b>{brl(tot.total)}</b><small>{ativos.length} orçamento(s), sem os cancelados</small></div>
        <div className="kpi verde"><span>Já pago</span><b>{brl(tot.pago)}</b><div className="barra"><i style={{ width: pct + '%', background: 'var(--verde)' }} /></div></div>
        <div className="kpi vermelho"><span>Falta pagar</span><b>{brl(tot.falta)}</b><small>{pct}% pago</small></div>
        <div className="kpi azul"><span>Próximo pagamento</span><b>{tot.prox ? brl(tot.prox.valor) : '—'}</b><small>{tot.prox ? `${tot.prox.data ? dataBR(tot.prox.data) : 'sem data'} · ${tot.prox.oque}` : 'nada em aberto'}</small></div>
      </div>

      <div className="entre">
        <p className="dica">Clique numa célula para mudar. Em “Pagamento”, abra o orçamento para adicionar quantos pagamentos quiser e ir atualizando.</p>
        <div className="acoes"><button className="btn" onClick={exportar} disabled={!lista.length}>Exportar (Excel/CSV)</button><button className="btn primario" onClick={() => setForm({})}>+ Novo orçamento</button></div>
      </div>

      {lista.length === 0 && (
        <div className="card">
          <p className="vazio">Nenhum orçamento ainda. Comece por um destes:</p>
          <div className="reforma-atalhos">
            {['deposito', 'pedreiro', 'vidro', 'calha'].map((c) => (
              <button key={c} className="btn" onClick={() => setForm({ categoria: c })}>{CATS_REFORMA[c].ic} {CATS_REFORMA[c].nome}</button>
            ))}
          </div>
        </div>
      )}

      {Object.keys(porForma).length > 0 && (
        <div className="totais"><span>Pago por forma:</span>{Object.entries(porForma).map(([k, v]) => <span key={k}>{k} <b>{brl(v)}</b></span>)}</div>
      )}

      {lista.length > 0 && (
        <section className="card planilha-card"><div className="planilha-scroll">
          <table className="planilha grade-app">
            <thead><tr><th>Tipo</th><th>Fornecedor</th><th className="num">Valor total</th><th>Forma de pagamento</th><th>Pagamento</th><th className="num">Pago</th><th className="num">Falta</th><th>Situação</th><th>Descrição</th><th /></tr></thead>
            <tbody>
              {lista.map((it) => {
                const r = resumo(it, dados.parcelas), vista = r.vista, ver = !!aberto[it.id]
                return (
                  <Fragment key={it.id}>
                    <tr className={it.situacao === 'cancelado' ? 'inativo' : ''}>
                      <td><CelLista rotulo="Tipo" valor={it.categoria} opcoes={Object.entries(CATS_REFORMA).map(([k, c]) => [k, `${c.ic} ${c.nome}`])} salvar={(categoria) => gravar(it, { categoria })} /></td>
                      <td className="col-forn"><CelTexto rotulo="Fornecedor" valor={it.fornecedor} salvar={(v) => gravar(it, { fornecedor: v || null })} /></td>
                      <td className="num">{!it.num_parcelas ? <CelValor rotulo="Valor total" min={0} valor={it.valor_total} salvar={(v) => mudarTotal(it, v)} /> : <b title="Tem parcelas: mude no lápis">{brl(r.total)}</b>}</td>
                      <td><CelLista rotulo="Forma de pagamento" valor={it.pagamento} opcoes={opcoesForma(it.pagamento)} salvar={(v) => gravar(it, { pagamento: v || null })} /></td>
                      <td className="nowrap">{vista && <label className="check"><input type="checkbox" aria-label="Pago à vista" checked={!!it.entrada_paga} disabled={!r.total} onChange={() => pagarAVista(it)} /> {it.entrada_paga ? `Pago${it.entrada_data ? ' em ' + dataBR(it.entrada_data) : ''}` : 'À vista, a pagar'}</label>}
                        {(!vista || !it.entrada_paga) && <button className="link" aria-expanded={ver} onClick={() => setAberto({ ...aberto, [it.id]: !ver })}>{ver ? '▾' : '▸'} {vista ? 'Pagar aos poucos' : condicao(it, r)}</button>}</td>
                      <td className="num txt-verde">{brl(r.pago)}</td>
                      <td className={'num ' + (r.falta > 0 ? 'txt-vermelho' : '')}>{brl(r.falta)}</td>
                      <td><CelLista rotulo="Situação" className={'cel-st ' + (SITUACOES[it.situacao]?.cls || '')} valor={it.situacao} opcoes={Object.entries(SITUACOES).map(([k, x]) => [k, x.nome])} salvar={(situacao) => gravar(it, { situacao })} /></td>
                      <td className="col-obs"><CelTexto rotulo="Descrição" valor={it.descricao} salvar={(v) => gravar(it, { descricao: v || null })} /></td>
                      <td><Acoes editar={() => setForm(it)} excluir={() => setForm({ ...it, _x: true })} /></td>
                    </tr>
                    {ver && !(vista && it.entrada_paga) && <tr className="detalhe"><td colSpan={10}>
                      <div className="reforma-pags">
                        {(!vista || r.avulsos.length > 0) && <table className="planilha grade-app interna">
                          <thead><tr><th>Pagamento</th><th>Data</th><th className="num">Valor</th><th>Forma</th><th>Situação</th><th /></tr></thead>
                          <tbody>
                            {!vista && Number(it.entrada) > 0 && (
                              <tr>
                                <td>Entrada</td>
                                <td><CelData vazio rotulo="Data da entrada" valor={it.entrada_data} salvar={(v) => gravar(it, { entrada_data: v })} /></td>
                                <td className="num"><CelValor rotulo="Valor da entrada" min={0.01} valor={it.entrada} salvar={(v) => cabe(it, v, it.entrada_paga ? Number(it.entrada) : 0) && gravar(it, { entrada: v })} /></td>
                                <td>{it.pagamento || '—'}</td>
                                <td><BotaoPago data={it.entrada_data} pago={it.entrada_paga} marcar={() => marcarEntrada(it)} /></td>
                                <td />
                              </tr>
                            )}
                            {r.ps.map((pa) => (
                              <tr key={pa.id}>
                                <td>Parcela {pa.numero}/{it.num_parcelas}</td><td>{pa.vencimento ? dataBR(pa.vencimento) : '—'}</td><td className="num">{brl(pa.valor)}</td><td>{pa.pagamento || it.pagamento || '—'}</td>
                                <td><BotaoPago data={pa.vencimento} pago={pa.pago} marcar={() => marcarParcela(pa)} /></td><td />
                              </tr>
                            ))}
                            {r.avulsos.map((pa, i) => (
                              <tr key={pa.id}>
                                <td>Pagamento {i + 1}</td>
                                <td><CelData rotulo={`Data do pagamento ${i + 1}`} valor={dataPag(pa)} salvar={(v) => mudarPagamento(pa, { vencimento: v, ...(pa.pago ? { data_pagamento: v } : {}) })} /></td>
                                <td className="num"><CelValor rotulo={`Valor do pagamento ${i + 1}`} min={0.01} valor={pa.valor} salvar={(v) => cabe(it, v, pa.pago ? Number(pa.valor) : 0) && mudarPagamento(pa, { valor: v })} /></td>
                                <td><CelLista rotulo={`Forma do pagamento ${i + 1}`} valor={pa.pagamento} opcoes={opcoesForma(pa.pagamento)} salvar={(v) => mudarPagamento(pa, { pagamento: v || null })} /></td>
                                <td><BotaoPago data={pa.vencimento} pago={pa.pago} marcar={() => marcarParcela(pa)} /></td>
                                <td><BotaoExcluir nome={`pagamento ${i + 1}`} excluir={() => excluirPagamento(pa)} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>}
                        {r.falta > 0
                          ? <NovoPagamento forma={it.pagamento} falta={r.falta} salvar={(novo) => cabe(it, novo.valor) && adicionarPagamento(it, novo)} />
                          : <p className="dica">Tudo pago. Para lançar mais um pagamento, aumente o valor total.</p>}
                      </div>
                    </td></tr>}
                  </Fragment>
                )
              })}
            </tbody>
            <tfoot><tr><td colSpan={2}>Valor total da reforma</td><td className="num">{brl(tot.total)}</td><td colSpan={2} /><td className="num txt-verde">{brl(tot.pago)}</td><td className="num txt-vermelho">{brl(tot.falta)}</td><td colSpan={3} /></tr></tfoot>
          </table>
        </div></section>
      )}

      {form && <FormReforma item={form} parcelas={dados.parcelas} fechar={() => setForm(null)} recarregar={carregar} />}
    </div>
  )
}

const condicao = (it, r) => (r.vista ? 'À vista' : [Number(it.entrada) > 0 && 'Entrada', it.num_parcelas > 0 && `${it.num_parcelas}× ${brl(it.valor_parcela)}`, r.avulsos.length > 0 && `${r.avulsos.length} pagamento${r.avulsos.length > 1 ? 's' : ''}`].filter(Boolean).join(' + '))

function BotaoPago({ data, pago, marcar }) {
  const atrasada = !pago && data && data < hojeISO()
  return <button type="button" className={'badge ' + (pago ? 'st-concluido' : atrasada ? 'st-atrasado' : 'st-pendente')} title="Clique para marcar ou desmarcar como pago" onClick={marcar}>{pago ? 'Pago' : atrasada ? 'Atrasado' : 'A pagar'}</button>
}

function BotaoExcluir({ nome, excluir }) {
  const [confirma, setConfirma] = useState(false)
  if (!confirma) return <button type="button" className="link" aria-label={`Excluir ${nome}`} onClick={() => setConfirma(true)}>Excluir</button>
  return <span className="nowrap">Excluir? <button type="button" className="link" onClick={excluir}>Sim</button> <button type="button" className="link" onClick={() => setConfirma(false)}>Não</button></span>
}

function NovoPagamento({ forma, falta, salvar }) {
  const vazio = { valor: '', data: hojeISO(), forma: forma || '', pago: true }
  const [f, setF] = useState(vazio)
  const [erro, setErro] = useState(null)
  const [salvando, setSalvando] = useState(false)
  async function enviar(e) {
    e.preventDefault()
    const valor = lerValor(f.valor)
    if (!valor || valor <= 0) return setErro('Informe o valor do pagamento.')
    if (!dataValida(f.data)) return setErro('Informe a data do pagamento.')
    setErro(null); setSalvando(true)
    const ok = await salvar({ ...f, valor })
    setSalvando(false)
    if (ok) setF({ ...vazio, forma: f.forma })
  }
  return (
    <form className="novo-pag" onSubmit={enviar}>
      <label>Valor<input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder={`falta ${brl(falta)}`} /></label>
      <label>Data<input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
      <label>Forma<select value={f.forma} onChange={(e) => setF({ ...f, forma: e.target.value })}>{opcoesForma(f.forma).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
      <label className="check"><input type="checkbox" checked={f.pago} onChange={(e) => setF({ ...f, pago: e.target.checked })} /> Já pago</label>
      <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : '+ Adicionar pagamento'}</button>
      {erro && <span className="txt-vermelho">{erro}</span>}
    </form>
  )
}

function FormReforma({ item, parcelas, fechar, recarregar }) {
  const app = useApp()
  const ed = item.id ? item : null
  const txt = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','))
  const [f, setF] = useState({
    categoria: item.categoria || 'deposito', fornecedor: ed?.fornecedor || '', descricao: ed?.descricao || '',
    valor_total: txt(ed?.valor_total), entrada: txt(ed?.entrada), entrada_data: ed?.entrada_data || '', entrada_paga: ed?.entrada_paga || false,
    num_parcelas: ed ? String(ed.num_parcelas || '') : '', valor_parcela: txt(ed?.valor_parcela), primeiro_vencimento: ed?.primeiro_vencimento || '',
    situacao: ed?.situacao || 'orcando', observacao: ed?.observacao || '',
    pagamento: ed?.pagamento || '',
  })
  const [parcManual, setParcManual] = useState(false)
  const [erro, setErro] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [confirma, setConfirma] = useState(!!item._x)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const n = Math.max(0, Math.floor(num(f.num_parcelas)))
  const somaAvulsos = ed ? parcelas.filter((p) => p.item_id === ed.id && ehAvulso(p)).reduce((s, p) => s + Number(p.valor), 0) : 0
  const restante = Math.max(0, num(f.valor_total) - num(f.entrada) - somaAvulsos)
  const parcAuto = n ? r2(restante / n) : 0
  const vParc = parcManual ? num(f.valor_parcela) : parcAuto
  const somaPlano = r2(num(f.entrada) + somaAvulsos + vParc * n)
  const pagasExist = ed ? parcelas.filter((p) => p.item_id === ed.id && p.pago && !ehAvulso(p)) : []

  async function salvar(e) {
    e.preventDefault()
    setErro(null)
    const dados = {
      categoria: f.categoria, fornecedor: f.fornecedor.trim() || null, descricao: f.descricao.trim() || null,
      valor_total: num(f.valor_total), entrada: num(f.entrada), entrada_data: f.entrada_data || null, entrada_paga: f.entrada_paga,
      num_parcelas: n, valor_parcela: vParc, primeiro_vencimento: f.primeiro_vencimento || null,
      situacao: f.situacao, observacao: f.observacao.trim() || null,
      // só manda quando mudou (assim o resto salva mesmo antes de atualizar o banco)
      ...(f.pagamento !== (ed?.pagamento || '') ? { pagamento: f.pagamento || null } : {}),
    }
    if (!dados.valor_total && !dados.descricao) return setErro('Informe pelo menos o valor total ou a descrição do orçamento.')
    if (dados.entrada > dados.valor_total && dados.valor_total) return setErro('A entrada não pode ser maior que o valor total.')
    if (somaAvulsos && r2(dados.entrada + somaAvulsos) > dados.valor_total) return setErro(`Este orçamento já tem ${brl(somaAvulsos)} em pagamentos cadastrados. Entrada + pagamentos não pode passar do valor total.`)
    if (n > 120) return setErro('No máximo 120 parcelas.')
    const maxPaga = pagasExist.reduce((m, p) => Math.max(m, p.numero), 0)
    if (n < maxPaga) return setErro(`A parcela ${maxPaga} já está paga. O número de parcelas não pode ser menor que ${maxPaga}.`)
    setSalvando(true)
    try {
      let id = ed?.id
      if (ed) {
        const { error } = await supabase.from('reforma_itens').update(dados).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('reforma_itens').insert({ ...dados, casal_id: app.casal.id }).select('id').single()
        if (error) throw error
        id = data.id
      }
      // Refaz as parcelas que ainda não foram pagas; as pagas ficam como estão
      const pagasNum = new Set(pagasExist.map((p) => p.numero))
      const del = await supabase.from('reforma_parcelas').delete().eq('item_id', id).eq('pago', false).lt('numero', AVULSO)
      if (del.error) throw del.error
      const novas = []
      for (let i = 1; i <= n; i++) {
        if (pagasNum.has(i)) continue
        novas.push({ casal_id: app.casal.id, item_id: id, numero: i, valor: vParc, vencimento: addMesesData(dados.primeiro_vencimento, i - 1) })
      }
      const extras = pagasExist.filter((p) => p.numero > n)
      if (extras.length) throw new Error('Há parcelas pagas acima do novo número de parcelas.')
      if (novas.length) {
        const { error } = await supabase.from('reforma_parcelas').insert(novas)
        if (error) throw error
      }
      await recarregar(); app.avisar('Orçamento salvo'); fechar()
    } catch (e2) {
      setErro(erroForma(e2))
    } finally { setSalvando(false) }
  }
  async function excluir() {
    const { error } = await supabase.from('reforma_itens').delete().eq('id', ed.id)
    if (error) return setErro(erroMsg(error))
    await recarregar(); app.avisar('Orçamento excluído'); fechar()
  }

  return (
    <Modal titulo={ed ? 'Editar orçamento' : 'Novo orçamento'} fechar={fechar} largo>
      <form className="form" onSubmit={salvar}>
        <div className="linha2">
          <label>Tipo<select value={f.categoria} onChange={set('categoria')}>{Object.entries(CATS_REFORMA).map(([k, c]) => <option key={k} value={k}>{c.ic} {c.nome}</option>)}</select></label>
          <label>Situação<select value={f.situacao} onChange={set('situacao')}>{Object.entries(SITUACOES).map(([k, s]) => <option key={k} value={k}>{s.nome}</option>)}</select></label>
        </div>
        <label>Fornecedor / profissional<input value={f.fornecedor} onChange={set('fornecedor')} placeholder={f.categoria === 'pedreiro' ? 'Nome do pedreiro' : f.categoria === 'deposito' ? 'Nome do depósito' : 'Nome da empresa'} autoFocus={!ed} /></label>
        <label>Descrição do orçamento<textarea rows={3} value={f.descricao} onChange={set('descricao')} placeholder={f.categoria === 'deposito' ? 'Ex.: 40 sacos de cimento, 3 m³ de areia, 2.000 tijolos…' : f.categoria === 'vidro' ? 'Ex.: 2 janelas de correr 1,20 × 1,00 e porta de vidro da sala' : f.categoria === 'calha' ? 'Ex.: 18 m de calha + rufo da parede dos fundos' : 'O que está incluso no serviço'} /></label>

        <div className="linha2">
          <label>Valor total<input inputMode="decimal" value={f.valor_total} onChange={set('valor_total')} placeholder="0,00" /></label>
          <label>Entrada<input inputMode="decimal" value={f.entrada} onChange={set('entrada')} placeholder="0,00" /></label>
        </div>
        <label>Forma de pagamento<select value={f.pagamento} onChange={set('pagamento')}>{opcoesForma(f.pagamento).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
        <div className="linha2">
          <label>Data da entrada<input type="date" value={f.entrada_data} onChange={set('entrada_data')} /></label>
          <label className="check" style={{ alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" checked={f.entrada_paga} onChange={set('entrada_paga')} /> Entrada já paga</label>
        </div>
        <div className="linha2">
          <label>Número de parcelas<input inputMode="numeric" value={f.num_parcelas} onChange={set('num_parcelas')} placeholder="0 = à vista" /></label>
          <label>1º vencimento<input type="date" value={f.primeiro_vencimento} onChange={set('primeiro_vencimento')} /></label>
        </div>
        {n > 0 && (
          <label>Valor de cada parcela
            <input inputMode="decimal" value={parcManual ? f.valor_parcela : txt(parcAuto.toFixed(2))} onChange={(e) => { setParcManual(true); setF({ ...f, valor_parcela: e.target.value }) }} />
            <span className="dica">{parcManual ? <>Valor digitado. <button type="button" className="link" onClick={() => setParcManual(false)}>Calcular automático</button></> : `(total − entrada${somaAvulsos ? ' − pagamentos' : ''}) ÷ ${n} = ${brl(parcAuto)}`}</span>
          </label>
        )}
        {n > 0 && Math.abs(somaPlano - num(f.valor_total)) > 0.05 && (
          <div className="aviso erro">Entrada + {somaAvulsos ? 'pagamentos + ' : ''}parcelas = {brl(somaPlano)}, diferente do valor total ({brl(num(f.valor_total))}). Se tem juros, está certo; se não, confira os valores.</div>
        )}
        {pagasExist.length > 0 && <p className="dica">{pagasExist.length} parcela(s) já paga(s) ficam como estão; as outras são refeitas ao salvar.</p>}
        <label>Observação<textarea rows={2} value={f.observacao} onChange={set('observacao')} placeholder="Prazo de entrega, garantia, telefone…" /></label>

        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes">
          {ed && !confirma && <button type="button" className="btn perigo" onClick={() => setConfirma(true)}>Excluir</button>}
          <span className="flex1" /><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
        {confirma && (
          <div className="confirma">
            <p>Excluir este orçamento e todos os pagamentos dele? Não dá para desfazer.</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" onClick={excluir}>Excluir</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}
