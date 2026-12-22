import { useLayoutEffect, useRef, useState } from 'react'
import { brl, dataBR, num } from '../lib'

// Células editáveis usadas em todas as telas em modo planilha.
// `salvar(valor)` devolve false quando não gravou: a célula volta ao valor anterior.

// Enter / seta para baixo vai para a mesma coluna da linha seguinte; seta para cima, para a anterior
export function mover(el, passo) {
  const td = el.closest('td'), tr = td?.parentElement
  if (!tr) return
  const col = [...tr.children].indexOf(td)
  let alvo = tr
  while ((alvo = passo > 0 ? alvo.nextElementSibling : alvo.previousElementSibling)) {
    const c = alvo.children[col]?.querySelector('input:not([type=checkbox]),select')
    if (c) return c.focus()
  }
  el.blur()
}

function useCelula(atual, salvar) {
  const [v, setV] = useState(atual)
  const [base, setBase] = useState(atual)
  if (atual !== base) { setBase(atual); setV(atual) }
  const gravar = async (novo) => { if ((await salvar(novo)) === false) setV(atual) }
  return [v, setV, gravar]
}

function teclas(e, cancelar) {
  if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); mover(e.currentTarget, 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); mover(e.currentTarget, -1) }
  else if (e.key === 'Escape') cancelar()
}

export function CelTexto({ valor, salvar, rotulo, obrigatorio, placeholder = '—' }) {
  const atual = valor || ''
  const [v, setV, gravar] = useCelula(atual, salvar)
  const fim = () => {
    const n = v.trim()
    if (n === atual.trim() || (obrigatorio && !n)) return setV(atual)
    gravar(n)
  }
  return <input className="cel" aria-label={rotulo} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)}
    onBlur={fim} onKeyDown={(e) => teclas(e, () => setV(atual))} />
}

// Mostra "R$ 1.234,56"; ao entrar na célula mostra só o número.
// Texto que não é número é recusado, em vez de virar zero.
export function CelValor({ valor, salvar, rotulo, min = null, vazio = false, className = '' }) {
  const vazia = valor === null || valor === undefined
  const cru = vazia ? '' : Number(valor).toFixed(2).replace('.', ',')
  const [foco, setFoco] = useState(false)
  const ref = useRef(null)
  // Seleciona tudo na mesma hora em que o texto troca, para o que for digitado substituir o valor antigo
  useLayoutEffect(() => { if (foco) ref.current?.select() }, [foco])
  const [v, setV, gravar] = useCelula(cru, salvar)
  const fim = () => {
    setFoco(false)
    if (v.trim() === cru) return
    if (!v.trim()) return vazio ? gravar(null) : setV(cru)
    const n = lerValor(v)
    if (n === null || (min !== null && n < min)) return setV(cru)
    if (n === Number(valor) && !vazia) return setV(cru)
    gravar(n)
  }
  return <input ref={ref} className={'cel cel-num ' + className} aria-label={rotulo} inputMode="decimal" placeholder="—"
    value={foco ? v : v === cru ? (vazia ? '' : brl(valor)) : v} onChange={(e) => setV(e.target.value)}
    onFocus={() => setFoco(true)}
    onMouseDown={(e) => { if (!foco) { e.preventDefault(); e.currentTarget.focus() } }}
    onBlur={fim} onKeyDown={(e) => teclas(e, () => setV(cru))} />
}

export function lerValor(t) {
  const s = String(t).trim().replace(/\s|R\$/g, '')
  if (!/^-?(\d+|\d{1,3}(\.\d{3})+)?([.,]\d{1,2})?$/.test(s) || !/\d/.test(s)) return null
  // mais de duas casas decimais é recusado: em dinheiro é quase sempre erro de digitação
  // "1.234" (sem vírgula) é mil duzentos e trinta e quatro
  if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''))
  return Math.round(num(s) * 100) / 100
}

export const dataValida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number(d.slice(0, 4)) >= 2000 && Number(d.slice(0, 4)) <= 2100

export function CelData({ valor, salvar, rotulo, vazio = false }) {
  const atual = valor || ''
  const [v, setV, gravar] = useCelula(atual, salvar)
  const fim = () => {
    if (v === atual) return
    if (v ? !dataValida(v) : !vazio) return setV(atual)
    gravar(v || null)
  }
  return <input type="date" className="cel cel-data" aria-label={rotulo} value={v} onChange={(e) => setV(e.target.value)} onBlur={fim}
    onKeyDown={(e) => { if (e.key === 'Enter') mover(e.currentTarget, 1); if (e.key === 'Escape') setV(atual) }} />
}

// opcoes: [[valor, nome], …]
export function CelLista({ valor, opcoes, salvar, rotulo, className = '' }) {
  const [v, setV, gravar] = useCelula(valor ?? '', salvar)
  return (
    <select className={'cel ' + className} aria-label={rotulo} value={v} onChange={(e) => { setV(e.target.value); gravar(e.target.value) }}>
      {opcoes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
    </select>
  )
}

export function baixarCSV(nome, cabecalho, linhas) {
  const q = (s) => `"${String(typeof s === 'number' ? s.toFixed(2).replace('.', ',') : s ?? '').replace(/"/g, '""')}"`
  const csv = '\ufeff' + [cabecalho, ...linhas].map((l) => l.map(q).join(';')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = nome + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}
export const dataCSV = (d) => (d ? dataBR(d) : '')

// Grava uma alteração numa tabela e recarrega. Devolve false se falhar.
export async function gravarCampo(app, supabase, erroMsg, tabela, id, dados) {
  const { error } = await supabase.from(tabela).update(dados).eq('id', id)
  if (error) { app.avisar(erroMsg(error), 'erro'); return false }
  await app.carregar()
  app.avisar('Salvo')
  return true
}

export const opcoesDono = (app) => [['', 'Do casal'], ...app.membros.map((m) => [m.user_id, m.nome.split(' ')[0]])]
export const opcoesMembro = (app) => app.membros.map((m) => [m.user_id, m.nome.split(' ')[0]])
export const opcoesCategoria = (app, tipo) => [['', 'Sem categoria'], ...app.categorias.filter((c) => c.tipo === tipo).map((c) => [c.id, c.nome])]
