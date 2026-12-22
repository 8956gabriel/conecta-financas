import { useMemo, useState } from 'react'
import { useApp } from '../store'
import { supabase, erroMsg } from '../supabase'
import { atrasado, brl, dataBR, hojeISO, mesISO, statusLabel } from '../lib'
import { SeletorMes } from './Dashboard'
import NovoLancamento from '../components/NovoLancamento'
import Acoes from '../components/Acoes'
import { baixarCSV, CelData, CelLista, CelTexto, CelValor, dataCSV, dataValida, gravarCampo, lerValor, opcoesCategoria, opcoesMembro } from '../components/Celulas'

export default function Lancamentos({ abrirNovo }) {
  const app = useApp()
  const [mes, setMes] = useState(mesISO())
  const [tipo, setTipo] = useState('todos')
  const [status, setStatus] = useState('todos')
  const [categoria, setCategoria] = useState('')
  const [forma, setForma] = useState('todas')
  const [busca, setBusca] = useState('')
  const [editar, setEditar] = useState(null)

  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase()
    return app.lancamentos
      .filter(app.filtra)
      .filter((l) => l.data.startsWith(mes))
      .filter((l) => tipo === 'todos' || l.tipo === tipo)
      .filter((l) => status === 'todos' || (status === 'atrasado' ? atrasado(l) : l.status === status))
      .filter((l) => !categoria || l.categoria_id === categoria)
      .filter((l) => forma === 'todas' || (forma === 'cartao' ? !!l.cartao_id : !l.cartao_id))
      .filter((l) => !b || l.descricao.toLowerCase().includes(b))
      .sort((a, b2) => a.data.localeCompare(b2.data) || a.created_at.localeCompare(b2.created_at))
  }, [app.lancamentos, app.filtra, mes, tipo, status, categoria, forma, busca])

  const soma = (t) => lista.filter((l) => l.tipo === t).reduce((s, l) => s + Number(l.valor), 0)

  const gravar = (l, dados) => gravarCampo(app, supabase, erroMsg, 'lancamentos', l.id, dados)
  const exportar = () => baixarCSV('lancamentos-' + mes,
    ['Data', 'Tipo', 'Descrição', 'Parcela', 'Categoria', 'Responsável', 'Conta / cartão', 'Situação', 'Observação', 'Receita', 'Despesa'],
    lista.map((l) => [dataCSV(l.data), l.tipo === 'receita' ? 'Receita' : 'Despesa', l.descricao, l.parcela_total > 1 ? `${l.parcela_num} de ${l.parcela_total}` : '',
      app.cat(l.categoria_id)?.nome, app.nomeMembro(l.user_id), l.cartao_id ? app.cartao(l.cartao_id)?.nome : app.conta(l.conta_id)?.nome,
      statusLabel(l.status, l.tipo), l.observacao, l.tipo === 'receita' ? Number(l.valor) : '', l.tipo === 'despesa' ? Number(l.valor) : '']))

  const limpar = () => { setTipo('todos'); setStatus('todos'); setCategoria(''); setForma('todas'); setBusca('') }
  const temFiltro = tipo !== 'todos' || status !== 'todos' || categoria || forma !== 'todas' || busca

  return (
    <div className="pagina">
      <SeletorMes mes={mes} setMes={setMes} />

      <div className="filtros card">
        <input placeholder="Buscar descrição…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="todos">Receitas e despesas</option>
          <option value="receita">Só receitas</option>
          <option value="despesa">Só despesas</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="agendado">Agendado</option>
          <option value="concluido">Pago / Recebido</option>
          <option value="atrasado">Atrasado</option>
        </select>
        <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {app.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
        </select>
        <select value={forma} onChange={(e) => setForma(e.target.value)}>
          <option value="todas">Conta e cartão</option>
          <option value="conta">Só conta</option>
          <option value="cartao">Só cartão</option>
        </select>
        {temFiltro && <button className="link" onClick={limpar}>Limpar filtros</button>}
      </div>

      <div className="totais">
        <span>Receitas <b className="txt-verde">{brl(soma('receita'))}</b></span>
        <span>Despesas <b className="txt-vermelho">{brl(soma('despesa'))}</b></span>
        <span>Saldo <b>{brl(soma('receita') - soma('despesa'))}</b></span>
      </div>

      <div className="entre barra-planilha">
        <p className="dica">Clique em qualquer célula para mudar. Enter salva e desce; Esc cancela.</p>
        <div className="acoes">
          <button className="btn" onClick={exportar} disabled={!lista.length}>Exportar (Excel/CSV)</button>
          <button className="btn" onClick={() => abrirNovo('despesa')}>+ Cartão, parcelado ou fixo</button>
        </div>
      </div>

      <section className="card planilha-card">
        <div className="planilha-scroll">
          <table className="planilha grade-app">
            <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Categoria</th><th>Responsável</th><th>Conta / cartão</th><th>Situação</th><th className="num">Valor</th><th>Observação</th><th /></tr></thead>
            <tbody>
              <LinhaNova mes={mes} />
              {lista.length === 0 && <tr><td colSpan={10} className="vazio">Nenhum lançamento {temFiltro ? 'com esses filtros' : 'neste mês'}.</td></tr>}
              {lista.map((l) => {
                const atr = atrasado(l), noCartao = !!l.cartao_id
                const contas = app.contas.filter((c) => c.ativo || c.id === l.conta_id).map((c) => [c.id, c.nome])
                return (
                  <tr key={l.id}>
                    <td>{noCartao ? <span className="fixo nowrap" title="Vencimento da fatura: mude em Editar">{dataBR(l.data)}</span> : <CelData rotulo="Data" valor={l.data} salvar={(data) => gravar(l, { data })} />}</td>
                    <td>{noCartao || l.compra_id ? <span className="fixo txt-vermelho">Despesa</span>
                      : <CelLista rotulo="Tipo" className={l.tipo === 'receita' ? 'txt-verde' : 'txt-vermelho'} valor={l.tipo} opcoes={TIPOS} salvar={(t) => gravar(l, { tipo: t, categoria_id: null })} />}</td>
                    <td className="col-desc"><div className="com-parcela"><CelTexto rotulo="Descrição" obrigatorio valor={l.descricao} salvar={(descricao) => gravar(l, { descricao })} />{l.parcela_total > 1 && <small>{l.parcela_num}/{l.parcela_total}</small>}</div></td>
                    <td><CelLista rotulo="Categoria" valor={l.categoria_id} opcoes={opcoesCategoria(app, l.tipo)} salvar={(c) => gravar(l, { categoria_id: c || null })} /></td>
                    <td><CelLista rotulo="Responsável" valor={l.user_id} opcoes={opcoesMembro(app)} salvar={(user_id) => gravar(l, { user_id })} /></td>
                    <td>{noCartao ? <span className="fixo nowrap">💳 {app.cartao(l.cartao_id)?.nome}</span>
                      : <CelLista rotulo="Conta" valor={l.conta_id} opcoes={[['', 'Sem conta'], ...contas]} salvar={(c) => gravar(l, { conta_id: c || null })} />}</td>
                    <td>{noCartao ? <span className={'badge ' + (l.status === 'concluido' ? 'st-concluido' : 'st-fatura')}>{l.status === 'concluido' ? 'Pago' : 'Na fatura'}</span>
                      : <CelLista rotulo="Situação" className={'cel-st ' + (atr ? 'st-atrasado' : 'st-' + l.status)} valor={l.status}
                        opcoes={situacoes(l.tipo, atr && l.status)} salvar={(status) => gravar(l, { status })} />}</td>
                    <td className="num"><CelValor rotulo="Valor" min={0.01} className={l.tipo === 'receita' ? 'txt-verde' : 'txt-vermelho'} valor={l.valor} salvar={(valor) => gravar(l, { valor })} /></td>
                    <td className="col-obs"><CelTexto rotulo="Observação" valor={l.observacao} salvar={(o) => gravar(l, { observacao: o || null })} /></td>
                    <td><Acoes editar={() => setEditar(l)} excluir={() => setEditar({ ...l, _x: true })} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      {editar && <NovoLancamento editar={editar} fechar={() => setEditar(null)} />}
    </div>
  )
}

const TIPOS = [['despesa', 'Despesa'], ['receita', 'Receita']]
const situacoes = (tipo, atrasada) => ['pendente', 'agendado', 'concluido'].map((k) => [k, k === atrasada ? 'Atrasado' : statusLabel(k, tipo)])

// Primeira linha da tabela: lança direto, sem abrir janela
function LinhaNova({ mes }) {
  const app = useApp()
  const padrao = () => (mes === mesISO() ? hojeISO() : mes + '-01')
  const vazio = () => ({ data: padrao(), tipo: 'despesa', descricao: '', categoria_id: '', valor: '', observacao: '', status: 'pendente',
    user_id: app.visao !== 'casal' ? app.visao : app.uid, conta_id: app.contas.find((c) => c.ativo)?.id || '' })
  const [f, setF] = useState(vazio)
  const [chave, setChave] = useState(mes + app.visao)
  const [salvando, setSalvando] = useState(false)
  if (chave !== mes + app.visao) { setChave(mes + app.visao); setF({ ...f, data: padrao(), user_id: vazio().user_id }) }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value, ...(k === 'tipo' ? { categoria_id: '' } : {}) })

  async function adicionar() {
    if (salvando) return
    const valor = lerValor(f.valor)
    if (!f.descricao.trim()) return app.avisar('Informe a descrição.', 'erro')
    if (!(valor > 0)) return app.avisar('Informe um valor maior que zero.', 'erro')
    if (!dataValida(f.data)) return app.avisar('Confira a data.', 'erro')
    setSalvando(true)
    const { error } = await supabase.from('lancamentos').insert({
      ...f, casal_id: app.casal.id, descricao: f.descricao.trim(), valor, categoria_id: f.categoria_id || null, conta_id: f.conta_id || null, observacao: f.observacao.trim() || null,
    })
    if (!error) { await app.carregar(); setF({ ...f, descricao: '', valor: '', observacao: '' }) }
    setSalvando(false)
    app.avisar(error ? erroMsg(error) : 'Lançamento salvo', error ? 'erro' : 'ok')
  }
  const lista = (k, ops, rotulo) => <select className="cel" aria-label={rotulo} value={f[k]} onChange={set(k)}>{ops.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
  return (
    <tr className="linha-nova" onKeyDown={(e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); adicionar() } }}>
      <td><input type="date" className="cel cel-data" aria-label="Nova data" value={f.data} onChange={set('data')} /></td>
      <td>{lista('tipo', TIPOS, 'Novo tipo')}</td>
      <td className="col-desc"><input className="cel" aria-label="Nova descrição" placeholder="Novo lançamento…" value={f.descricao} onChange={set('descricao')} /></td>
      <td>{lista('categoria_id', opcoesCategoria(app, f.tipo), 'Nova categoria')}</td>
      <td>{lista('user_id', opcoesMembro(app), 'Novo responsável')}</td>
      <td>{lista('conta_id', [['', 'Sem conta'], ...app.contas.filter((c) => c.ativo).map((c) => [c.id, c.nome])], 'Nova conta')}</td>
      <td>{lista('status', situacoes(f.tipo), 'Nova situação')}</td>
      <td className="num"><input className="cel cel-num" aria-label="Novo valor" inputMode="decimal" placeholder="0,00" value={f.valor} onChange={set('valor')} /></td>
      <td className="col-obs"><input className="cel" aria-label="Nova observação" placeholder="—" value={f.observacao} onChange={set('observacao')} /></td>
      <td><button className="btn primario" disabled={salvando} onClick={adicionar}>Adicionar</button></td>
    </tr>
  )
}
