import { Fragment, useState } from 'react'
import { useApp, usoCartao, faturasDoCartao } from '../store'
import { supabase, erroMsg } from '../supabase'
import { brl, CORES, dataBR, hojeISO, mesISO, nomeMes, num } from '../lib'
import Modal from '../components/Modal'
import NovoLancamento from '../components/NovoLancamento'
import Acoes from '../components/Acoes'
import { baixarCSV, CelLista, CelTexto, CelValor, gravarCampo, opcoesCategoria, opcoesDono, opcoesMembro } from '../components/Celulas'

export default function Cartoes() {
  const app = useApp()
  const [form, setForm] = useState(null)
  const [selId, setSelId] = useState(null)
  const [novoNo, setNovoNo] = useState(null) // id do cartão para lançar
  const visiveis = app.cartoes.filter((c) => app.visao === 'casal' || !c.dono_id || c.dono_id === app.visao)
  const sel = visiveis.find((c) => c.id === selId) || visiveis[0]
  const gravar = (c, dados) => gravarCampo(app, supabase, erroMsg, 'cartoes', c.id, dados)
  const dias = Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])
  const linhas = visiveis.map((c) => ({ c, uso: usoCartao(c, app.lancamentos) }))
  const ativos = linhas.filter((x) => x.c.ativo)
  const limites = ativos.reduce((s, x) => s + Number(x.c.limite), 0), usos = ativos.reduce((s, x) => s + x.uso, 0)
  const exportar = () => baixarCSV('cartoes', ['Cartão', 'Bandeira', 'De quem é', 'Limite', 'Usado', 'Livre', 'Fecha dia', 'Vence dia', 'Ativo'],
    linhas.map(({ c, uso }) => [c.nome, c.bandeira, c.dono_id ? app.nomeMembro(c.dono_id) : 'Do casal', Number(c.limite), uso, Number(c.limite) - uso, String(c.dia_fechamento), String(c.dia_vencimento), c.ativo ? 'Sim' : 'Não']))

  return (
    <div className="pagina">
      <div className="entre">
        <p className="dica">Cadastre os cartões e acompanhe limite, faturas e parcelas.</p>
        <div className="acoes"><button className="btn" onClick={exportar} disabled={!linhas.length}>Exportar (Excel/CSV)</button><button className="btn primario" onClick={() => setForm({})}>+ Novo cartão</button></div>
      </div>

      {visiveis.length === 0 ? (
        <div className="card vazio">Nenhum cartão cadastrado ainda.</div>
      ) : (
        <section className="card planilha-card"><div className="planilha-scroll">
          <table className="planilha grade-app">
            <thead><tr><th>Cartão</th><th>Bandeira</th><th>De quem é</th><th className="num">Limite</th><th className="num">Usado</th><th className="num">Livre</th><th>Fecha dia</th><th>Vence dia</th><th>Ativo</th><th>Faturas</th><th /></tr></thead>
            <tbody>
              {linhas.map(({ c, uso }) => (
                <tr key={c.id} className={(sel?.id === c.id ? 'sel ' : '') + (c.ativo ? '' : 'inativo')}>
                  <td className="col-desc"><CelTexto rotulo="Cartão" obrigatorio valor={c.nome} salvar={(nome) => gravar(c, { nome })} /></td>
                  <td><CelTexto rotulo="Bandeira" valor={c.bandeira} salvar={(b) => gravar(c, { bandeira: b || null })} /></td>
                  <td><CelLista rotulo="De quem é" valor={c.dono_id} opcoes={opcoesDono(app)} salvar={(d) => gravar(c, { dono_id: d || null })} /></td>
                  <td className="num"><CelValor rotulo="Limite" min={0} valor={c.limite} salvar={(limite) => gravar(c, { limite })} /></td>
                  <td className="num txt-vermelho">{brl(uso)}</td>
                  <td className={'num ' + (c.limite - uso < 0 ? 'txt-vermelho' : 'txt-verde')}>{brl(c.limite - uso)}</td>
                  <td><CelLista rotulo="Fecha dia" className="curta" valor={String(c.dia_fechamento)} opcoes={dias} salvar={(d) => gravar(c, { dia_fechamento: Number(d) })} /></td>
                  <td><CelLista rotulo="Vence dia" className="curta" valor={String(c.dia_vencimento)} opcoes={dias} salvar={(d) => gravar(c, { dia_vencimento: Number(d) })} /></td>
                  <td><input type="checkbox" aria-label="Ativo" checked={c.ativo} onChange={(e) => gravar(c, { ativo: e.target.checked })} /></td>
                  <td><button className="link nowrap" onClick={() => setSelId(c.id)}>{sel?.id === c.id ? 'Abertas abaixo' : 'Ver faturas'}</button></td>
                  <td><Acoes editar={() => setForm(c)} excluir={() => setForm({ ...c, _x: true })} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={3}>Total dos cartões ativos</td><td className="num">{brl(limites)}</td><td className="num txt-vermelho">{brl(usos)}</td><td className="num">{brl(limites - usos)}</td><td colSpan={5} /></tr></tfoot>
          </table>
        </div></section>
      )}

      {sel && <Faturas key={sel.id} cartao={sel} lancar={() => setNovoNo(sel.id)} />}
      {novoNo && <NovoLancamento tipoInicial="despesa" cartaoInicial={novoNo} fechar={() => setNovoNo(null)} />}
      {form && <FormCartao cartao={form} fechar={() => setForm(null)} />}
    </div>
  )
}

function Faturas({ cartao, lancar }) {
  const app = useApp()
  const faturas = faturasDoCartao(cartao, app.lancamentos)
  const atual = mesISO()
  const [aberta, setAberta] = useState(() => (faturas.find((f) => f.mes >= atual && f.aberto > 0) || faturas.find((f) => f.mes >= atual))?.mes)
  const [pagar, setPagar] = useState(null)
  const [editar, setEditar] = useState(null)
  const gravar = (l, dados) => gravarCampo(app, supabase, erroMsg, 'lancamentos', l.id, dados)

  if (faturas.length === 0) return <div className="card vazio">Nenhuma compra em {cartao.nome} ainda. <button className="btn primario" onClick={lancar}>+ Lançar neste cartão</button></div>

  return (
    <section className="card">
      <div className="entre"><h3>Faturas · {cartao.nome}</h3><button className="btn primario" onClick={lancar}>+ Lançar neste cartão</button></div>
      <div className="planilha-scroll">
        <table className="planilha grade-app">
          <thead><tr><th>Fatura</th><th>Vencimento</th><th className="num">Itens</th><th className="num">Total</th><th className="num">Em aberto</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {faturas.map((f) => {
              const paga = f.aberto === 0
              const situacao = paga ? 'Paga' : f.vencimento < hojeISO() ? 'Atrasada' : f.mes === atual ? 'Aberta' : f.mes > atual ? 'Futura' : 'Fechada'
              const abrir = aberta === f.mes
              return (
                <Fragment key={f.mes}>
                  <tr className={abrir ? 'sel' : ''}>
                    <td><button className="link nowrap" aria-expanded={abrir} onClick={() => setAberta(abrir ? null : f.mes)}>{abrir ? '▾' : '▸'} {nomeMes(f.mes)}</button></td>
                    <td className="nowrap">{dataBR(f.vencimento)}</td><td className="num">{f.itens.length}</td>
                    <td className="num"><b>{brl(f.total)}</b></td><td className="num">{brl(f.aberto)}</td>
                    <td><span className={'badge ' + (paga ? 'st-concluido' : situacao === 'Atrasada' ? 'st-atrasado' : 'st-pendente')}>{situacao}</span></td>
                    <td className="num">{!paga && <button className="btn" onClick={() => setPagar(f)}>Pagar</button>}</td>
                  </tr>
                  {abrir && <tr className="detalhe"><td colSpan={7}>
                    <table className="planilha grade-app interna">
                      <thead><tr><th>Compra</th><th>Parcela</th><th>Categoria</th><th>Responsável</th><th className="num">Valor</th><th /></tr></thead>
                      <tbody>
                        {[...f.itens].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)).map((l) => (
                          <tr key={l.id}>
                            <td className="col-desc"><CelTexto rotulo="Compra" obrigatorio valor={l.descricao} salvar={(descricao) => gravar(l, { descricao })} /></td>
                            <td className="nowrap">{l.parcela_total > 1 ? `${l.parcela_num}/${l.parcela_total}` : 'À vista'}</td>
                            <td><CelLista rotulo="Categoria" valor={l.categoria_id} opcoes={opcoesCategoria(app, 'despesa')} salvar={(c) => gravar(l, { categoria_id: c || null })} /></td>
                            <td><CelLista rotulo="Responsável" valor={l.user_id} opcoes={opcoesMembro(app)} salvar={(user_id) => gravar(l, { user_id })} /></td>
                            <td className="num"><CelValor rotulo="Valor" min={0.01} valor={l.valor} salvar={(valor) => gravar(l, { valor })} /></td>
                            <td><Acoes editar={() => setEditar(l)} excluir={() => setEditar({ ...l, _x: true })} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {f.total - f.aberto > 0 && <DesfazerPagamento cartao={cartao} fatura={f} />}
                  </td></tr>}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="dica">Mudar uma parcela aqui altera só ela. Para mudar todas, use o lápis.</p>
      {pagar && <PagarFatura cartao={cartao} fatura={pagar} fechar={() => setPagar(null)} />}
      {editar && <NovoLancamento editar={editar} fechar={() => setEditar(null)} />}
    </section>
  )
}

function DesfazerPagamento({ cartao, fatura }) {
  const app = useApp()
  const [confirma, setConfirma] = useState(false)
  async function desfazer() {
    const { error } = await supabase.from('lancamentos').update({ status: 'pendente', conta_id: null })
      .eq('cartao_id', cartao.id).eq('fatura_ref', fatura.mes + '-01').eq('status', 'concluido')
    if (error) return app.avisar(erroMsg(error), 'erro')
    await app.carregar()
    app.avisar('Pagamento desfeito')
    setConfirma(false)
  }
  if (!confirma) return <button className="link" onClick={() => setConfirma(true)}>Desfazer pagamento desta fatura</button>
  return (
    <div className="confirma">
      <p>Voltar todos os itens pagos desta fatura para Pendente? O valor volta para o saldo da conta.</p>
      <div className="acoes"><button className="btn" onClick={() => setConfirma(false)}>Não</button><button className="btn perigo" onClick={desfazer}>Desfazer</button></div>
    </div>
  )
}

function PagarFatura({ cartao, fatura, fechar }) {
  const app = useApp()
  const [conta, setConta] = useState(app.contas.find((c) => c.ativo)?.id || '')
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  async function ok() {
    setEnviando(true)
    const { error } = await supabase.rpc('pagar_fatura', { p_cartao_id: cartao.id, p_fatura: fatura.mes + '-01', p_conta_id: conta || null })
    setEnviando(false)
    if (error) return setErro(erroMsg(error))
    await app.carregar()
    app.avisar('Fatura paga')
    fechar()
  }
  return (
    <Modal titulo="Pagar fatura" fechar={fechar}>
      <div className="form">
        <p>{cartao.nome} · {nomeMes(fatura.mes)}: <b>{brl(fatura.aberto)}</b></p>
        <label>Pagar com a conta
          <select value={conta} onChange={(e) => setConta(e.target.value)}>
            <option value="">Não informar</option>
            {app.contas.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <p className="dica">Todas as compras e parcelas desta fatura ficam como Pagas e o valor sai da conta escolhida.</p>
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes"><span className="flex1" /><button className="btn" onClick={fechar}>Cancelar</button><button className="btn primario" disabled={enviando} onClick={ok}>Confirmar pagamento</button></div>
      </div>
    </Modal>
  )
}

function FormCartao({ cartao, fechar }) {
  const app = useApp()
  const ed = cartao.id ? cartao : null
  const [f, setF] = useState({
    nome: ed?.nome || '', bandeira: ed?.bandeira || '', limite: ed ? String(ed.limite).replace('.', ',') : '',
    dia_fechamento: ed?.dia_fechamento || 1, dia_vencimento: ed?.dia_vencimento || 10,
    cor: ed?.cor || CORES[1], dono_id: ed ? ed.dono_id || '' : app.uid, ativo: ed?.ativo ?? true,
  })
  const [erro, setErro] = useState(null)
  const [confirma, setConfirma] = useState(!!cartao._x)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function salvar(e) {
    e.preventDefault()
    const dados = {
      nome: f.nome.trim(), bandeira: f.bandeira.trim() || null, limite: num(f.limite),
      dia_fechamento: Number(f.dia_fechamento), dia_vencimento: Number(f.dia_vencimento),
      cor: f.cor, dono_id: f.dono_id || null, ativo: f.ativo,
    }
    if (!dados.nome) return setErro('Informe o nome do cartão.')
    if (!(dados.dia_fechamento >= 1 && dados.dia_fechamento <= 31 && dados.dia_vencimento >= 1 && dados.dia_vencimento <= 31)) return setErro('Dias devem ser entre 1 e 31.')
    const { error } = ed
      ? await supabase.from('cartoes').update(dados).eq('id', ed.id)
      : await supabase.from('cartoes').insert({ ...dados, casal_id: app.casal.id })
    if (error) return setErro(erroMsg(error))
    await app.carregar()
    app.avisar('Cartão salvo')
    fechar()
  }
  async function excluir() {
    const { error } = await supabase.from('cartoes').delete().eq('id', ed.id)
    if (error) return setErro(erroMsg(error))
    await app.carregar()
    app.avisar('Cartão excluído')
    fechar()
  }

  return (
    <Modal titulo={ed ? 'Editar cartão' : 'Novo cartão'} fechar={fechar}>
      <form className="form" onSubmit={salvar}>
        <div className="linha2">
          <label>Nome<input value={f.nome} onChange={set('nome')} placeholder="Ex.: Nubank" autoFocus /></label>
          <label>Bandeira<input value={f.bandeira} onChange={set('bandeira')} placeholder="Visa, Master…" /></label>
        </div>
        <div className="linha2">
          <label>Limite<input inputMode="decimal" value={f.limite} onChange={set('limite')} placeholder="0,00" /></label>
          <label>De quem é
            <select value={f.dono_id} onChange={set('dono_id')}>
              <option value="">Do casal</option>
              {app.membros.map((m) => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
            </select>
          </label>
        </div>
        <div className="linha2">
          <label>Dia do fechamento<input type="number" min={1} max={31} value={f.dia_fechamento} onChange={set('dia_fechamento')} /></label>
          <label>Dia do vencimento<input type="number" min={1} max={31} value={f.dia_vencimento} onChange={set('dia_vencimento')} /></label>
        </div>
        <div><span className="rotulo">Cor</span><div className="cores">{CORES.map((c) => <button type="button" key={c} className={f.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, cor: c })} aria-label={c} />)}</div></div>
        {ed && <label className="check"><input type="checkbox" checked={f.ativo} onChange={set('ativo')} /> Cartão ativo</label>}
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes">
          {ed && !confirma && <button type="button" className="btn perigo" onClick={() => setConfirma(true)}>Excluir</button>}
          <span className="flex1" />
          <button type="button" className="btn" onClick={fechar}>Cancelar</button>
          <button className="btn primario">Salvar</button>
        </div>
        {confirma && (
          <div className="confirma">
            <p>Excluir o cartão apaga também todas as compras e parcelas dele. Prefira desmarcar “Cartão ativo” se só parou de usar.</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" onClick={excluir}>Excluir mesmo assim</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}
