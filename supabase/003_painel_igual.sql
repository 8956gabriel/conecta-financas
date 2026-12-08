-- ============================================================
-- Plataforma da Paróquia Nossa Senhora do Rocio — 003
-- Painel igual ao do site antigo: perfis (Administrador, Padre, Secretário,
-- PASCOM e cada pastoral), membros, horários, liturgia diária, calendário,
-- novenas, festa da padroeira e escalas salvas. Pode rodar de novo.
-- ============================================================
set search_path to public;

-- ---------- Perfis dos usuários do painel ----------
alter table rocio_admins add column if not exists perfil text not null default 'admin';
alter table rocio_admins add column if not exists pastoral text;      -- nome da pastoral (perfis de pastoral)
alter table rocio_admins add column if not exists ativo boolean not null default true;

-- gestor = Administrador, Padre, Secretário(a) ou PASCOM: mexe em tudo
create or replace function public.rocio_eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rocio_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
                 and ativo and perfil in ('admin', 'padre', 'secretario', 'pascom'))
$$;
-- qualquer usuário do painel (inclui coordenadores de pastoral)
create or replace function public.rocio_eh_usuario() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rocio_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and ativo)
$$;
create or replace function public.rocio_minha_pastoral() returns text
language sql stable security definer set search_path = public as $$
  select pastoral from rocio_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and ativo limit 1
$$;
grant execute on function public.rocio_eh_usuario(), public.rocio_minha_pastoral() to anon, authenticated;

-- cada um vê o próprio cadastro (para o painel saber o perfil)
drop policy if exists rocio_admins_eu on rocio_admins;
create policy rocio_admins_eu on rocio_admins for select to authenticated using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- coordenador de pastoral pode editar o horário da própria pastoral
drop policy if exists rocio_pastorais_minha on rocio_pastorais;
create policy rocio_pastorais_minha on rocio_pastorais for update to authenticated
  using (nome = public.rocio_minha_pastoral()) with check (nome = public.rocio_minha_pastoral());

-- ---------- Membros das pastorais ----------
create table if not exists rocio_membros (
  id uuid primary key default gen_random_uuid(),
  pastoral text not null,
  nome text not null,
  funcao text,
  telefone text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table rocio_membros enable row level security;
drop policy if exists rocio_membros_gestor on rocio_membros;
drop policy if exists rocio_membros_minha on rocio_membros;
create policy rocio_membros_gestor on rocio_membros for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin());
create policy rocio_membros_minha on rocio_membros for all to authenticated
  using (pastoral = public.rocio_minha_pastoral()) with check (pastoral = public.rocio_minha_pastoral());
grant select, insert, update, delete on rocio_membros to authenticated;
revoke all on rocio_membros from anon;

-- ---------- Escalas salvas (públicas quando publicadas) ----------
create table if not exists rocio_escalas (
  id uuid primary key default gen_random_uuid(),
  pastoral text,                 -- vazio = escala geral
  titulo text not null,
  mes int, ano int,
  dados jsonb not null default '[]'::jsonb,   -- [{data, hora, funcoes: {Leitores: "Ana, João"}}]
  publicado boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- Liturgia diária (opcional, preenchida no painel) ----------
create table if not exists rocio_liturgia (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  titulo text,
  cor text,
  leitura1 text,
  salmo text,
  leitura2 text,
  evangelho text,
  reflexao text,
  publicado boolean not null default true
);

-- ---------- Calendário litúrgico (datas da paróquia, além das da Igreja) ----------
create table if not exists rocio_calendario (
  id uuid primary key default gen_random_uuid(),
  mmdd text not null check (mmdd ~ '^[0-1][0-9]-[0-3][0-9]$'),
  nome text not null,
  tipo text not null default 'M' check (tipo in ('S', 'F', 'M')),
  cor text,
  descricao text,
  publicado boolean not null default true
);

-- ---------- Novenas ----------
create table if not exists rocio_novenas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  periodo text,
  descricao text,
  como_rezar text,
  ordem int default 0,
  publicado boolean not null default true
);
insert into rocio_novenas (nome, periodo, descricao, como_rezar, ordem)
select * from (values
  ('Novena de Nossa Senhora do Rocio', 'Nossa Senhora do Rocio — 6 a 14 de novembro', 'Preparação para a Festa da Padroeira, no dia 15 de novembro.', E'Todos os dias:\n1. Sinal da cruz.\n2. Leitura e meditação do tema do dia (veja a programação na página da Padroeira).\n3. Rezar 3 Ave-Marias.\n4. Oração a Nossa Senhora do Rocio.\n5. Fazer o seu pedido com fé.\n6. Pai-Nosso, Ave-Maria e Glória.', 1),
  ('Novena de Natal', 'Menino Jesus — 16 a 24 de dezembro', 'Nove dias de preparação para o nascimento do Senhor, em família ou na comunidade.', E'Todos os dias:\n1. Sinal da cruz e canto de Advento.\n2. Leitura de um trecho do Evangelho da infância de Jesus (Lc 1–2; Mt 1–2).\n3. Momento de silêncio e partilha em família.\n4. Preces espontâneas.\n5. Pai-Nosso, Ave-Maria e Glória.', 2),
  ('Novena do Espírito Santo', 'Espírito Santo — antes de Pentecostes', 'A primeira novena da Igreja: os apóstolos com Maria esperando o Espírito Santo (At 1,14).', E'Todos os dias:\n1. Sinal da cruz.\n2. "Vinde, Espírito Santo, enchei os corações dos vossos fiéis e acendei neles o fogo do vosso amor."\n3. Meditar um dom do Espírito Santo por dia.\n4. Pai-Nosso, Ave-Maria e Glória.', 3)
) v(nome, periodo, descricao, como_rezar, ordem)
where not exists (select 1 from rocio_novenas);

-- ---------- Programação da Festa da Padroeira ----------
create table if not exists rocio_festa (
  id uuid primary key default gen_random_uuid(),
  dia text not null,          -- ex.: 06/11
  titulo text not null,
  horario text,
  descricao text,
  ordem int default 0,
  publicado boolean not null default true
);
insert into rocio_festa (dia, titulo, horario, descricao, ordem)
select * from (values
  ('06/11', 'Início da Novena', '19h', '1º dia da Novena de Nossa Senhora do Rocio. Santa Missa e oração da novena.', 1),
  ('07/11', '2º Dia da Novena', '19h', 'Missa e novena. Tema: A fé de Maria.', 2),
  ('08/11', '3º Dia da Novena', '19h', 'Missa e novena. Tema: A humildade de Maria.', 3),
  ('09/11', '4º Dia da Novena', '19h', 'Missa e novena. Tema: Maria, Mãe da Esperança.', 4),
  ('10/11', '5º Dia da Novena', '19h', 'Missa e novena. Tema: Maria ao pé da Cruz.', 5),
  ('11/11', '6º Dia da Novena', '19h', 'Missa e novena. Tema: Maria, Mãe da Igreja.', 6),
  ('12/11', '7º Dia da Novena', '19h', 'Missa e novena. Tema: O Rosário e a oração.', 7),
  ('13/11', '8º Dia da Novena', '19h', 'Missa e novena. Tema: Maria e a família.', 8),
  ('14/11', '9º Dia da Novena — Véspera', '19h', 'Último dia da novena. Vigília de oração. Procissão luminosa pelas ruas de Ivatuba. Consagração a Nossa Senhora do Rocio.', 9),
  ('15/11', 'FESTA DA PADROEIRA', '8h / 10h / 19h', 'Dia solene! Missas festivas às 8h, 10h e 19h (Missa Solene). Procissão com a imagem de Nossa Senhora do Rocio. Quermesse, barracas de comidas típicas, apresentações culturais, bênção solene e fogos.', 10)
) v(dia, titulo, horario, descricao, ordem)
where not exists (select 1 from rocio_festa);

-- ---------- Segurança das tabelas novas de conteúdo ----------
do $$
declare t text;
begin
  foreach t in array array['rocio_escalas','rocio_liturgia','rocio_calendario','rocio_novenas','rocio_festa'] loop
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_ler on public.%1$s', t);
    execute format('drop policy if exists %1$s_admin on public.%1$s', t);
    execute format('create policy %1$s_ler on public.%1$s for select to anon, authenticated using (publicado or public.rocio_eh_usuario())', t);
    execute format('create policy %1$s_admin on public.%1$s for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin())', t);
    execute format('grant select on public.%1$s to anon', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
  end loop;
end $$;
-- coordenador de pastoral salva a escala da própria pastoral
drop policy if exists rocio_escalas_minha on rocio_escalas;
create policy rocio_escalas_minha on rocio_escalas for all to authenticated
  using (pastoral = public.rocio_minha_pastoral()) with check (pastoral = public.rocio_minha_pastoral());
