import { useState } from 'react'
import { useApp, mediaDespesasMensal } from '../store'
import { supabase, erroMsg } from '../supabase'
import { brl, CORES, dataBR, hojeISO, num } from '../lib'
import Modal from '../components/Modal'
import Acoes from '../components/Acoes'
import { baixarCSV, CelData, CelTexto, CelValor, dataCSV, gravarCampo } from '../components/Celulas'

export const MODELOS_META = [
  { icone: '✈️', nome: 'Viagem', cor: '#0ea5e9' },
  { icone: '🚗', nome: 'Trocar de carro', cor: '#f97316' },
  { icone: '🛠️', nome: 'Reforma da casa', cor: '#eab308' },
  { icone: '🏡', nome: 'Casa própria', cor: '#10b981' },
  { icone: '🎓', nome: 'Estudos', cor: '#8b5cf6' },
  { icone: '💍', nome: 'Casamento', cor: '#ec4899' },
  { icone: '👶', nome: 'Filhos', cor: '#14b8a6' },
  { icone: '📱', nome: 'Eletrônicos', cor: '#3b82f6' },
  { icone: '🎯', nome: '', cor: '#6366f1' },
]
const ICONES = ['🎯', '✈️', '🚗', '🛠️', '🏡', '🎓', '💍', '👶', '📱', '🏖️', '🐶', '💻', '🎁', '💰', '🛟', '🏍️']

const NOME_TIPO = { reserva: 'Reserva', economia: 'Economia', meta: 'Meta' }

function mesesAte(prazo) {
  if (!prazo) return null
  const hoje = new Date(), p = new Date(prazo + 'T12:00')
  return Math.max(1, (p.getFullYear() - hoje.getFullYear()) * 12 + p.getMonth() - hoje.getMonth())
}

export default function Metas() {
  const app = useApp()
  const [form, setForm] = useState(null)
  const [mov, setMov] = useState(null)
  const [detalhe, setDetalhe] = useState(null)

  const reservas = app.metas.filter((m) => m.tipo === 'reserva')
  const economias = app.metas.filter((m) => m.tipo === 'economia')
  const metas = app.metas.filter((m) => m.tipo === 'meta')
  const totalGuardado = app.metas.reduce((s, m) => s + Number(m.valor_atual), 0)
  const media = mediaDespesasMensal(app.lancamentos)

  const gravar = (m, dados) => gravarCampo(app, supabase, erroMsg, 'metas', m.id, dados)
  const linhas = [...reservas, ...economias, ...metas].map((m) => {
    const alvo = Number(m.valor_alvo) || null, atual = Number(m.valor_atual)
    const falta = alvo ? Math.max(0, alvo - atual) : null, meses = mesesAte(m.prazo)
    return { m, alvo, atual, falta, pct: alvo ? Math.min(100, (atual / alvo) * 100) : null, porMes: falta && meses ? falta / meses : null }
  })
  const exportar = () => baixarCSV('reservas-e-metas', ['Tipo', 'Nome', 'Objetivo', 'Guardado', 'Falta', '%', 'Prazo', 'Guardar por mês', 'Observação'],
    linhas.map((x) => [NOME_TIPO[x.m.tipo], x.m.nome, x.alvo, x.atual, x.falta, x.pct === null ? '' : Math.round(x.pct) + '%', dataCSV(x.m.prazo), x.porMes, x.m.descricao]))

  return (
    <div className="pagina">
      <div className="kpis">
        <div className="kpi roxo"><span>Total guardado</span><b>{brl(totalGuardado)}</b><small>reserva + economias + metas</small></div>
        <div className="kpi azul"><span>Reserva de emergência</span><b>{brl(reservas.reduce((s, m) => s + Number(m.valor_atual), 0))}</b><small>{media > 0 ? `cobre ${(reservas.reduce((s, m) => s + Number(m.valor_atual), 0) / media).toFixed(1).replace('.', ',')} meses de gastos` : 'lance despesas para calcular'}</small></div>
        <div className="kpi verde"><span>Economias</span><b>{brl(economias.reduce((s, m) => s + Number(m.valor_atual), 0))}</b><small>{economias.length} caixinha(s)</small></div>
        <div className="kpi"><span>Metas</span><b>{brl(metas.reduce((s, m) => s + Number(m.valor_atual), 0))}</b><small>{metas.length} meta(s)</small></div>
      </div>

      <div className="entre barra-planilha">
        <p className="dica">{reservas.length === 0 && media > 0 ? <>Vocês gastam em média {brl(media)} por mês: uma reserva de 6 meses seria {brl(media * 6)}.</> : 'Clique numa célula para mudar. O guardado muda por “Guardar” e “Retirar”, para ficar no histórico.'}</p>
        <div className="acoes">
          <button className="btn" onClick={exportar} disabled={!linhas.length}>Exportar (Excel/CSV)</button>
          {reservas.length === 0 && <button className="btn" onClick={() => setForm({ tipo: 'reserva' })}>+ Reserva</button>}
          <button className="btn" onClick={() => setForm({ tipo: 'economia' })}>+ Economia</button>
          <button className="btn primario" onClick={() => setForm({ tipo: 'meta' })}>+ Meta</button>
        </div>
      </div>
      <section className="card planilha-card"><div className="planilha-scroll">
        <table className="planilha grade-app">
          <thead><tr><th>Nome</th><th>Tipo</th><th className="num">Objetivo</th><th className="num">Guardado</th><th className="num">Falta</th><th>Progresso</th><th>Prazo</th><th className="num">Guardar por mês</th><th>Observação</th><th>Movimentar</th><th /></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={11} className="vazio">Nada guardado ainda. Comece por uma reserva, economia ou meta.</td></tr>}
            {linhas.map(({ m, alvo, atual, falta, pct, porMes }) => (
              <tr key={m.id}>
                <td className="col-desc"><div className="com-parcela"><span>{m.icone}</span><CelTexto rotulo="Nome" obrigatorio valor={m.nome} salvar={(nome) => gravar(m, { nome })} /></div></td>
                <td className="nowrap">{NOME_TIPO[m.tipo]}</td>
                <td className="num"><CelValor rotulo="Objetivo" min={0.01} vazio={m.tipo !== 'meta'} valor={alvo} salvar={(valor_alvo) => gravar(m, { valor_alvo })} /></td>
                <td className="num txt-verde"><b>{brl(atual)}</b></td>
                <td className="num">{falta === null ? '—' : brl(falta)}</td>
                <td>{pct === null ? '—' : <div className="progresso"><div className="barra"><i style={{ width: pct + '%', background: m.cor }} /></div><small>{Math.floor(pct)}%</small></div>}</td>
                <td><CelData rotulo="Prazo" vazio valor={m.prazo} salvar={(prazo) => gravar(m, { prazo })} /></td>
                <td className="num">{porMes ? brl(porMes) : '—'}</td>
                <td className="col-obs"><CelTexto rotulo="Observação" valor={m.descricao} salvar={(d) => gravar(m, { descricao: d || null })} /></td>
                <td className="nowrap movs"><button className="link" onClick={() => setMov({ meta: m, retirar: false })}>Guardar</button><button className="link" disabled={atual <= 0} onClick={() => setMov({ meta: m, retirar: true })}>Retirar</button><button className="link" onClick={() => setDetalhe(m)}>Histórico</button></td>
                <td><Acoes editar={() => setForm(m)} excluir={() => setForm({ ...m, _x: true })} /></td>
              </tr>
            ))}
          </tbody>
          {linhas.length > 0 && <tfoot><tr><td colSpan={2}>Total</td><td className="num">{brl(linhas.reduce((s, x) => s + (x.alvo || 0), 0))}</td><td className="num txt-verde">{brl(totalGuardado)}</td><td className="num">{brl(linhas.reduce((s, x) => s + (x.falta || 0), 0))}</td><td colSpan={2} /><td className="num">{brl(linhas.reduce((s, x) => s + (x.porMes || 0), 0))}</td><td colSpan={3} /></tr></tfoot>}
        </table>
      </div></section>

      {form && <FormMeta meta={form} media={media} fechar={() => setForm(null)} />}
      {mov && <Movimentar meta={mov.meta} retirar={mov.retirar} fechar={() => setMov(null)} />}
      {detalhe && <Historico meta={app.metas.find((x) => x.id === detalhe.id) || detalhe} fechar={() => setDetalhe(null)} abrirMov={setMov} />}
    </div>
  )
}

function Movimentar({ meta, retirar: retirarInicial, fechar }) {
  const app = useApp()
  const [retirar, setRetirar] = useState(retirarInicial)
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hojeISO())
  const [descricao, setDescricao] = useState('')
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  async function ok(e) {
    e.preventDefault()
    const v = num(valor)
    if (!(v > 0)) return setErro('Informe um valor.')
    setEnviando(true)
    const { error } = await supabase.rpc('movimentar_meta', { p_meta_id: meta.id, p_valor: retirar ? -v : v, p_descricao: descricao, p_data: data })
    setEnviando(false)
    if (error) return setErro(erroMsg(error))
    await app.carregar(); app.avisar(retirar ? 'Valor retirado' : 'Valor guardado'); fechar()
  }
  return (
    <Modal titulo={`${meta.icone} ${meta.nome}`} fechar={fechar}>
      <form className="form" onSubmit={ok}>
        <p className="dica">Saldo atual: <b>{brl(meta.valor_atual)}</b></p>
        <div className="seg full tipo">
          <button type="button" className={!retirar ? 'on receita' : ''} onClick={() => setRetirar(false)}>Guardar</button>
          <button type="button" className={retirar ? 'on despesa' : ''} onClick={() => setRetirar(true)}>Retirar</button>
        </div>
        <div className="linha2">
          <label>Valor<input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" autoFocus /></label>
          <label>Data<input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
        </div>
        <label>Observação (opcional)<input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder={retirar ? 'Ex.: conserto do carro' : 'Ex.: sobra do salário'} /></label>
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes"><span className="flex1" /><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario" disabled={enviando}>Confirmar</button></div>
      </form>
    </Modal>
  )
}

function Historico({ meta, fechar, abrirMov }) {
  const app = useApp()
  const lista = (app.movimentos || []).filter((x) => x.meta_id === meta.id)
  const guardado = lista.filter((x) => x.valor > 0).reduce((s, x) => s + Number(x.valor), 0)
  const retirado = lista.filter((x) => x.valor < 0).reduce((s, x) => s - Number(x.valor), 0)
  const [edMov, setEdMov] = useState(null)
  if (edMov) return <EditarMovimento mov={edMov} meta={meta} fechar={() => setEdMov(null)} />
  return (
    <Modal titulo={`${meta.icone} ${meta.nome}`} fechar={fechar}>
      <div className="form">
        <div className="totais"><span>Saldo <b>{brl(meta.valor_atual)}</b></span><span>Guardado <b className="txt-verde">{brl(guardado)}</b></span><span>Retirado <b className="txt-vermelho">{brl(retirado)}</b></span></div>
        {lista.length === 0 ? <p className="vazio">Nenhuma movimentação ainda.</p> : (
          <ul className="lista">
            {lista.map((x) => (
              <li key={x.id} onClick={() => setEdMov(x)} title="Toque para editar">
                <div className="info"><b>{x.valor > 0 ? 'Guardou' : 'Retirou'}{x.descricao ? ` · ${x.descricao}` : ''}</b><small>{dataBR(x.data)} · {app.nomeMembro(x.user_id)}</small></div>
                <div className="dir"><span className={x.valor > 0 ? 'txt-verde' : 'txt-vermelho'}>{x.valor > 0 ? '+' : '−'}{brl(Math.abs(x.valor))}</span></div>
                <Acoes editar={() => setEdMov(x)} excluir={() => setEdMov({ ...x, _x: true })} />
              </li>
            ))}
          </ul>
        )}
        <div className="acoes"><span className="flex1" /><button className="btn" onClick={() => { fechar(); abrirMov({ meta, retirar: true }) }}>− Retirar</button><button className="btn receita" onClick={() => { fechar(); abrirMov({ meta, retirar: false }) }}>+ Guardar</button></div>
      </div>
    </Modal>
  )
}

// Edita ou exclui uma movimentação e ajusta o saldo da meta pela diferença
function EditarMovimento({ mov, meta, fechar }) {
  const app = useApp()
  const antigo = Number(mov.valor)
  const [retirar, setRetirar] = useState(antigo < 0)
  const [valor, setValor] = useState(String(Math.abs(antigo)).replace('.', ','))
  const [data, setData] = useState(mov.data)
  const [descricao, setDescricao] = useState(mov.descricao || '')
  const [erro, setErro] = useState(null)
  const [confirma, setConfirma] = useState(!!mov._x)
  const [enviando, setEnviando] = useState(false)

  async function aplicar(novoValor) {
    const delta = novoValor - antigo
    const saldo = Number(meta.valor_atual) + delta
    if (saldo < 0) throw new Error('Com essa alteração o saldo ficaria negativo.')
    if (delta !== 0) {
      const { error } = await supabase.from('metas').update({ valor_atual: saldo }).eq('id', meta.id)
      if (error) throw error
    }
  }
  async function salvar(e) {
    e.preventDefault()
    setErro(null)
    const v = num(valor)
    if (!(v > 0)) return setErro('Informe um valor maior que zero.')
    const novo = retirar ? -v : v
    setEnviando(true)
    try {
      const { error } = await supabase.from('metas_movimentos').update({ valor: novo, data, descricao: descricao.trim() || null }).eq('id', mov.id)
      if (error) throw error
      await aplicar(novo)
      await app.carregar(); app.avisar('Movimentação atualizada'); fechar()
    } catch (err) { setErro(erroMsg(err)) } finally { setEnviando(false) }
  }
  async function excluir() {
    setEnviando(true)
    try {
      await aplicar(0)
      const { error } = await supabase.from('metas_movimentos').delete().eq('id', mov.id)
      if (error) throw error
      await app.carregar(); app.avisar('Movimentação excluída'); fechar()
    } catch (err) { setErro(erroMsg(err)) } finally { setEnviando(false) }
  }

  return (
    <Modal titulo={`Editar movimentação · ${meta.nome}`} fechar={fechar}>
      <form className="form" onSubmit={salvar}>
        <div className="seg full">
          <button type="button" className={!retirar ? 'on receita' : ''} onClick={() => setRetirar(false)}>Guardou</button>
          <button type="button" className={retirar ? 'on despesa' : ''} onClick={() => setRetirar(true)}>Retirou</button>
        </div>
        <div className="linha2">
          <label>Valor<input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
          <label>Data<input type="date" value={data} onChange={(e) => setData(e.target.value)} required /></label>
        </div>
        <label>Descrição<input value={descricao} onChange={(e) => setDescricao(e.target.value)} /></label>
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes">
          {!confirma && <button type="button" className="btn perigo" onClick={() => setConfirma(true)}>Excluir</button>}
          <span className="flex1" /><button type="button" className="btn" onClick={fechar}>Voltar</button>
          <button className="btn primario" disabled={enviando}>Salvar</button>
        </div>
        {confirma && (
          <div className="confirma">
            <p>Excluir esta movimentação? O saldo da meta será ajustado.</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" disabled={enviando} onClick={excluir}>Excluir</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}

function FormMeta({ meta, media, fechar }) {
  const app = useApp()
  const ed = meta.id ? meta : null
  const tipo = meta.tipo || 'meta'
  const padrao = tipo === 'reserva' ? { nome: 'Reserva de emergência', icone: '🛟', cor: '#0ea5e9' } : tipo === 'economia' ? { nome: '', icone: '💰', cor: '#10b981' } : { nome: '', icone: '🎯', cor: '#6366f1' }
  const [f, setF] = useState({
    nome: meta.nome ?? padrao.nome, icone: meta.icone || padrao.icone, cor: meta.cor || padrao.cor,
    descricao: meta.descricao || '',
    valor_alvo: meta.valor_alvo ? String(meta.valor_alvo).replace('.', ',') : '',
    valor_atual: ed ? '' : '', prazo: meta.prazo || '',
    meses_reserva: meta.meses_reserva || 6,
  })
  const [erro, setErro] = useState(null)
  const [confirma, setConfirma] = useState(!!meta._x)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const sugestaoReserva = media > 0 ? Math.round(media * Number(f.meses_reserva || 6)) : 0

  async function salvar(e) {
    e.preventDefault()
    const alvo = num(f.valor_alvo)
    if (!f.nome.trim()) return setErro('Dê um título.')
    if (tipo === 'meta' && !(alvo > 0)) return setErro('Informe quanto vocês querem juntar.')
    const dados = {
      tipo, nome: f.nome.trim(), icone: f.icone, cor: f.cor, descricao: f.descricao.trim() || null,
      valor_alvo: alvo > 0 ? alvo : null, prazo: f.prazo || null,
      meses_reserva: tipo === 'reserva' ? Number(f.meses_reserva) || null : null,
    }
    if (ed) {
      const { error } = await supabase.from('metas').update(dados).eq('id', ed.id)
      if (error) return setErro(erroMsg(error))
    } else {
      const { data: nova, error } = await supabase.from('metas').insert({ ...dados, casal_id: app.casal.id, valor_atual: 0 }).select().single()
      if (error) return setErro(erroMsg(error))
      const inicial = num(f.valor_atual)
      if (inicial > 0) {
        const r = await supabase.rpc('movimentar_meta', { p_meta_id: nova.id, p_valor: inicial, p_descricao: 'Saldo inicial', p_data: hojeISO() })
        if (r.error) return setErro(erroMsg(r.error))
      }
    }
    await app.carregar(); app.avisar('Salvo'); fechar()
  }
  async function excluir() {
    const { error } = await supabase.from('metas').delete().eq('id', ed.id)
    if (error) return setErro(erroMsg(error))
    await app.carregar(); app.avisar('Excluído'); fechar()
  }

  const titulo = { reserva: 'Reserva de emergência', economia: ed ? 'Editar economia' : 'Nova economia', meta: ed ? 'Editar meta' : 'Nova meta' }[tipo]

  return (
    <Modal titulo={titulo} fechar={fechar}>
      <form className="form" onSubmit={salvar}>
        {tipo === 'meta' && !ed && (
          <div className="modelos pequenos">
            {MODELOS_META.filter((x) => x.nome).map((x) => (
              <button type="button" key={x.nome} className={f.nome === x.nome ? 'on' : ''} onClick={() => setF({ ...f, nome: x.nome, icone: x.icone, cor: x.cor })}><span>{x.icone}</span>{x.nome}</button>
            ))}
          </div>
        )}
        <label>Título<input value={f.nome} onChange={set('nome')} placeholder={tipo === 'economia' ? 'Ex.: Poupança, Tesouro Direto, 13º' : 'Ex.: Viagem para a praia'} /></label>
        <div><span className="rotulo">Ícone</span><div className="icones">{ICONES.map((i) => <button type="button" key={i} className={f.icone === i ? 'on' : ''} onClick={() => setF({ ...f, icone: i })}>{i}</button>)}</div></div>

        {tipo === 'reserva' && (
          <>
            <div><span className="rotulo">Quantos meses de gastos a reserva deve cobrir?</span>
              <div className="seg full pequeno">{[3, 6, 9, 12].map((n) => <button type="button" key={n} className={Number(f.meses_reserva) === n ? 'on' : ''} onClick={() => setF({ ...f, meses_reserva: n, valor_alvo: media > 0 ? String(Math.round(media * n)) : f.valor_alvo })}>{n} meses</button>)}</div>
            </div>
            {sugestaoReserva > 0 && <p className="dica destaque">Vocês gastam em média {brl(media)}/mês → sugestão: {brl(sugestaoReserva)}</p>}
          </>
        )}

        <div className="linha2">
          <label>{tipo === 'meta' ? 'Quanto querem juntar' : 'Objetivo (opcional)'}<input inputMode="decimal" value={f.valor_alvo} onChange={set('valor_alvo')} placeholder="0,00" /></label>
          {!ed ? <label>Já têm guardado<input inputMode="decimal" value={f.valor_atual} onChange={set('valor_atual')} placeholder="0,00" /></label>
            : <label>Prazo {tipo === 'meta' ? '' : '(opcional)'}<input type="date" value={f.prazo} onChange={set('prazo')} /></label>}
        </div>
        {!ed && tipo !== 'economia' && <label>Prazo (opcional)<input type="date" value={f.prazo} onChange={set('prazo')} /></label>}
        <label>Observação (opcional)<input value={f.descricao} onChange={set('descricao')} placeholder={tipo === 'reserva' ? 'Ex.: fica na poupança do Nubank' : 'Ex.: onde o dinheiro está guardado'} /></label>
        <div><span className="rotulo">Cor</span><div className="cores">{CORES.map((c) => <button type="button" key={c} className={f.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, cor: c })} aria-label={c} />)}</div></div>
        {ed && <p className="dica">Para mudar o saldo, use “+ Guardar” ou “− Retirar” no cartão (fica no histórico).</p>}
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes">
          {ed && !confirma && <button type="button" className="btn perigo" onClick={() => setConfirma(true)}>Excluir</button>}
          <span className="flex1" /><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario">Salvar</button>
        </div>
        {confirma && (
          <div className="confirma">
            <p>Excluir “{ed.nome}” e todo o histórico? Não dá para desfazer.</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" onClick={excluir}>Excluir</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}
