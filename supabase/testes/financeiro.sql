-- =====================================================================
-- TESTE DO FINANCEIRO: aprovação vira cobrança, pagamento trava a aprovação,
-- e um eletricista não vê nem mexe no financeiro do outro.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 007 e do 008 já rodados. Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: financeiro funcionando".
-- =====================================================================

begin;

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000a4', 'authenticated', 'authenticated', 'finan-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000b4', 'authenticated', 'authenticated', 'finan-b@orcafacil.invalid');

set local role authenticated;

-- ---------- A: orçamento finalizado com sinal + restante, aprovado e pago em parte ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a4","role":"authenticated"}', true);

-- Desde o 009, orçamento só nasce pela função criar_orcamento (com limite grátis);
-- aqui o teste cria direto como administrador, para usar um id fixo.
reset role;
insert into public.orcamentos (usuario_id, id, cliente_nome) values ('00000000-0000-4000-a000-0000000000a4', '00000000-0000-4000-b000-0000000000a4', 'Cliente do A');
set local role authenticated;

select public.salvar_finalizacao(
  '00000000-0000-4000-b000-0000000000a4',
  '{"cliente_nome":"Cliente do A","cliente_telefone":"61988887777","status":"final","validade":"2027-01-02",
    "condicao_pagamento":"sinal","sinal_tipo":"percentual","sinal_valor":5000,"formas_pagamento":["pix"],"total_centavos":10000}',
  '[{"tipo":"sinal","numero":1,"vencimento":null,"valor_centavos":5000},
    {"tipo":"restante","numero":1,"vencimento":null,"valor_centavos":5000}]'
);

select public.aprovar_orcamento('00000000-0000-4000-b000-0000000000a4', '2026-12-20');

do $$
begin
  if (select aprovado_em from public.orcamentos) <> '2026-12-20' then raise exception 'FALHOU: não aprovou'; end if;
  if (select vencimento from public.orcamento_recebimentos where tipo = 'sinal') <> '2026-12-20' then
    raise exception 'FALHOU: o sinal não ganhou vencimento na aprovação';
  end if;
  if (select vencimento from public.orcamento_recebimentos where tipo = 'restante') is not null then
    raise exception 'FALHOU: o restante não deveria ter vencimento ainda';
  end if;
end $$;

insert into public.pagamentos (recebimento_id, data, valor_centavos, taxa_centavos, forma)
select id, '2026-12-20', 5000, 0, 'pix' from public.orcamento_recebimentos where tipo = 'sinal';

insert into public.despesas (data, categoria, valor_centavos, orcamento_id)
values ('2026-12-20', 'material', 2000, '00000000-0000-4000-b000-0000000000a4');

do $$
begin
  -- Com pagamento, não dá para desfazer a aprovação...
  begin
    perform public.desfazer_aprovacao('00000000-0000-4000-b000-0000000000a4');
    raise exception 'FALHOU: desfez a aprovação mesmo com pagamento';
  exception when raise_exception then
    if sqlerrm <> 'tem_pagamentos' then raise; end if;
  end;
  -- ...nem mudar os valores (as cobranças ficariam erradas).
  begin
    perform public.salvar_finalizacao('00000000-0000-4000-b000-0000000000a4', '{"validade":"2027-01-02","condicao_pagamento":"a_vista"}', '[]');
    raise exception 'FALHOU: mudou a finalização de um orçamento aprovado';
  exception when raise_exception then
    if sqlerrm <> 'orcamento_aprovado' then raise; end if;
  end;
end $$;

-- ---------- B tenta ver e mexer no financeiro de A ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000b4","role":"authenticated"}', true);

do $$
declare
  n integer;
begin
  if exists (select 1 from public.pagamentos) then raise exception 'FALHOU: B vê os pagamentos de A'; end if;
  if exists (select 1 from public.despesas) then raise exception 'FALHOU: B vê as despesas de A'; end if;

  begin
    perform public.aprovar_orcamento('00000000-0000-4000-b000-0000000000a4', '2026-12-20');
    raise exception 'FALHOU: B aprovou o orçamento de A';
  exception when raise_exception then
    if sqlerrm <> 'nao_pode_aprovar' then raise; end if;
  end;

  begin
    insert into public.pagamentos (recebimento_id, data, valor_centavos, forma)
    select id, '2026-12-20', 1, 'pix' from public.orcamento_recebimentos limit 1;
    -- B nem enxerga as cobranças de A: o select não traz nada, então nada é inserido.
    get diagnostics n = row_count;
    if n > 0 then raise exception 'FALHOU: B registrou pagamento numa cobrança de A'; end if;
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.despesas (data, categoria, valor_centavos, orcamento_id)
    values ('2026-12-20', 'material', 100, '00000000-0000-4000-b000-0000000000a4');
    raise exception 'FALHOU: B ligou despesa à obra de A';
  exception when insufficient_privilege then null;
  end;
end $$;

select 'OK: financeiro funcionando' as resultado;

rollback;
