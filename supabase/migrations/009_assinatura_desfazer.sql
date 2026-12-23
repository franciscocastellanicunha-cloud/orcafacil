-- =====================================================================
-- DESFAZ o 009_assinatura.sql.
-- ATENÇÃO: apaga o contador de orçamentos grátis, as assinaturas e as cobranças
-- registradas (no Asaas nada é apagado). Orçamentos e itens não são tocados.
-- Volta a regra antiga: o eletricista cria orçamentos sem limite.
-- =====================================================================

drop function if exists public.marcar_assinatura_cancelada(uuid);
drop function if exists public.registrar_assinatura_asaas(uuid, text, text, text);
drop function if exists public.processar_evento_asaas(text, text, jsonb, jsonb);
drop function if exists public.criar_orcamento(text, text);
drop function if exists public.assinatura_em_dia(uuid);
drop function if exists public.hoje_brasilia();

drop trigger if exists orcamentos_manter_criado_no_gratis on public.orcamentos;
drop function if exists public.manter_criado_no_gratis();
alter table public.orcamentos drop column if exists criado_no_gratis;

drop table if exists public.asaas_eventos;
drop table if exists public.assinatura_cobrancas;
drop table if exists public.assinaturas;

-- Regra antiga de orçamentos: o dono faz tudo, inclusive criar direto.
drop policy if exists "orcamentos: dono vê" on public.orcamentos;
drop policy if exists "orcamentos: dono edita" on public.orcamentos;
drop policy if exists "orcamentos: dono exclui" on public.orcamentos;
drop policy if exists "orcamentos: dono" on public.orcamentos;
create policy "orcamentos: dono" on public.orcamentos
  for all to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);
