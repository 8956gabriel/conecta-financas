import { useState } from 'react'
import { useApp, saldoConta } from '../store'
import { supabase, erroMsg } from '../supabase'
import { brl, CORES, num, TIPOS_CONTA } from '../lib'
import Modal from '../components/Modal'
import Acoes from '../components/Acoes'
import { baixarCSV, CelLista, CelTexto, CelValor, gravarCampo, opcoesDono } from '../components/Celulas'

export default function Contas() {
  const app = useApp()
  const [form, setForm] = useState(null)
  const visiveis = app.contas.filter((c) => app.visao === 'casal' || !c.dono_id || c.dono_id === app.visao)
  const total = visiveis.filter((c) => c.ativo).reduce((s, c) => s + saldoConta(c, app.lancamentos), 0)
  const pendRec = app.lancamentos.filter(app.filtra).filter((l) => l.tipo === 'receita' && l.status !== 'concluido').reduce((s, l) => s + Number(l.valor), 0)
  const pendDesp = app.lancamentos.filter(app.filtra).filter((l) => l.tipo === 'despesa' && l.status !== 'concluido').reduce((s, l) => s + Number(l.valor), 0)

  const gravar = (c, dados) => gravarCampo(app, supabase, erroMsg, 'contas', c.id, dados)
  const mov = (c, tipo) => app.lancamentos.filter((l) => l.conta_id === c.id && l.status === 'concluido' && l.tipo === tipo).reduce((s, l) => s + Number(l.valor), 0)
  const linhas = visiveis.map((c) => ({ c, rec: mov(c, 'receita'), pago: mov(c, 'despesa'), saldo: saldoConta(c, app.lancamentos) }))
  const ativas = linhas.filter((x) => x.c.ativo)
  const soma = (f) => ativas.reduce((s, x) => s + f(x), 0)
  const exportar = () => baixarCSV('contas', ['Conta', 'Tipo', 'De quem é', 'Saldo inicial', 'Entrou', 'Saiu', 'Saldo atual', 'Ativa'],
    linhas.map(({ c, rec, pago, saldo }) => [c.nome, TIPOS_CONTA[c.tipo], c.dono_id ? app.nomeMembro(c.dono_id) : 'Do casal', Number(c.saldo_inicial), rec, pago, saldo, c.ativo ? 'Sim' : 'Não']))

  return (
    <div className="pagina">
      <div className="kpis">
        <div className="kpi roxo"><span>Saldo atual</span><b>{brl(total)}</b><small>soma das contas ativas</small></div>
        <div className="kpi verde"><span>A receber</span><b>{brl(pendRec)}</b><small>pendente / agendado</small></div>
        <div className="kpi vermelho"><span>A pagar</span><b>{brl(pendDesp)}</b><small>inclui faturas em aberto</small></div>
        <div className="kpi azul"><span>Saldo previsto</span><b>{brl(total + pendRec - pendDesp)}</b><small>se tudo for pago/recebido</small></div>
      </div>
      <div className="entre">
        <p className="dica">O saldo de cada conta = saldo inicial + o que foi recebido − o que foi pago nela.</p>
        <div className="acoes"><button className="btn" onClick={exportar} disabled={!linhas.length}>Exportar (Excel/CSV)</button><button className="btn primario" onClick={() => setForm({})}>+ Nova conta</button></div>
      </div>
      <section className="card planilha-card"><div className="planilha-scroll">
        <table className="planilha grade-app">
          <thead><tr><th>Conta</th><th>Tipo</th><th>De quem é</th><th className="num">Saldo inicial</th><th className="num">Entrou</th><th className="num">Saiu</th><th className="num">Saldo atual</th><th>Ativa</th><th /></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={9} className="vazio">Nenhuma conta.</td></tr>}
            {linhas.map(({ c, rec, pago, saldo }) => (
              <tr key={c.id} className={c.ativo ? '' : 'inativo'}>
                <td className="col-desc"><CelTexto rotulo="Conta" obrigatorio valor={c.nome} salvar={(nome) => gravar(c, { nome })} /></td>
                <td><CelLista rotulo="Tipo" valor={c.tipo} opcoes={Object.entries(TIPOS_CONTA)} salvar={(tipo) => gravar(c, { tipo })} /></td>
                <td><CelLista rotulo="De quem é" valor={c.dono_id} opcoes={opcoesDono(app)} salvar={(d) => gravar(c, { dono_id: d || null })} /></td>
                <td className="num"><CelValor rotulo="Saldo inicial" valor={c.saldo_inicial} salvar={(saldo_inicial) => gravar(c, { saldo_inicial })} /></td>
                <td className="num txt-verde">{brl(rec)}</td>
                <td className="num txt-vermelho">{brl(pago)}</td>
                <td className={'num ' + (saldo < 0 ? 'txt-vermelho' : '')}><b>{brl(saldo)}</b></td>
                <td><input type="checkbox" aria-label="Ativa" checked={c.ativo} onChange={(e) => gravar(c, { ativo: e.target.checked })} /></td>
                <td><Acoes editar={() => setForm(c)} excluir={() => setForm({ ...c, _x: true })} /></td>
              </tr>
            ))}
          </tbody>
          {ativas.length > 0 && <tfoot><tr><td colSpan={3}>Total das contas ativas</td><td className="num">{brl(soma((x) => Number(x.c.saldo_inicial)))}</td><td className="num txt-verde">{brl(soma((x) => x.rec))}</td><td className="num txt-vermelho">{brl(soma((x) => x.pago))}</td><td className="num">{brl(total)}</td><td colSpan={2} /></tr></tfoot>}
        </table>
      </div></section>
      {form && <FormConta conta={form} fechar={() => setForm(null)} />}
    </div>
  )
}

function FormConta({ conta, fechar }) {
  const app = useApp()
  const ed = conta.id ? conta : null
  const [f, setF] = useState({
    nome: ed?.nome || '', tipo: ed?.tipo || 'corrente', saldo_inicial: ed ? String(ed.saldo_inicial).replace('.', ',') : '',
    cor: ed?.cor || CORES[8], dono_id: ed ? ed.dono_id || '' : '', ativo: ed?.ativo ?? true,
  })
  const [erro, setErro] = useState(null)
  const [confirma, setConfirma] = useState(!!conta._x)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function salvar(e) {
    e.preventDefault()
    const dados = { nome: f.nome.trim(), tipo: f.tipo, saldo_inicial: num(f.saldo_inicial), cor: f.cor, dono_id: f.dono_id || null, ativo: f.ativo }
    if (!dados.nome) return setErro('Informe o nome da conta.')
    const { error } = ed ? await supabase.from('contas').update(dados).eq('id', ed.id) : await supabase.from('contas').insert({ ...dados, casal_id: app.casal.id })
    if (error) return setErro(erroMsg(error))
    await app.carregar(); app.avisar('Conta salva'); fechar()
  }
  async function excluir() {
    const { error } = await supabase.from('contas').delete().eq('id', ed.id)
    if (error) return setErro(erroMsg(error))
    await app.carregar(); app.avisar('Conta excluída'); fechar()
  }

  return (
    <Modal titulo={ed ? 'Editar conta' : 'Nova conta'} fechar={fechar}>
      <form className="form" onSubmit={salvar}>
        <label>Nome<input value={f.nome} onChange={set('nome')} placeholder="Ex.: Itaú, Carteira, Poupança" autoFocus /></label>
        <div className="linha2">
          <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{Object.entries(TIPOS_CONTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>De quem é
            <select value={f.dono_id} onChange={set('dono_id')}>
              <option value="">Do casal</option>
              {app.membros.map((m) => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
            </select>
          </label>
        </div>
        <label>Saldo inicial<input inputMode="decimal" value={f.saldo_inicial} onChange={set('saldo_inicial')} placeholder="0,00" /></label>
        <div><span className="rotulo">Cor</span><div className="cores">{CORES.map((c) => <button type="button" key={c} className={f.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, cor: c })} aria-label={c} />)}</div></div>
        {ed && <label className="check"><input type="checkbox" checked={f.ativo} onChange={set('ativo')} /> Conta ativa</label>}
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes">
          {ed && !confirma && <button type="button" className="btn perigo" onClick={() => setConfirma(true)}>Excluir</button>}
          <span className="flex1" /><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario">Salvar</button>
        </div>
        {confirma && (
          <div className="confirma">
            <p>Os lançamentos ligados a esta conta continuam, mas ficam sem conta. Excluir?</p>
            <div className="acoes"><button type="button" className="btn" onClick={() => setConfirma(false)}>Não</button><button type="button" className="btn perigo" onClick={excluir}>Excluir</button></div>
          </div>
        )}
      </form>
    </Modal>
  )
}
