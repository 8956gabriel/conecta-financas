-- Conecta Finanças · 015 — Reforma da casa: forma de pagamento em cada pagamento (Pix, Dinheiro…)
-- Os pagamentos avulsos usam a tabela reforma_parcelas, com numero acima de 1000.
-- Só acrescenta uma coluna; pode rodar de novo.
alter table public.reforma_parcelas add column if not exists pagamento text;
notify pgrst, 'reload schema';
