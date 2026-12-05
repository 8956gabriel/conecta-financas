-- ============================================================
-- Carretinha de Natal · 010 — Nota fiscal nas despesas
-- Rode no SQL Editor do Supabase (depois dos scripts 003 a 009).
-- Pode rodar mais de uma vez sem problema.
-- ============================================================

-- ---------- 1. Campos da nota fiscal na despesa ----------
alter table natal_despesas add column if not exists nota_fiscal_path text;    -- foto ou PDF (bucket privado natal-comprovantes)
alter table natal_despesas add column if not exists nota_fiscal_numero text;  -- número da NF / cupom fiscal
alter table natal_despesas add column if not exists nota_fiscal_data date;    -- data de emissão
alter table natal_despesas add column if not exists fornecedor text;          -- loja / emitente da nota

-- ---------- 2. Portal de transparência: mostra se a despesa tem nota ----------
-- Continua sem expor o arquivo: só informa que existe nota fiscal e o número dela.
create or replace function public.natal_transparencia(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g natal_grupos%rowtype; r jsonb;
begin
  select * into g from natal_grupos where slug = lower(trim(p_slug)) and publico_ativo and transparencia_ativa;
  if not found then return null; end if;
  with
  pag as (select data, forma, valor from natal_pagamentos where grupo_id = g.id and situacao = 'confirmado'),
  rec as (select data, forma, valor, descricao,
                 coalesce(nullif(trim(categoria), ''), case tipo when 'doacao' then 'Doação' else 'Outras entradas' end) as categoria
            from natal_receitas where grupo_id = g.id and situacao = 'recebido'),
  desp as (select data_compra as data, forma_pagamento as forma, valor_total as valor, descricao, categoria, tipo_custo, situacao,
                  (nota_fiscal_path is not null) as tem_nf, nota_fiscal_numero as nf_numero
             from natal_despesas where grupo_id = g.id),
  ent as (select data, 'Rifa — recebimentos do dia'::text as descricao, 'Rifa'::text as categoria, forma, sum(valor) as valor
            from pag group by data, forma
          union all
          select data, descricao, categoria, forma, valor from rec),
  tot as (select
      coalesce((select sum(valor) from ent), 0) as recebido,
      coalesce((select sum(valor) from ent where forma = 'dinheiro'), 0) as din,
      coalesce((select sum(valor) from ent where forma = 'pix'), 0) as pix,
      coalesce((select sum(valor) from pag), 0) as rifa,
      coalesce((select sum(valor) from desp where situacao = 'pago'), 0) as dpagas,
      coalesce((select sum(valor) from desp where situacao = 'pago' and forma = 'dinheiro'), 0) as ddin,
      coalesce((select sum(valor) from desp where situacao = 'pago' and forma = 'pix'), 0) as dpix,
      coalesce((select sum(valor) from desp where situacao = 'pendente'), 0) as dpend),
  bl as (select b.numero, b.controle, b.responsavel_nome, b.valor_total,
      (select min(n.numero) from natal_numeros n where n.bloquinho_id = b.id) as ini,
      (select max(n.numero) from natal_numeros n where n.bloquinho_id = b.id) as fim,
      (select count(*) from natal_numeros n where n.bloquinho_id = b.id and n.status in ('vendido','pago','pendente')) as vendidos,
      coalesce((select sum(p.valor) from natal_pagamentos p where p.bloquinho_id = b.id and p.situacao = 'confirmado' and p.forma = 'pix'), 0) as pix,
      coalesce((select sum(p.valor) from natal_pagamentos p where p.bloquinho_id = b.id and p.situacao = 'confirmado' and p.forma = 'dinheiro'), 0) as din
    from natal_bloquinhos b where b.grupo_id = g.id and nullif(trim(b.responsavel_nome), '') is not null)
  select jsonb_build_object(
    'atualizado_em', now(),
    'totais', (select jsonb_build_object(
        'arrecadado', recebido, 'dinheiro', din, 'pix', pix, 'outros', recebido - din - pix, 'rifa', rifa,
        'despesas', dpagas, 'despesas_pendentes', dpend, 'despesas_dinheiro', ddin, 'despesas_pix', dpix,
        'saldo_dinheiro', din - ddin, 'saldo_pix', pix - dpix, 'saldo', recebido - dpagas) from tot),
    'entradas', coalesce((select jsonb_agg(jsonb_build_object('data', data, 'descricao', descricao, 'categoria', categoria, 'forma', forma, 'valor', valor)
                                           order by data desc nulls last, descricao) from ent), '[]'::jsonb),
    'despesas', coalesce((select jsonb_agg(jsonb_build_object('data', data, 'descricao', descricao, 'categoria', categoria, 'tipo', tipo_custo,
                                                              'forma', forma, 'situacao', situacao, 'valor', valor, 'nf', tem_nf, 'nf_numero', nf_numero)
                                           order by data desc nulls last, descricao) from desp), '[]'::jsonb),
    'blocos', coalesce((select jsonb_agg(jsonb_build_object('controle', controle, 'numero', numero, 'ini', ini, 'fim', fim,
                                                            'responsavel', responsavel_nome, 'vendidos', vendidos, 'valor', valor_total,
                                                            'pix', pix, 'dinheiro', din, 'recebido', pix + din,
                                                            'falta', greatest(0, valor_total - pix - din))
                                         order by controle nulls last, numero) from bl), '[]'::jsonb)
  ) into r;
  return r;
end $$;
grant execute on function public.natal_transparencia(text) to anon, authenticated;

select 'ok' as carretinha_010;
