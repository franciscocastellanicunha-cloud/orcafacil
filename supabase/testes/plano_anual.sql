-- =====================================================================
-- TESTE DO PLANO ANUAL
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 009, 010 e 011 já rodados. Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: plano anual funcionando".
-- =====================================================================

begin;

-- A = eletricista, M = administrador.
insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000011aa', 'authenticated', 'authenticated', 'anual-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000011cc', 'authenticated', 'authenticated', 'anual-m@orcafacil.invalid');
insert into public.administradores (usuario_id) values ('00000000-0000-4000-a000-0000000011cc');

set local role service_role;

-- 1) Começa no mensal e paga um mês.
select public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000011aa', 'cus_anual', 'sub_mensal', 'pix');
select public.processar_evento_asaas('evt_anual_1', 'PAYMENT_RECEIVED',
  jsonb_build_object('id', 'pay_mensal', 'subscription', 'sub_mensal', 'dueDate', '2027-01-10', 'value', 39.99, 'billingType', 'PIX'), null);

do $$
begin
  if (select periodo from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') <> 'mensal' then
    raise exception 'FALHOU: sem escolher, o período deveria ser mensal';
  end if;
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') <> '2027-02-10' then
    raise exception 'FALHOU: mensal pago em 10/01 deveria valer até 10/02';
  end if;
end $$;

-- 2) Muda para o anual: a cobrança anual começa quando o mês pago acaba.
select public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000011aa', 'cus_anual', 'sub_anual', 'cartao', 'anual');
select public.processar_evento_asaas('evt_anual_2', 'PAYMENT_CONFIRMED',
  jsonb_build_object('id', 'pay_anual', 'subscription', 'sub_anual', 'dueDate', '2027-02-10', 'value', 431.89, 'billingType', 'CREDIT_CARD'), null);
-- Aviso atrasado da assinatura mensal antiga (removida): não pode mexer em nada.
select public.processar_evento_asaas('evt_anual_3', 'SUBSCRIPTION_DELETED', null, jsonb_build_object('id', 'sub_mensal'));

do $$
begin
  if (select meses from public.assinatura_cobrancas where asaas_id = 'pay_anual') <> 12 then
    raise exception 'FALHOU: a cobrança anual deveria pagar 12 meses';
  end if;
  if (select meses from public.assinatura_cobrancas where asaas_id = 'pay_mensal') <> 1 then
    raise exception 'FALHOU: a cobrança mensal antiga deveria continuar com 1 mês';
  end if;
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') <> '2028-02-10' then
    raise exception 'FALHOU: anual pago em 10/02/2027 deveria valer até 10/02/2028';
  end if;
  if (select cancelada_em from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') is not null then
    raise exception 'FALHOU: o aviso da assinatura antiga cancelou a nova';
  end if;
end $$;

-- 3) Um aviso repetido da cobrança anual não muda os meses.
select public.processar_evento_asaas('evt_anual_4', 'PAYMENT_RECEIVED',
  jsonb_build_object('id', 'pay_anual', 'subscription', 'sub_anual', 'dueDate', '2027-02-10', 'value', 431.89, 'billingType', 'CREDIT_CARD'), null);
do $$
begin
  if (select meses from public.assinatura_cobrancas where asaas_id = 'pay_anual') <> 12 then
    raise exception 'FALHOU: aviso repetido mudou os meses';
  end if;
end $$;

-- 4) Ninguém além do admin encerra o acesso.
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000011aa","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    perform public.encerrar_acesso_reembolso('00000000-0000-4000-a000-0000000011aa', 'teste');
    raise exception 'FALHOU: usuário comum encerrou acesso';
  exception when raise_exception then
    if sqlerrm <> 'sem_permissao' then raise; end if;
  end;
  begin
    perform public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000011aa', 'x', 'y', 'pix', 'anual');
    raise exception 'FALHOU: usuário comum registrou assinatura';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5) Admin encerra o acesso depois do reembolso: vale só até hoje, mesmo com novos avisos.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000011cc","role":"authenticated"}', true);
select public.encerrar_acesso_reembolso('00000000-0000-4000-a000-0000000011aa', 'Reembolso de teste');
reset role;
select public.processar_evento_asaas('evt_anual_5', 'PAYMENT_UPDATED',
  jsonb_build_object('id', 'pay_anual', 'subscription', 'sub_anual', 'dueDate', '2027-02-10', 'value', 431.89, 'billingType', 'CREDIT_CARD'), null);
do $$
begin
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') <> public.hoje_brasilia() then
    raise exception 'FALHOU: depois do reembolso o acesso deveria valer só até hoje';
  end if;
  if (select cancelada_em from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') is null then
    raise exception 'FALHOU: encerrar o acesso deveria marcar a assinatura como cancelada';
  end if;
  if not exists (select 1 from public.registro_admin where acao = 'acesso_encerrado_reembolso') then
    raise exception 'FALHOU: encerramento não entrou no registro administrativo';
  end if;
end $$;

-- 6) Assinar de novo limpa o encerramento.
select public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000011aa', 'cus_anual', 'sub_anual_2', 'pix', 'anual');
do $$
begin
  if (select acesso_encerrado_em from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000011aa') is not null then
    raise exception 'FALHOU: nova assinatura deveria limpar o encerramento';
  end if;
  begin
    perform public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000011aa', 'x', 'y', 'pix', 'semanal');
    raise exception 'FALHOU: aceitou período inválido';
  exception when raise_exception then
    if sqlerrm <> 'periodo_invalido' then raise; end if;
  end;
end $$;

select 'OK: plano anual funcionando' as resultado;

rollback;
