-- ============================================================
-- Conecta Finanças · 013 — Reforma da casa
-- Orçamentos (depósito, pedreiro, vidro, calha e rufo…), entrada,
-- parcelamento e situação de cada um. Dados separados por casal.
-- Rode no SQL Editor do Supabase. Só acrescenta; pode rodar de novo.
-- ============================================================
set search_path to public;

create table if not exists reforma_itens (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal() references public.casais(id) on delete cascade,
  categoria text not null default 'outro',          -- deposito | pedreiro | vidro | calha | outro
  fornecedor text,                                   -- nome do depósito, do pedreiro, da vidraçaria…
  descricao text,                                    -- descrição do orçamento
  valor_total numeric(12,2) not null default 0 check (valor_total >= 0),
  entrada numeric(12,2) not null default 0 check (entrada >= 0),
  entrada_data date,
  entrada_paga boolean not null default false,
  num_parcelas int not null default 0 check (num_parcelas between 0 and 120),
  valor_parcela numeric(12,2) not null default 0 check (valor_parcela >= 0),
  primeiro_vencimento date,
  situacao text not null default 'orcando',          -- orcando | aprovado | em_andamento | concluido | cancelado
  observacao text,
  created_at timestamptz not null default now()
);
create index if not exists reforma_itens_casal_idx on reforma_itens(casal_id);

create table if not exists reforma_parcelas (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal() references public.casais(id) on delete cascade,
  item_id uuid not null references public.reforma_itens(id) on delete cascade,
  numero int not null,
  vencimento date,
  valor numeric(12,2) not null default 0,
  pago boolean not null default false,
  data_pagamento date,
  created_at timestamptz not null default now(),
  unique (item_id, numero)
);
create index if not exists reforma_parcelas_item_idx on reforma_parcelas(item_id);

alter table reforma_itens enable row level security;
alter table reforma_parcelas enable row level security;
do $$
declare t text;
begin
  foreach t in array array['reforma_itens','reforma_parcelas'] loop
    execute format('drop policy if exists %1$s_all on public.%1$s', t);
    execute format('create policy %1$s_all on public.%1$s for all to authenticated
                    using (casal_id = public.meu_casal())
                    with check (casal_id = public.meu_casal())', t);
  end loop;
end $$;
grant select, insert, update, delete on public.reforma_itens, public.reforma_parcelas to authenticated;
revoke all on public.reforma_itens, public.reforma_parcelas from anon;
