-- Conecta Finanças · 014 — Reforma da casa: forma de pagamento (Pix, Dinheiro, Cartão…)
-- Só acrescenta uma coluna; pode rodar de novo.
alter table public.reforma_itens add column if not exists pagamento text;
notify pgrst, 'reload schema';
