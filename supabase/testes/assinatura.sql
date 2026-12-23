-- =====================================================================
-- TESTE DO PLANO GRÁTIS E DA ASSINATURA
-- 5º orçamento liberado e 6º bloqueado; excluir não devolve crédito; ninguém
-- burla o contador; aviso do Asaas repetido não soma mês; atraso, estorno e cancelamento.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 009 já rodado. Roda numa transação e desfaz tudo no final.
-- Partes rodam como servidor (enxerga todos os usuários): por isso toda conta filtra pelo usuário de teste.
-- Resultado esperado: uma linha "OK: assinatura funcionando".
-- =====================================================================

begin;

insert into auth.users (id, aud, role, email)
values ('00000000-0000-4000-a000-0000000000a9', 'authenticated', 'authenticated', 'plano-a@orcafacil.invalid');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a9","role":"authenticated"}', true);
set local role authenticated;

-- ---------- Plano grátis: 5 liberados, o 6º bloqueado ----------
do $$
declare
  i integer;
  v_id uuid;
begin
  for i in 1..5 loop
    perform public.criar_orcamento('detalhado', 'unidade');
  end loop;

  if (select count(*) from public.orcamentos where criado_no_gratis and usuario_id = '00000000-0000-4000-a000-0000000000a9') <> 5 then
    raise exception 'FALHOU: os 5 grátis deveriam ter a marca';
  end if;
  if (select gratis_usados from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> 5 then
    raise exception 'FALHOU: o contador deveria estar em 5';
  end if;

  begin
    perform public.criar_orcamento('detalhado', 'unidade');
    raise exception 'FALHOU: criou o 6º orçamento sem assinatura';
  exception when raise_exception then
    if sqlerrm <> 'limite_gratis' then raise; end if;
  end;

  -- Excluir não devolve o crédito.
  select id into v_id from public.orcamentos limit 1;
  delete from public.orcamentos where id = v_id;
  begin
    perform public.criar_orcamento('detalhado', 'unidade');
    raise exception 'FALHOU: excluir devolveu o crédito';
  exception when raise_exception then
    if sqlerrm <> 'limite_gratis' then raise; end if;
  end;

  -- Os antigos continuam acessíveis e editáveis.
  update public.orcamentos set cliente_nome = 'Editado' where id = (select id from public.orcamentos limit 1);
  if not exists (select 1 from public.orcamentos where cliente_nome = 'Editado') then
    raise exception 'FALHOU: não conseguiu editar um orçamento antigo';
  end if;
end $$;

-- ---------- Ninguém burla o limite ----------
do $$
declare
  n integer;
begin
  -- Criar direto, sem a função, é recusado.
  begin
    insert into public.orcamentos (cliente_nome) values ('Furando o limite');
    raise exception 'FALHOU: criou orçamento direto, sem passar pelo limite';
  exception when insufficient_privilege then null;
  end;

  -- Zerar o próprio contador não muda nada (o app logado só lê a assinatura).
  update public.assinaturas set gratis_usados = 0, pago_ate = '2099-01-01';
  get diagnostics n = row_count;
  if n > 0 or (select gratis_usados from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> 5 then
    raise exception 'FALHOU: o usuário alterou o próprio contador ou plano';
  end if;

  -- Tirar a marca editando o orçamento não funciona.
  update public.orcamentos set criado_no_gratis = false;
  if exists (select 1 from public.orcamentos where not criado_no_gratis) then
    raise exception 'FALHOU: o usuário tirou a marca do orçamento grátis';
  end if;

  -- Processar aviso do Asaas pelo app logado é proibido (só o servidor, com a chave secreta).
  begin
    perform public.processar_evento_asaas('evt_falso', 'PAYMENT_RECEIVED', '{}'::jsonb, null);
    raise exception 'FALHOU: o usuário conseguiu processar um aviso de pagamento';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Servidor: assinatura criada e avisos do Asaas ----------
reset role;
set local role service_role;

select public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000000a9', 'cus_teste', 'sub_teste', 'cartao');

do $$
declare
  v_hoje date := public.hoje_brasilia();
  v_cobranca jsonb := jsonb_build_object('id', 'pay_1', 'subscription', 'sub_teste', 'dueDate', v_hoje,
                                         'value', 39.99, 'invoiceUrl', 'https://sandbox.asaas.com/i/teste');
begin
  if public.processar_evento_asaas('evt_1', 'PAYMENT_CREATED', v_cobranca, null) <> 'ok' then
    raise exception 'FALHOU: aviso de cobrança criada';
  end if;
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') is not null then
    raise exception 'FALHOU: cobrança só criada (sem pagar) não pode liberar acesso';
  end if;

  -- Cartão: "confirmado" e depois "recebido" da mesma cobrança = 1 mês só.
  perform public.processar_evento_asaas('evt_2', 'PAYMENT_CONFIRMED', v_cobranca, null);
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> (v_hoje + interval '1 month')::date then
    raise exception 'FALHOU: pagamento confirmado não liberou 1 mês';
  end if;
  if public.processar_evento_asaas('evt_2', 'PAYMENT_CONFIRMED', v_cobranca, null) <> 'repetido' then
    raise exception 'FALHOU: aviso repetido foi processado de novo';
  end if;
  perform public.processar_evento_asaas('evt_3', 'PAYMENT_RECEIVED', v_cobranca, null);
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> (v_hoje + interval '1 month')::date then
    raise exception 'FALHOU: confirmado + recebido somou dois meses';
  end if;
  if (select valor_centavos from public.assinatura_cobrancas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> 3999 then
    raise exception 'FALHOU: valor da cobrança deveria ser 3999 centavos';
  end if;

  -- Aviso de assinatura que não é de ninguém daqui: ignorado e não fica gravado.
  if public.processar_evento_asaas('evt_x', 'PAYMENT_RECEIVED',
       jsonb_build_object('id', 'pay_x', 'subscription', 'sub_de_outro', 'dueDate', v_hoje, 'value', 1), null) <> 'ignorado' then
    raise exception 'FALHOU: aviso de assinatura desconhecida deveria ser ignorado';
  end if;
  if exists (select 1 from public.asaas_eventos where id = 'evt_x') then
    raise exception 'FALHOU: aviso ignorado não deveria ficar gravado';
  end if;
end $$;

-- ---------- Assinante: cria sem limite e sem marca ----------
reset role;
set local role authenticated;

do $$
declare
  v_id uuid;
begin
  v_id := public.criar_orcamento('detalhado', 'unidade');
  if (select criado_no_gratis from public.orcamentos where id = v_id) then
    raise exception 'FALHOU: orçamento de assinante saiu com a marca';
  end if;
  if (select gratis_usados from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') <> 5 then
    raise exception 'FALHOU: orçamento de assinante gastou crédito grátis';
  end if;
end $$;

-- ---------- Atraso (3 dias de tolerância), cancelamento e estorno ----------
reset role;

do $$
declare
  v_hoje date := public.hoje_brasilia();
  u uuid := '00000000-0000-4000-a000-0000000000a9';
begin
  update public.assinaturas set pago_ate = v_hoje - 3 where usuario_id = u;
  if not public.assinatura_em_dia(u) then raise exception 'FALHOU: 3 dias de atraso ainda deveriam estar liberados'; end if;

  update public.assinaturas set pago_ate = v_hoje - 4 where usuario_id = u;
  if public.assinatura_em_dia(u) then raise exception 'FALHOU: 4 dias de atraso deveriam bloquear'; end if;

  -- Cancelada: vale até o último dia pago, sem tolerância.
  update public.assinaturas set pago_ate = v_hoje, cancelada_em = now() where usuario_id = u;
  if not public.assinatura_em_dia(u) then raise exception 'FALHOU: cancelada deveria valer até o fim do período pago'; end if;
  update public.assinaturas set pago_ate = v_hoje - 1 where usuario_id = u;
  if public.assinatura_em_dia(u) then raise exception 'FALHOU: cancelada não tem tolerância depois do período pago'; end if;
  update public.assinaturas set cancelada_em = null where usuario_id = u;
end $$;

set local role service_role;

do $$
declare
  v_hoje date := public.hoje_brasilia();
begin
  -- Estorno: a cobrança deixa de valer e o "pago até" é recalculado (some).
  perform public.processar_evento_asaas('evt_4', 'PAYMENT_REFUNDED',
    jsonb_build_object('id', 'pay_1', 'subscription', 'sub_teste', 'dueDate', v_hoje, 'value', 39.99), null);
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') is not null then
    raise exception 'FALHOU: estorno não tirou o mês pago';
  end if;
  -- Um "recebido" atrasado depois do estorno não reativa.
  perform public.processar_evento_asaas('evt_5', 'PAYMENT_RECEIVED',
    jsonb_build_object('id', 'pay_1', 'subscription', 'sub_teste', 'dueDate', v_hoje, 'value', 39.99), null);
  if (select pago_ate from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') is not null then
    raise exception 'FALHOU: cobrança estornada voltou a valer';
  end if;

  -- Assinatura cancelada no Asaas.
  perform public.processar_evento_asaas('evt_6', 'SUBSCRIPTION_DELETED', null, jsonb_build_object('id', 'sub_teste'));
  if (select cancelada_em from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000a9') is null then
    raise exception 'FALHOU: cancelamento no Asaas não marcou a assinatura';
  end if;
end $$;

select 'OK: assinatura funcionando' as resultado;

rollback;
