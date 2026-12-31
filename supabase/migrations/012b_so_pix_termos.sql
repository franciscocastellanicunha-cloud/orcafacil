-- =====================================================================
-- OrçaSempre — Correção do 012: Termos de Uso só com Pix
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Use se, depois do 012_so_pix_documentos.sql, os Termos ainda aparecerem com
-- ainda_fala_de_cartao = true. Pode rodar mais de uma vez (não duplica).
--
-- Procura as linhas de forma mais flexível:
-- - a linha que começa com "- Forma(s) de pagamento:" vira a linha do Pix;
-- - as linhas que começam com "- No cartão de crédito" são retiradas.
-- Só publica a nova versão se, depois da troca, não sobrar nenhuma menção a cartão.
-- Os Termos pedem novo aceite (mudou a forma de pagamento).
-- =====================================================================

insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$A assinatura passa a ser paga somente por Pix.$t$, true
from public.documentos_legais d
cross join lateral (select
    regexp_replace(
      regexp_replace(d.conteudo,
        '- Formas? de pagamento:[^\n]*',
        $t$- Forma de pagamento: **Pix**, gerado pelo **Asaas**, instituição de pagamento parceira. O OrçaSempre não recebe nem guarda dados da sua conta bancária.$t$),
      '- No cartão de crédito[^\n]*\n?', '', 'g') as conteudo) novo
where d.tipo = $t$termos$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$termos$t$)
  and d.conteudo ilike $t$%cartão%$t$
  and novo.conteudo not ilike $t$%cartão%$t$;

-- Conferência (o Supabase mostra só este resultado):
-- "OK: ..." = deu certo. Se aparecerem linhas com "cartão", mande um print para o Claude.
select coalesce(
  (select string_agg(linha, '  ||  ')
     from public.documentos_legais d, regexp_split_to_table(d.conteudo, E'\n') as linha
     where d.tipo = 'termos'
       and d.versao = (select max(versao) from public.documentos_legais where tipo = 'termos')
       and linha ilike '%cartão%'),
  'OK: os Termos não falam mais de cartão (versão ' ||
    (select max(versao) from public.documentos_legais where tipo = 'termos') || ')'
) as resultado;
