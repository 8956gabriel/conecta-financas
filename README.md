# Plataforma da Paróquia Nossa Senhora do Rocio — Ivatuba-PR

Site público (cada parte com link próprio) + painel dos coordenadores (`/admin`).

- Páginas: `/`, `/missas`, `/eventos`, `/pastorais`, `/agendamentos`, `/dizimo`, `/avisos`, `/contato`, `/admin`
- O conteúdo das páginas fica em `src/*.html`; rode `python3 gerar.py` para gerar os `.html` da raiz.
- Banco: Supabase, tabelas com prefixo `rocio_` (script em `supabase/001_plataforma_rocio.sql`).

Desenvolvedor: Gabriel Oliveira
