-- =====================================================================
-- DESFAZ o 007_finalizar_orcamento.sql.
-- ATENÇÃO: apaga as configurações de pagamento/PDF e os valores finais
-- (mão de obra, deslocamento, pagamento...) de TODOS os orçamentos.
-- Os itens e o restante dos orçamentos não são tocados.
-- As imagens da apresentação precisam ser apagadas antes em Storage > apresentacoes.
-- =====================================================================

drop function if exists public.salvar_finalizacao(uuid, jsonb, jsonb);
drop table if exists public.orcamento_recebimentos;
drop table if exists public.configuracoes_negocio;

alter table public.orcamentos
  drop column if exists validade,
  drop column if exists mao_obra_centavos,
  drop column if exists deslocamento_centavos,
  drop column if exists nota_fiscal_tipo,
  drop column if exists nota_fiscal_valor,
  drop column if exists condicao_pagamento,
  drop column if exists parcelas,
  drop column if exists primeira_parcela,
  drop column if exists sinal_tipo,
  drop column if exists sinal_valor,
  drop column if exists formas_pagamento,
  drop column if exists incluir_dados_pagamento,
  drop column if exists observacoes,
  drop column if exists pdf_manual,
  drop column if exists pdf_apresentacao,
  drop column if exists pdf_apresentacao_posicao,
  drop column if exists pdf_assinatura,
  drop column if exists cor_destaque,
  drop column if exists total_centavos,
  drop column if exists finalizado_em;

drop policy if exists "apresentacoes: ver a própria pasta" on storage.objects;
drop policy if exists "apresentacoes: enviar na própria pasta" on storage.objects;
drop policy if exists "apresentacoes: apagar da própria pasta" on storage.objects;
delete from storage.buckets where id = 'apresentacoes';
