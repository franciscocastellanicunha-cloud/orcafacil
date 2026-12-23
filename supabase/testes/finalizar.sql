-- =====================================================================
-- TESTE DA ETAPA "FINALIZAR": o pagamento é salvo de forma estruturada,
-- a situação só muda quando pedido, e um eletricista não vê nada do outro.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 007_finalizar_orcamento.sql já rodado. Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: finalizar funcionando".
-- =====================================================================

begin;

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000a3', 'authenticated', 'authenticated', 'fin-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000b3', 'authenticated', 'authenticated', 'fin-b@orcafacil.invalid');

set local role authenticated;

-- ---------- A: configurações e um orçamento finalizado em 3 parcelas ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a3","role":"authenticated"}', true);

insert into public.configuracoes_negocio (pix_favorecido, pix_tipo, pix_chave)
values ('Fulano', 'celular', '61999991234');

-- Desde o 009, orçamento só nasce pela função criar_orcamento (com limite grátis);
-- aqui o teste cria direto como administrador, para usar um id fixo.
reset role;
insert into public.orcamentos (usuario_id, id, cliente_nome, status) values ('00000000-0000-4000-a000-0000000000a3', '00000000-0000-4000-b000-0000000000a3', 'Cliente do A', 'rascunho');
set local role authenticated;

-- Rascunho (status null = mantém)
select public.salvar_finalizacao(
  '00000000-0000-4000-b000-0000000000a3',
  '{"cliente_nome":"Cliente do A","cliente_telefone":"61988887777","status":null,"validade":"2027-01-02",
    "mao_obra_centavos":20000,"deslocamento_centavos":null,"nota_fiscal_tipo":"percentual","nota_fiscal_valor":600,
    "condicao_pagamento":"parcelado","parcelas":3,"primeira_parcela":"2027-01-31","sinal_tipo":null,"sinal_valor":null,
    "formas_pagamento":["pix","boleto"],"incluir_dados_pagamento":true,"observacoes":"Teste",
    "pdf_manual":true,"pdf_apresentacao":false,"pdf_apresentacao_posicao":"depois","pdf_assinatura":true,
    "cor_destaque":"#0f766e","total_centavos":10000}',
  '[{"tipo":"parcela","numero":1,"vencimento":"2027-01-31","valor_centavos":3334},
    {"tipo":"parcela","numero":2,"vencimento":"2027-02-28","valor_centavos":3333},
    {"tipo":"parcela","numero":3,"vencimento":"2027-03-31","valor_centavos":3333}]'
);

do $$
begin
  if (select status from public.orcamentos) <> 'rascunho' then raise exception 'FALHOU: o rascunho mudou a situação'; end if;
  if (select formas_pagamento from public.orcamentos) <> array['pix', 'boleto'] then raise exception 'FALHOU: formas de pagamento'; end if;
  if (select finalizado_em from public.orcamentos) is null then raise exception 'FALHOU: finalizado_em vazio'; end if;
  if (select sum(valor_centavos) from public.orcamento_recebimentos) <> 10000
     or (select count(*) from public.orcamento_recebimentos) <> 3 then
    raise exception 'FALHOU: parcelas não foram guardadas certas';
  end if;
end $$;

-- "Gerar e enviar": marca como final e troca as parcelas por sinal + restante
select public.salvar_finalizacao(
  '00000000-0000-4000-b000-0000000000a3',
  '{"cliente_nome":"Cliente do A","cliente_telefone":"","status":"final","validade":"2027-01-02",
    "condicao_pagamento":"sinal","sinal_tipo":"percentual","sinal_valor":3000,"formas_pagamento":[],"total_centavos":10000}',
  '[{"tipo":"sinal","numero":1,"vencimento":null,"valor_centavos":3000},
    {"tipo":"restante","numero":1,"vencimento":null,"valor_centavos":7000}]'
);

do $$
begin
  if (select status from public.orcamentos) <> 'final' then raise exception 'FALHOU: não virou final'; end if;
  if (select count(*) from public.orcamento_recebimentos) <> 2 then raise exception 'FALHOU: parcelas antigas ficaram'; end if;
end $$;

-- ---------- B tenta ver e mexer no que é de A ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000b3","role":"authenticated"}', true);

do $$
begin
  if exists (select 1 from public.configuracoes_negocio) then raise exception 'FALHOU: B vê as configurações de A'; end if;
  if exists (select 1 from public.orcamento_recebimentos) then raise exception 'FALHOU: B vê os recebimentos de A'; end if;

  begin
    perform public.salvar_finalizacao('00000000-0000-4000-b000-0000000000a3', '{"status":"rascunho"}', '[]');
    raise exception 'FALHOU: B salvou a finalização de A';
  exception when raise_exception then
    if sqlerrm <> 'orcamento_nao_encontrado' then raise; end if;
  end;

  begin
    insert into public.orcamento_recebimentos (orcamento_id, tipo, numero, valor_centavos)
    values ('00000000-0000-4000-b000-0000000000a3', 'a_vista', 1, 1);
    raise exception 'FALHOU: B criou recebimento no orçamento de A';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'OK: finalizar funcionando' as resultado;

rollback;
