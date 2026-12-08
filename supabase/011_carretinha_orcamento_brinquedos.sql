-- ============================================================
-- Carretinha de Natal · 011 — Orçamento de Brinquedos
-- Rode no SQL Editor do Supabase (depois dos scripts 003 a 010).
-- Só acrescenta; nada é apagado. Pode rodar mais de uma vez.
-- ============================================================
set search_path to public;

-- ---------- 1. Orçamento e divisão (no grupo) ----------
alter table natal_grupos add column if not exists brinq_orcamento numeric(12,2) not null default 2000;
alter table natal_grupos add column if not exists brinq_pct_menino numeric(5,2) not null default 40;
alter table natal_grupos add column if not exists brinq_pct_menina numeric(5,2) not null default 40;
-- unissex = 100 − menino − menina

-- ---------- 2. Brinquedos cotados ----------
create table if not exists natal_brinquedos (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null default public.natal_meu_grupo() references public.natal_grupos(id) on delete cascade,
  nome text not null,
  categoria text not null default 'unissex' check (categoria in ('menino', 'menina', 'unissex')),
  loja text,
  preco numeric(12,2) not null default 0 check (preco >= 0),
  preco_vista numeric(12,2) check (preco_vista >= 0),
  quantidade int not null default 0 check (quantidade >= 0),
  incluir boolean not null default true,        -- entra na distribuição automática
  comprado boolean not null default false,
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists natal_brinquedos_grupo_idx on natal_brinquedos(grupo_id, categoria);

-- ---------- 3. RLS: todos da equipe veem; admin e financeiro editam ----------
alter table natal_brinquedos enable row level security;
drop policy if exists natal_brinquedos_sel on natal_brinquedos;
drop policy if exists natal_brinquedos_ins on natal_brinquedos;
drop policy if exists natal_brinquedos_upd on natal_brinquedos;
drop policy if exists natal_brinquedos_del on natal_brinquedos;
create policy natal_brinquedos_sel on natal_brinquedos for select to authenticated using (grupo_id = public.natal_meu_grupo() and public.natal_papel() is not null);
create policy natal_brinquedos_ins on natal_brinquedos for insert to authenticated with check (grupo_id = public.natal_meu_grupo() and public.natal_pode('despesas'));
create policy natal_brinquedos_upd on natal_brinquedos for update to authenticated using (grupo_id = public.natal_meu_grupo() and public.natal_pode('despesas')) with check (grupo_id = public.natal_meu_grupo());
create policy natal_brinquedos_del on natal_brinquedos for delete to authenticated using (grupo_id = public.natal_meu_grupo() and public.natal_pode('despesas'));
drop trigger if exists natal_brinquedos_log on natal_brinquedos;
create trigger natal_brinquedos_log after insert or update or delete on natal_brinquedos for each row execute function public.natal_log();
drop trigger if exists natal_brinquedos_touch on natal_brinquedos;
create trigger natal_brinquedos_touch before update on natal_brinquedos for each row execute function public.natal_touch();
grant select, insert, update, delete on natal_brinquedos to authenticated;
revoke all on natal_brinquedos from anon;
