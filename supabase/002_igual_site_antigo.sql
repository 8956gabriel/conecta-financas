-- ============================================================
-- Plataforma da Paróquia Nossa Senhora do Rocio — 002
-- Conteúdo igual ao site antigo: notícias, pastorais, missas da semana,
-- secretaria, dados do dízimo e galeria de fotos. Pode rodar de novo.
-- ============================================================
set search_path to public;

-- ---------- Notícias (usa a tabela de avisos) ----------
alter table rocio_avisos add column if not exists categoria text;
insert into rocio_avisos (titulo, texto, data, categoria)
select * from (values
  ('Preparativos para a Festa da Padroeira 2026', 'A comunidade já se mobiliza para a grande celebração em honra a Nossa Senhora do Rocio, que acontecerá em novembro.', date '2026-08-15', 'Festa'),
  ('Novas turmas de Catequese abrem inscrições', 'As inscrições para as novas turmas de catequese de Primeira Eucaristia e Crisma estão abertas na secretaria paroquial.', date '2026-08-10', 'Formação'),
  ('Campanha de arrecadação de alimentos', 'A Pastoral Social realiza campanha para arrecadar alimentos não perecíveis para famílias em situação de vulnerabilidade.', date '2026-08-05', 'Social'),
  ('Terço dos Homens completa 5 anos', 'O grupo Terço dos Homens celebra 5 anos de atividades na paróquia com missa especial de ação de graças.', date '2026-07-28', 'Pastoral'),
  ('Reforma do Salão Paroquial é concluída', 'Após meses de obras, o salão paroquial foi totalmente reformado e já está disponível para as atividades da comunidade.', date '2026-07-20', 'Infraestrutura'),
  ('Grupo de Oração retoma encontros presenciais', 'O Grupo de Oração Carismático retoma seus encontros presenciais todas as sextas-feiras no salão paroquial.', date '2026-07-15', 'Pastoral')
) v(titulo, texto, data, categoria)
where not exists (select 1 from rocio_avisos);

-- ---------- Pastorais e movimentos do site antigo ----------
delete from rocio_pastorais where nome in ('Pascom — Pastoral da Comunicação', 'Grupo de Oração') and coordenador is null and contato is null and descricao is null;
insert into rocio_pastorais (nome, descricao, ordem)
select v.nome, v.descricao, v.ordem from (values
  ('Pastoral da Comunicação (PASCOM)', 'Responsável pela comunicação interna e externa da paróquia, produção de conteúdo e gestão das redes sociais.', 1),
  ('Catequese', 'Formação catequética para crianças, jovens e adultos que desejam receber os sacramentos da iniciação cristã.', 2),
  ('Liturgia', 'Cuida das celebrações litúrgicas, canto, leituras e preparação do ambiente para as missas.', 3),
  ('Ministros da Eucaristia', 'Ministros extraordinários que auxiliam na distribuição da Sagrada Comunhão durante as celebrações.', 4),
  ('Terço dos Homens', 'Grupo de oração masculino que se reúne semanalmente para rezar o terço e partilhar a fé.', 5),
  ('Grupo de Oração Água Viva – RCC', 'Grupo carismático de oração, louvor e evangelização da Renovação Carismática Católica.', 6),
  ('Grupo de Jovens', 'Espaço de formação, convivência e evangelização para os jovens da comunidade.', 7),
  ('Pastoral da Família', 'Acompanhamento e formação de casais e famílias da comunidade paroquial.', 8),
  ('Pastoral do Batismo', 'Prepara as famílias para o sacramento do Batismo, com encontros de formação e orientação.', 9),
  ('Mães que Oram', 'Grupo de mães que se reúnem para orar pelos filhos, pela família e pela comunidade.', 10),
  ('Santo Rosário', 'Grupo dedicado à oração do Santo Rosário, meditando os mistérios da vida de Cristo e Maria.', 11),
  ('Adoração ao Santíssimo', 'Momentos de adoração e contemplação diante do Santíssimo Sacramento exposto.', 12)
) v(nome, descricao, ordem)
where not exists (select 1 from rocio_pastorais p where p.nome = v.nome);
update rocio_pastorais p set descricao = v.descricao, ordem = v.ordem
from (values ('Catequese', 'Formação catequética para crianças, jovens e adultos que desejam receber os sacramentos da iniciação cristã.', 2),
             ('Terço dos Homens', 'Grupo de oração masculino que se reúne semanalmente para rezar o terço e partilhar a fé.', 5),
             ('Pastoral da Família', 'Acompanhamento e formação de casais e famílias da comunidade paroquial.', 8),
             ('Mães que Oram', 'Grupo de mães que se reúnem para orar pelos filhos, pela família e pela comunidade.', 10)) v(nome, descricao, ordem)
where p.nome = v.nome and p.descricao is null;

-- ---------- Missas de segunda a sábado, 19h ----------
insert into rocio_missas (dia_semana, hora, local)
select d, '19:00'::time, 'Paróquia Nossa Senhora do Rocio' from generate_series(1, 6) d
where not exists (select 1 from rocio_missas m where m.dia_semana = d);
update rocio_missas set local = 'Paróquia Nossa Senhora do Rocio' where local = 'Igreja Matriz' and dia_semana = 0;

-- ---------- Secretaria e dados do dízimo ----------
insert into rocio_config (chave, valor) values ('banco', ''), ('agencia', ''), ('conta', ''), ('cnpj', ''), ('pix_tipo', '') on conflict do nothing;
update rocio_config set valor = E'Segunda a Sexta: 08h às 11h | 14h às 17h\nSábado: 08h às 11h\nDomingo: Fechado' where chave = 'secretaria' and coalesce(valor, '') = '';

-- ---------- Galeria de fotos ----------
create table if not exists rocio_galeria (
  id uuid primary key default gen_random_uuid(),
  titulo text,
  categoria text,
  data date,
  caminho text,          -- arquivo no Storage (bucket rocio-galeria)
  url_externa text,      -- ou um link de imagem
  publicado boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table rocio_galeria enable row level security;
drop policy if exists rocio_galeria_ler on rocio_galeria;
drop policy if exists rocio_galeria_admin on rocio_galeria;
create policy rocio_galeria_ler on rocio_galeria for select to anon, authenticated using (publicado or public.rocio_eh_admin());
create policy rocio_galeria_admin on rocio_galeria for all to authenticated using (public.rocio_eh_admin()) with check (public.rocio_eh_admin());
grant select on rocio_galeria to anon;
grant select, insert, update, delete on rocio_galeria to authenticated;

insert into storage.buckets (id, name, public) values ('rocio-galeria', 'rocio-galeria', true) on conflict (id) do nothing;
drop policy if exists rocio_galeria_arq_ler on storage.objects;
drop policy if exists rocio_galeria_arq_enviar on storage.objects;
drop policy if exists rocio_galeria_arq_apagar on storage.objects;
create policy rocio_galeria_arq_ler on storage.objects for select to anon, authenticated using (bucket_id = 'rocio-galeria');
create policy rocio_galeria_arq_enviar on storage.objects for insert to authenticated with check (bucket_id = 'rocio-galeria' and public.rocio_eh_admin());
create policy rocio_galeria_arq_apagar on storage.objects for delete to authenticated using (bucket_id = 'rocio-galeria' and public.rocio_eh_admin());
