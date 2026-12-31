-- =====================================================================
-- OrçaSempre — Termos de Uso e Regras de Cancelamento com o plano anual
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Rode DEPOIS do 011_plano_anual.sql. Pode rodar mais de uma vez (não duplica).
--
-- Publica uma NOVA VERSÃO de cada documento, copiando a última e trocando só os trechos
-- de preço, renovação e reembolso. As versões antigas continuam guardadas.
-- Se o texto já fala do plano anual (você rodou o 010_legal_seed.sql novo), nada acontece.
-- Os Termos pedem novo aceite (mudou condição de preço/reembolso); o Cancelamento não pede.
--
-- ATENÇÃO: textos são minutas. Peça para um advogado revisar antes de abrir para o público.
-- =====================================================================

-- Termos de Uso
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$Novo plano anual com 10% de desconto e regra de reembolso dos meses não usados no plano anual.$t$, true
from public.documentos_legais d
cross join lateral (select replace(replace(replace(replace(replace(d.conteudo,
      $t$- Valor: **{{preco}} por mês**, com orçamentos ilimitados e sem a marca.$t$,
      $t$- Valores: **{{preco}} por mês** (plano mensal) ou **{{preco_anual}} por ano** (plano anual, com {{desconto_anual}}% de desconto, o equivalente a {{preco_anual_mes}} por mês). Os dois têm orçamentos ilimitados e sem a marca.
- O plano anual é cobrado de uma vez, no início de cada ano de assinatura.$t$),
      $t$- A assinatura é mensal e renova automaticamente até você cancelar.$t$,
      $t$- A assinatura renova automaticamente até você cancelar: o plano mensal a cada mês e o plano anual a cada ano.
- Você pode mudar do plano mensal para o anual quando quiser. O anual começa quando o mês já pago terminar.$t$),
      $t$- No cartão de crédito, a mensalidade é cobrada no cartão informado, conforme as regras do Asaas.$t$,
      $t$- No cartão de crédito, cada renovação é cobrada no cartão informado, conforme as regras do Asaas.$t$),
      $t$- No Pix, a cada mês é gerada uma nova cobrança, que aparece em "Minha assinatura" com o link para pagar.$t$,
      $t$- No Pix, a cada renovação (mês ou ano) é gerada uma nova cobrança, que aparece em "Minha assinatura" com o link para pagar.$t$),
      $t$- **Direito de arrependimento:** em até 7 dias depois da primeira contratação da assinatura, você pode pedir o reembolso integral do valor pago (art. 49 do Código de Defesa do Consumidor).$t$,
      $t$- **Direito de arrependimento:** em até 7 dias depois da primeira contratação da assinatura, você pode pedir o reembolso integral do valor pago (art. 49 do Código de Defesa do Consumidor).
- **Plano anual:** se você cancelar depois dos 7 dias, pode pedir a devolução do valor dos meses não usados. Os meses já usados, contando o mês em andamento, são descontados pelo preço do plano mensal ({{preco}} por mês), sem o desconto. Com o reembolso, o acesso ilimitado termina no dia em que ele for feito.$t$) as conteudo) novo
where d.tipo = $t$termos$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$termos$t$)
  and d.conteudo not like $t$%{{preco_anual}}%$t$
  and novo.conteudo like $t$%{{preco_anual}}%$t$;

-- Regras de Cancelamento
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$Regras de reembolso do plano anual.$t$, false
from public.documentos_legais d
cross join lateral (select replace(replace(d.conteudo,
      $t$- Mensalidades ainda não pagas da assinatura são canceladas junto. Nenhuma multa é cobrada.$t$,
      $t$- Cobranças ainda não pagas da assinatura são canceladas junto. Nenhuma multa é cobrada.$t$),
      $t$- **Depois de 7 dias:** o mês em andamento não é devolvido de forma proporcional, e o acesso continua até o fim do período pago.$t$,
      $t$- **Depois de 7 dias, no plano mensal:** o mês em andamento não é devolvido de forma proporcional, e o acesso continua até o fim do período pago.
- **Depois de 7 dias, no plano anual:** você pode pedir a devolução dos meses não usados. Os meses já usados, contando o mês em andamento, são descontados pelo preço do plano mensal ({{preco}} por mês), sem o desconto. Exemplo: cancelando no 3º mês, você recebe {{preco_anual}} menos 3 × {{preco}}. Com o reembolso, o acesso ilimitado termina no dia em que ele for feito. Se não pedir o reembolso, o acesso continua até o fim do ano pago.$t$) as conteudo) novo
where d.tipo = $t$cancelamento$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$cancelamento$t$)
  and d.conteudo not like $t$%{{preco_anual}}%$t$
  and novo.conteudo like $t$%{{preco_anual}}%$t$;

-- Conferência: mostra a versão atual de cada documento.
select tipo, max(versao) as versao_atual from public.documentos_legais group by tipo order by tipo;
