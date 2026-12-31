-- =====================================================================
-- OrçaSempre — Documentos legais: assinatura paga só por Pix (temporário)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Rode DEPOIS do 010_legal_seed.sql (e do 011, se usar). Pode rodar mais de uma vez (não duplica).
--
-- Publica uma NOVA VERSÃO dos Termos, da Privacidade e do Cancelamento, copiando a última
-- e trocando só os trechos que falam de cartão de crédito. As versões antigas continuam guardadas.
-- Se o texto já não fala de cartão, nada acontece.
-- Os Termos pedem novo aceite (mudou a forma de pagamento); os outros dois não pedem.
--
-- Quando voltar a aceitar cartão (depois da PJ): publique novas versões falando do cartão
-- pela área admin (/admin/documentos) ou peça um SQL novo.
-- ATENÇÃO: textos são minutas. Peça para um advogado revisar antes de abrir para o público.
-- =====================================================================

-- Termos de Uso
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$A assinatura passa a ser paga somente por Pix.$t$, true
from public.documentos_legais d
cross join lateral (select replace(replace(replace(d.conteudo,
      $t$- Formas de pagamento: cartão de crédito ou Pix, processados pelo **Asaas**, instituição de pagamento parceira. Os dados do cartão são digitados diretamente na página do Asaas: o OrçaFácil não recebe nem guarda esses dados.$t$,
      $t$- Forma de pagamento: **Pix**, gerado pelo **Asaas**, instituição de pagamento parceira. O OrçaSempre não recebe nem guarda dados da sua conta bancária.$t$),
      $t$- No cartão de crédito, cada renovação é cobrada no cartão informado, conforme as regras do Asaas.$t$ || E'\n', ''),
      $t$- No cartão de crédito, a mensalidade é cobrada no cartão informado, conforme as regras do Asaas.$t$ || E'\n', '') as conteudo) novo
where d.tipo = $t$termos$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$termos$t$)
  and d.conteudo like $t$%cartão de crédito%$t$
  and novo.conteudo not like $t$%cartão de crédito%$t$;

-- Política de Privacidade
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$A assinatura passa a ser paga somente por Pix.$t$, false
from public.documentos_legais d
cross join lateral (select replace(d.conteudo,
      $t$- **Dados do cartão de crédito nunca passam pelo OrçaFácil:** são digitados diretamente na página do Asaas.$t$,
      $t$- **Dados bancários não passam pelo OrçaSempre:** o Pix é pago no app do seu banco, pela cobrança gerada pelo Asaas.$t$) as conteudo) novo
where d.tipo = $t$privacidade$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$privacidade$t$)
  and d.conteudo like $t$%cartão de crédito%$t$
  and novo.conteudo not like $t$%cartão de crédito%$t$;

-- Regras de Cancelamento
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$O reembolso é feito por Pix.$t$, false
from public.documentos_legais d
cross join lateral (select replace(d.conteudo,
      $t$- O reembolso é feito pelo Asaas: no cartão, aparece como estorno na fatura, conforme o prazo da operadora; no Pix, o valor volta para a conta de onde saiu.$t$,
      $t$- O reembolso é feito pelo Asaas, por Pix: o valor volta para a conta de onde saiu.$t$) as conteudo) novo
where d.tipo = $t$cancelamento$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$cancelamento$t$)
  and d.conteudo like $t$%no cartão, aparece como estorno%$t$
  and novo.conteudo not like $t$%no cartão, aparece como estorno%$t$;

-- Conferência: mostra a versão atual de cada documento e se ainda fala de cartão.
select tipo, versao, (conteudo like '%cartão de crédito%' or conteudo like '%no cartão, aparece%') as ainda_fala_de_cartao
from public.documentos_legais d
where versao = (select max(versao) from public.documentos_legais x where x.tipo = d.tipo)
order by tipo;
