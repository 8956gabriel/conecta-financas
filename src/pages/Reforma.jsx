import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../store'
import { supabase, erroMsg } from '../supabase'
import { brl, dataBR, hojeISO, num } from '../lib'
import Modal from '../components/Modal'
import Acoes from '../components/Acoes'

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
const r2 = (v) => Math.round(v * 100) / 100

// Quanto já foi pago e quanto falta de um orçamento
function resumo(it, parcelas) {
  const ps = parcelas.filter((p) => p.item_id === it.id).sort((a, b) => a.numero - b.numero)
  const pagoParc = ps.filter((p) => p.pago).reduce((s, p) => s + Number(p.valor), 0)
  const pago = pagoParc + (it.entrada_paga ? Number(it.entrada) : 0)
  const total = Number(it.valor_total)
  const prox = ps.find((p) => !p.pago)
  return { ps, pago: r2(pago), falta: r2(Math.max(0, total - pago)), total, prox, pagas: ps.filter((p) => p.pago).length }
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
      if (r.prox) venc.push({ data: r.prox.vencimento, valor: Number(r.prox.valor), oque: `Parcela ${r.prox.numero}/${it.num_parcelas} · ${it.fornecedor || CATS_REFORMA[it.categoria]?.nome}` })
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

  if (dados.carregando) return <div className="center"><div className="spinner" /></div>
  if (dados.semTabela)
    return <div className="pagina"><div className="aviso erro">A Reforma da casa ainda não foi instalada no banco. Rode o arquivo <b>supabase/012_reforma_casa.sql</b> no Supabase (SQL Editor) e recarregue a página.</div></div>
  if (dados.erro) return <div className="pagina"><div className="aviso erro">Erro ao carregar: {dados.erro}</div></div>

  const pct = tot.total ? Math.min(100, Math.round((tot.pago / tot.total) * 100)) : 0
  const ordem = Object.keys(CATS_REFORMA)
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
        <p className="dica">Cada orçamento tem o valor total, a entrada e as parcelas. Toque numa parcela para marcar como paga.</p>
        <button className="btn primario" onClick={() => setForm({})}>+ Novo orçamento</button>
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

      <div className="grade">
        {lista.map((it) => {
          const c = CATS_REFORMA[it.categoria] || CATS_REFORMA.outro
          const r = resumo(it, dados.parcelas)
          const p = r.total ? Math.min(100, Math.round((r.pago / r.total) * 100)) : 0
          const ver = aberto[it.id] ?? r.ps.length <= 6
          return (
            <div key={it.id} className={'card reforma-card' + (it.situacao === 'cancelado' ? ' inativo' : '')}>
              <div className="entre">
                <div className="reforma-tit">
                  <span className="cat-ic" style={{ background: c.cor + '26', color: c.cor }}>{c.ic}</span>
                  <div><b>{c.nome}</b><small>{it.fornecedor || 'Fornecedor não informado'}</small></div>
                </div>
                <Acoes editar={() => setForm(it)} excluir={() => setForm({ ...it, _x: true })} />
              </div>
              <span className={'badge ' + (SITUACOES[it.situacao]?.cls || '')}>{SITUACOES[it.situacao]?.nome || it.situacao}</span>
              {it.descricao && <p className="reforma-desc">{it.descricao}</p>}

              <div className="reforma-nums">
                <div><small>Valor total</small><b>{brl(r.total)}</b></div>
                <div><small>Entrada</small><b>{brl(it.entrada)}</b></div>
                <div><small>Parcelas</small><b>{it.num_parcelas ? `${it.num_parcelas}× ${brl(it.valor_parcela)}` : '—'}</b></div>
              </div>
              <div className="barra"><i style={{ width: p + '%', background: c.cor }} /></div>
              <div className="entre reforma-pago"><small>Pago {brl(r.pago)} ({p}%)</small><small>Falta <b>{brl(r.falta)}</b></small></div>

              <ul className="reforma-parcelas">
                {Number(it.entrada) > 0 && (
                  <li onClick={() => marcarEntrada(it)}>
                    <span>Entrada{it.entrada_data ? ` · ${dataBR(it.entrada_data)}` : ''}</span>
                    <b>{brl(it.entrada)}</b>
                    <span className={'badge ' + (it.entrada_paga ? 'st-concluido' : it.entrada_data && it.entrada_data < hojeISO() ? 'st-atrasado' : 'st-pendente')}>{it.entrada_paga ? 'Paga' : it.entrada_data && it.entrada_data < hojeISO() ? 'Atrasada' : 'A pagar'}</span>
                  </li>
                )}
                {ver && r.ps.map((pa) => (
                  <li key={pa.id} onClick={() => marcarParcela(pa)}>
                    <span>Parcela {pa.numero}/{it.num_parcelas}{pa.vencimento ? ` · ${dataBR(pa.vencimento)}` : ''}</span>
                    <b>{brl(pa.valor)}</b>
                    <span className={'badge ' + (pa.pago ? 'st-concluido' : pa.vencimento && pa.vencimento < hojeISO() ? 'st-atrasado' : 'st-pendente')}>{pa.pago ? 'Paga' : pa.vencimento && pa.vencimento < hojeISO() ? 'Atrasada' : 'A pagar'}</span>
                  </li>
                ))}
              </ul>
              {r.ps.length > 6 && <button className="link" onClick={() => setAberto({ ...aberto, [it.id]: !ver })}>{ver ? 'Esconder parcelas' : `Ver as ${r.ps.length} parcelas (${r.pagas} pagas)`}</button>}
              {it.observacao && <p className="dica" style={{ marginTop: 8 }}>📝 {it.observacao}</p>}
            </div>
          )
        })}
      </div>

      {form && <FormReforma item={form} parcelas={dados.parcelas} fechar={() => setForm(null)} recarregar={carregar} />}
    </div>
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
  })
  const [parcManual, setParcManual] = useState(false)
  const [erro, setErro] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [confirma, setConfirma] = useState(!!item._x)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const n = Math.max(0, Math.floor(num(f.num_parcelas)))
  const restante = Math.max(0, num(f.valor_total) - num(f.entrada))
  const parcAuto = n ? r2(restante / n) : 0
  const vParc = parcManual ? num(f.valor_parcela) : parcAuto
  const somaPlano = r2(num(f.entrada) + vParc * n)
  const pagasExist = ed ? parcelas.filter((p) => p.item_id === ed.id && p.pago) : []

  async function salvar(e) {
    e.preventDefault()
    setErro(null)
    const dados = {
      categoria: f.categoria, fornecedor: f.fornecedor.trim() || null, descricao: f.descricao.trim() || null,
      valor_total: num(f.valor_total), entrada: num(f.entrada), entrada_data: f.entrada_data || null, entrada_paga: f.entrada_paga,
      num_parcelas: n, valor_parcela: vParc, primeiro_vencimento: f.primeiro_vencimento || null,
      situacao: f.situacao, observacao: f.observacao.trim() || null,
    }
    if (!dados.valor_total && !dados.descricao) return setErro('Informe pelo menos o valor total ou a descrição do orçamento.')
    if (dados.entrada > dados.valor_total && dados.valor_total) return setErro('A entrada não pode ser maior que o valor total.')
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
      const del = await supabase.from('reforma_parcelas').delete().eq('item_id', id).eq('pago', false)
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
      setErro(erroMsg(e2))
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
            <span className="dica">{parcManual ? <>Valor digitado. <button type="button" className="link" onClick={() => setParcManual(false)}>Calcular automático</button></> : `(total − entrada) ÷ ${n} = ${brl(parcAuto)}`}</span>
          </label>
        )}
        {n > 0 && Math.abs(somaPlano - num(f.valor_total)) > 0.05 && (
          <div className="aviso erro">Entrada + parcelas = {brl(somaPlano)}, diferente do valor total ({brl(num(f.valor_total))}). Se tem juros, está certo; se não, confira os valores.</div>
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
            <p>Excluir este orçamento e todas as parcelas dele? Não dá para desfazer.</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" onClick={excluir}>Excluir</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}
