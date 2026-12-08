-- ============================================================
-- Plataforma da Paróquia Nossa Senhora do Rocio — Ivatuba-PR
-- Rode no SQL Editor do Supabase. Só cria o que falta; pode rodar de novo.
-- Tudo com prefixo rocio_ (não mexe nas tabelas de outros projetos).
-- ============================================================
set search_path to public;

-- ---------- Coordenadores (quem entra no painel) ----------
create table if not exists rocio_admins (
  email text primary key,
  nome text,
  criado_em timestamptz not null default now()
);
create or replace function public.rocio_eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rocio_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;
grant execute on function public.rocio_eh_admin() to anon, authenticated;
-- primeiro coordenador (troque pelo seu e-mail):
-- insert into rocio_admins (email, nome) values ('seu-email@exemplo.com', 'Seu nome') on conflict do nothing;

-- ---------- Configurações (pároco, endereço, PIX, WhatsApp…) ----------
create table if not exists rocio_config (
  chave text primary key,
  valor text
);
insert into rocio_config (chave, valor) values
  ('paroco', ''),
  ('endereco', 'Praça XV de Novembro, Ivatuba – PR'),
  ('whatsapp', '5544998860982'),
  ('instagram', 'rocioivatuba'),
  ('secretaria', ''),
  ('pix_chave', ''),
  ('pix_nome', 'Paróquia Nossa Senhora do Rocio'),
  ('imagem_capa', ''),
  ('dizimo_texto', 'O dízimo é a nossa partilha com a comunidade, sinal de gratidão a Deus. Cadastre-se como dizimista e receba os avisos da paróquia.')
on conflict do nothing;

-- ---------- Avisos ----------
create table if not exists rocio_avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text,
  data date default current_date,
  destaque boolean not null default false,
  publicado boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- Horários fixos de missa ----------
create table if not exists rocio_missas (
  id uuid primary key default gen_random_uuid(),
  dia_semana int not null check (dia_semana between 0 and 6),   -- 0 = domingo
  hora time not null,
  local text default 'Igreja Matriz',
  observacao text,
  publicado boolean not null default true
);

-- ---------- Eventos, festas e retiros ----------
create table if not exists rocio_eventos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'evento' check (tipo in ('evento', 'festa', 'retiro', 'celebracao')),
  titulo text not null,
  data date,
  hora time,
  local text,
  descricao text,
  valor numeric(10,2) default 0,          -- valor do convite / inscrição (0 = gratuito)
  vagas int,                              -- vazio = sem limite
  inscricoes_abertas boolean not null default false,
  publicado boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- Pastorais e grupos ----------
create table if not exists rocio_pastorais (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  dia_horario text,
  local text,
  coordenador text,
  contato text,
  ordem int default 0,
  publicado boolean not null default true
);
insert into rocio_pastorais (nome, dia_horario, local, ordem)
select * from (values
  ('Grupo de Oração', 'Sextas, 19h', 'Salão Paroquial', 1),
  ('Terço dos Homens', 'Quartas, 19h30', 'Igreja Matriz', 2),
  ('Mães que Oram', '', '', 3),
  ('Pastoral da Família', '', '', 4),
  ('Catequese', 'Sábados, 15h', 'Salão Paroquial', 5),
  ('Pascom — Pastoral da Comunicação', '', '', 6)
) v(nome, dia_horario, local, ordem)
where not exists (select 1 from rocio_pastorais);

insert into rocio_missas (dia_semana, hora, local)
select * from (values (0, '08:00'::time, 'Igreja Matriz'), (0, '19:00'::time, 'Igreja Matriz')) v(d, h, l)
where not exists (select 1 from rocio_missas);

-- ---------- Pedidos do público (só o painel vê) ----------
create table if not exists rocio_agendamentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('confissao', 'batismo', 'catequese', 'casamento', 'visita', 'outro')),
  nome text not null,
  telefone text not null,
  data_preferida date,
  horario_preferido text,
  detalhes text,
  status text not null default 'pendente' check (status in ('pendente', 'confirmado', 'concluido', 'cancelado')),
  resposta text,
  criado_em timestamptz not null default now()
);

create table if not exists rocio_dizimistas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text not null,
  endereco text,
  comunidade text,
  nascimento date,
  aceita_avisos boolean not null default true,
  ativo boolean not null default true,
  observacao text,
  criado_em timestamptz not null default now()
);

create table if not exists rocio_inscricoes (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references rocio_eventos(id) on delete cascade,
  nome text not null,
  telefone text not null,
  quantidade int not null default 1 check (quantidade between 1 and 50),
  observacao text,
  pago boolean not null default false,
  presente boolean not null default false,
  criado_em timestamptz not null default now()
);

-- ---------- Segurança (RLS) ----------
do $$
declare t text;
begin
  -- conteúdo: público lê o que está publicado; coordenadores fazem tudo
  foreach t in array array['rocio_avisos','rocio_missas','rocio_eventos','rocio_pastorais'] loop
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_ler on public.%1$s', t);
    execute format('drop policy if exists %1$s_admin on public.%1$s', t);
    execute format('create policy %1$s_ler on public.%1$s for select to anon, authenticated using (publicado or public.rocio_eh_admin())', t);
    execute format('create policy %1$s_admin on public.%1$s for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin())', t);
    execute format('grant select on public.%1$s to anon', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
  end loop;
  -- pedidos: público só envia; coordenadores veem e editam
  foreach t in array array['rocio_agendamentos','rocio_dizimistas','rocio_inscricoes'] loop
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_enviar on public.%1$s', t);
    execute format('drop policy if exists %1$s_admin on public.%1$s', t);
    execute format('create policy %1$s_enviar on public.%1$s for insert to anon, authenticated with check (true)', t);
    execute format('create policy %1$s_admin on public.%1$s for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin())', t);
    execute format('grant insert on public.%1$s to anon', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
  end loop;
end $$;

-- pedidos públicos sempre entram como pendentes / não pagos
create or replace function public.rocio_pedido_antes() returns trigger language plpgsql as $$
begin
  if not public.rocio_eh_admin() then
    if tg_table_name = 'rocio_agendamentos' then new.status := 'pendente'; new.resposta := null; end if;
    if tg_table_name = 'rocio_inscricoes' then new.pago := false; new.presente := false; end if;
    if tg_table_name = 'rocio_dizimistas' then new.ativo := true; end if;
  end if;
  return new;
end $$;
drop trigger if exists rocio_agendamentos_antes on rocio_agendamentos;
create trigger rocio_agendamentos_antes before insert on rocio_agendamentos for each row execute function public.rocio_pedido_antes();
drop trigger if exists rocio_inscricoes_antes on rocio_inscricoes;
create trigger rocio_inscricoes_antes before insert on rocio_inscricoes for each row execute function public.rocio_pedido_antes();
drop trigger if exists rocio_dizimistas_antes on rocio_dizimistas;
create trigger rocio_dizimistas_antes before insert on rocio_dizimistas for each row execute function public.rocio_pedido_antes();

-- inscrição só em evento publicado com inscrições abertas
drop policy if exists rocio_inscricoes_enviar on rocio_inscricoes;
create policy rocio_inscricoes_enviar on rocio_inscricoes for insert to anon, authenticated
  with check (exists (select 1 from rocio_eventos e where e.id = evento_id and e.publicado and e.inscricoes_abertas));

-- configurações: público lê; coordenadores editam
alter table rocio_config enable row level security;
drop policy if exists rocio_config_ler on rocio_config;
drop policy if exists rocio_config_admin on rocio_config;
create policy rocio_config_ler on rocio_config for select to anon, authenticated using (true);
create policy rocio_config_admin on rocio_config for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin());
grant select on rocio_config to anon;
grant select, insert, update, delete on rocio_config to authenticated;

-- coordenadores: só coordenadores veem e cadastram outros
alter table rocio_admins enable row level security;
drop policy if exists rocio_admins_admin on rocio_admins;
create policy rocio_admins_admin on rocio_admins for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin());
grant select, insert, update, delete on rocio_admins to authenticated;
revoke all on rocio_admins from anon;

-- vagas restantes por evento (sem expor quem se inscreveu)
create or replace function public.rocio_vagas(p_evento uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when e.vagas is null then null else greatest(0, e.vagas - coalesce((select sum(quantidade) from rocio_inscricoes i where i.evento_id = e.id), 0))::int end
  from rocio_eventos e where e.id = p_evento and e.publicado
$$;
grant execute on function public.rocio_vagas(uuid) to anon, authenticated;
