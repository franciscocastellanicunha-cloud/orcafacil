-- =====================================================================
-- DESFAZ o 010_legal.sql (e o 010_legal_seed.sql).
-- ATENÇÃO: apaga TODOS os documentos e suas versões, o histórico de aceites,
-- os dados do fornecedor, os registros de cancelamento, os pedidos e a lista de administradores.
-- Assinaturas e cobranças continuam; só perdem as colunas novas (forma, datas, pagador).
-- DEPOIS, rode de novo o 009_assinatura.sql (volta a função do aviso do Asaas como era).
-- =====================================================================

drop trigger if exists registrar_aceite_do_cadastro on auth.users;
drop function if exists public.registrar_aceite_do_cadastro();

drop trigger if exists arquivar_cobranca on public.assinatura_cobrancas;
drop function if exists public.arquivar_cobranca();
drop table if exists public.cobrancas_arquivadas;
drop table if exists public.registro_admin;
drop table if exists public.solicitacoes;
drop table if exists public.cancelamentos;
drop table if exists public.aceites;
drop table if exists public.documentos_legais;
drop table if exists public.fornecedor;

drop function if exists public.responder_solicitacao(uuid, text, text);
drop function if exists public.registrar_aceite(text, text, text);
drop function if exists public.aceites_pendentes();
drop function if exists public.versao_exigida(text);
drop function if exists public.publicar_documento(text, text, text, text, boolean);
drop function if exists public.registrar_pagador(uuid, text, text);
drop function if exists public.registrar_acao_admin();
drop function if exists public.fornecedor_quem_atualizou();

drop policy if exists "assinatura_cobrancas: admin vê" on public.assinatura_cobrancas;
drop policy if exists "assinaturas: admin vê" on public.assinaturas;
drop policy if exists "perfis: admin vê" on public.perfis;

drop table if exists public.administradores;
drop function if exists public.eh_admin();

alter table public.assinatura_cobrancas
  drop column if exists forma,
  drop column if exists pago_em,
  drop column if exists confirmado_em,
  drop column if exists estornado_em,
  drop column if exists comprovante_asaas;

alter table public.assinaturas
  drop column if exists pagador_nome,
  drop column if exists pagador_documento;

-- Volta a regra original do 008 (pagamento impede apagar a cobrança na hora).
alter table public.pagamentos drop constraint if exists pagamentos_recebimento_id_fkey;
alter table public.pagamentos
  add constraint pagamentos_recebimento_id_fkey
  foreign key (recebimento_id) references public.orcamento_recebimentos (id) on delete restrict;
