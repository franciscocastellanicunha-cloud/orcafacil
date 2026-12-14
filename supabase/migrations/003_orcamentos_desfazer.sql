-- =====================================================================
-- DESFAZ o 003_orcamentos.sql.
-- ATENÇÃO: apaga TODOS os orçamentos e itens salvos. Só use se tiver certeza.
-- =====================================================================

drop function if exists public.salvar_orcamento(uuid, jsonb, jsonb);
drop table if exists public.orcamento_itens;
drop table if exists public.orcamentos;
