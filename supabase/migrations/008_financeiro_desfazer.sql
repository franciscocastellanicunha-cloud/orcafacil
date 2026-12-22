-- =====================================================================
-- DESFAZ o 008_financeiro.sql.
-- ATENÇÃO: apaga TODOS os pagamentos registrados, despesas, aprovações
-- e ajustes do financeiro. Orçamentos e itens não são tocados.
-- Depois, rode de novo o 007_finalizar_orcamento.sql (volta a função de salvar sem a trava).
-- =====================================================================

drop function if exists public.aprovar_orcamento(uuid, date);
drop function if exists public.desfazer_aprovacao(uuid);
drop table if exists public.pagamentos;
drop table if exists public.despesas;

alter table public.orcamentos drop column if exists aprovado_em;

alter table public.configuracoes_negocio
  drop column if exists taxa_credito,
  drop column if exists taxa_debito,
  drop column if exists reserva_percentual,
  drop column if exists meta_mensal_centavos,
  drop column if exists limite_mei_centavos;
