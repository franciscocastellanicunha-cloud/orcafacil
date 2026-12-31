-- =====================================================================
-- OrçaSempre — Plano anual (10% de desconto, cobrado uma vez por ano)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 009_assinatura.sql e do 010_legal.sql já rodados. Pode rodar mais de uma vez.
-- Para desfazer: 011_plano_anual_desfazer.sql
--
-- O que muda:
--  - A assinatura guarda o período escolhido (mensal ou anual).
--  - Cada cobrança guarda quantos meses ela paga (1 ou 12). O "pago até" passa a somar
--    os meses de cada cobrança, em vez de sempre 1 mês.
--  - O administrador pode encerrar o acesso de quem recebeu reembolso do anual.
-- =====================================================================

-- 1) Período da assinatura e meses de cada cobrança.
alter table public.assinaturas
  add column if not exists periodo text not null default 'mensal' check (periodo in ('mensal', 'anual')),
  add column if not exists acesso_encerrado_em date; -- reembolso feito: o acesso pago termina neste dia

alter table public.assinatura_cobrancas
  add column if not exists meses smallint not null default 1 check (meses in (1, 12));

-- 2) Recalcula o "pago até": maior (vencimento + meses) entre as cobranças pagas,
--    limitado ao dia em que o acesso foi encerrado por reembolso (se houver).
create or replace function public.recalcular_pago_ate(p_usuario uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.assinaturas a set pago_ate = (
    select case
      when a.acesso_encerrado_em is not null and max(c.vencimento + make_interval(months => c.meses))::date > a.acesso_encerrado_em
        then a.acesso_encerrado_em
      else max(c.vencimento + make_interval(months => c.meses))::date
    end
    from public.assinatura_cobrancas c
    where c.usuario_id = p_usuario and c.situacao = 'paga'
  )
  where a.usuario_id = p_usuario
$$;

revoke execute on function public.recalcular_pago_ate(uuid) from public, anon, authenticated;
grant execute on function public.recalcular_pago_ate(uuid) to service_role;

-- 3) Registrar a assinatura criada no Asaas, agora com o período.
drop function if exists public.registrar_assinatura_asaas(uuid, text, text, text);
create or replace function public.registrar_assinatura_asaas(
  p_usuario uuid,
  p_cliente_id text,
  p_assinatura_id text,
  p_forma text,
  p_periodo text default 'mensal'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_periodo not in ('mensal', 'anual') then
    raise exception 'periodo_invalido';
  end if;
  insert into public.assinaturas (usuario_id) values (p_usuario) on conflict (usuario_id) do nothing;
  update public.assinaturas set
    asaas_cliente_id = coalesce(p_cliente_id, asaas_cliente_id),
    asaas_assinatura_id = p_assinatura_id,
    forma = p_forma,
    periodo = p_periodo,
    cancelada_em = null,
    acesso_encerrado_em = null
  where usuario_id = p_usuario;
end;
$$;

revoke execute on function public.registrar_assinatura_asaas(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_assinatura_asaas(uuid, text, text, text, text) to service_role;

-- 4) Aviso do Asaas: igual ao 010, mais os meses de cada cobrança.
--    Os meses são gravados quando a cobrança chega pela primeira vez (12 se veio da assinatura anual
--    atual do usuário; senão 1) e nunca mudam depois.
create or replace function public.processar_evento_asaas(
  p_evento_id text,
  p_tipo text,
  p_cobranca jsonb,
  p_assinatura jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assinatura_id text := coalesce(p_cobranca ->> 'subscription', p_assinatura ->> 'id');
  v_usuario       uuid;
  v_referencia    text := coalesce(p_cobranca ->> 'externalReference', p_assinatura ->> 'externalReference');
  v_situacao      text;
  v_meses         smallint := 1;
begin
  insert into public.asaas_eventos (id, tipo) values (p_evento_id, p_tipo)
  on conflict (id) do nothing;
  if not found then
    return 'repetido';
  end if;

  select usuario_id into v_usuario from public.assinaturas where asaas_assinatura_id = v_assinatura_id;

  if v_usuario is null and v_referencia ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select usuario_id into v_usuario from public.assinaturas
    where usuario_id = v_referencia::uuid and (asaas_assinatura_id is null or asaas_assinatura_id = v_assinatura_id);
    if v_usuario is not null and v_assinatura_id is not null then
      update public.assinaturas set asaas_assinatura_id = v_assinatura_id
      where usuario_id = v_usuario and asaas_assinatura_id is null;
    end if;
  end if;

  if v_usuario is null then
    delete from public.asaas_eventos where id = p_evento_id;
    return 'ignorado';
  end if;

  if p_tipo in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
    update public.assinaturas set cancelada_em = coalesce(cancelada_em, now()) where usuario_id = v_usuario;
    return 'ok';
  end if;

  if p_cobranca is null or p_cobranca ->> 'id' is null then
    return 'ignorado';
  end if;

  v_situacao := case
    when p_tipo in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then 'paga'
    when p_tipo = 'PAYMENT_OVERDUE' then 'vencida'
    when p_tipo in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE',
                    'PAYMENT_RECEIVED_IN_CASH_UNDONE') then 'estornada'
    when p_tipo = 'PAYMENT_DELETED' then 'removida'
    when p_tipo in ('PAYMENT_CREATED', 'PAYMENT_UPDATED', 'PAYMENT_RESTORED') then 'pendente'
    else null
  end;

  if v_situacao is null then
    return 'ignorado';
  end if;

  select case when a.periodo = 'anual' and a.asaas_assinatura_id = v_assinatura_id then 12 else 1 end
  into v_meses
  from public.assinaturas a where a.usuario_id = v_usuario;

  insert into public.assinatura_cobrancas
    (asaas_id, usuario_id, vencimento, valor_centavos, situacao, link,
     forma, pago_em, confirmado_em, estornado_em, comprovante_asaas, meses)
  values (
    p_cobranca ->> 'id',
    v_usuario,
    (p_cobranca ->> 'dueDate')::date,
    round(coalesce((p_cobranca ->> 'value')::numeric, 0) * 100)::bigint,
    v_situacao,
    p_cobranca ->> 'invoiceUrl',
    left(nullif(p_cobranca ->> 'billingType', ''), 30),
    case when nullif(coalesce(p_cobranca ->> 'paymentDate', p_cobranca ->> 'clientPaymentDate'), '') ~ '^\d{4}-\d{2}-\d{2}'
         then left(coalesce(p_cobranca ->> 'paymentDate', p_cobranca ->> 'clientPaymentDate'), 10)::date end,
    case when v_situacao = 'paga' then
      coalesce(
        case when nullif(p_cobranca ->> 'confirmedDate', '') ~ '^\d{4}-\d{2}-\d{2}' then left(p_cobranca ->> 'confirmedDate', 10)::date end,
        public.hoje_brasilia())
    end,
    case when v_situacao = 'estornada' then now() end,
    left(nullif(p_cobranca ->> 'transactionReceiptUrl', ''), 500),
    coalesce(v_meses, 1)
  )
  on conflict (asaas_id) do update set
    vencimento = excluded.vencimento,
    valor_centavos = excluded.valor_centavos,
    link = coalesce(excluded.link, public.assinatura_cobrancas.link),
    forma = coalesce(excluded.forma, public.assinatura_cobrancas.forma),
    pago_em = coalesce(excluded.pago_em, public.assinatura_cobrancas.pago_em),
    confirmado_em = coalesce(public.assinatura_cobrancas.confirmado_em, excluded.confirmado_em),
    estornado_em = coalesce(public.assinatura_cobrancas.estornado_em, excluded.estornado_em),
    comprovante_asaas = coalesce(excluded.comprovante_asaas, public.assinatura_cobrancas.comprovante_asaas),
    atualizado_em = now(),
    situacao = case
      when public.assinatura_cobrancas.situacao = 'estornada' then 'estornada'
      when public.assinatura_cobrancas.situacao = 'paga' and excluded.situacao in ('pendente', 'vencida', 'removida') then 'paga'
      else excluded.situacao
    end;
    -- "meses" fica de fora de propósito: o valor da primeira vez não muda.

  perform public.recalcular_pago_ate(v_usuario);
  return 'ok';
end;
$$;

revoke execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) to service_role;

-- 5) Reembolso do anual feito: o administrador encerra o acesso ilimitado hoje.
--    (O dinheiro é devolvido no painel do Asaas; aqui só termina o acesso e fica registrado.)
create or replace function public.encerrar_acesso_reembolso(p_usuario uuid, p_detalhe text default '')
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := public.hoje_brasilia();
begin
  if not public.eh_admin() then
    raise exception 'sem_permissao';
  end if;
  update public.assinaturas
  set acesso_encerrado_em = v_hoje, cancelada_em = coalesce(cancelada_em, now())
  where usuario_id = p_usuario;
  if not found then
    raise exception 'sem_assinatura';
  end if;
  perform public.recalcular_pago_ate(p_usuario);
  insert into public.registro_admin (usuario_id, acao, detalhe)
  values (auth.uid(), 'acesso_encerrado_reembolso', left('Conta ' || p_usuario::text || '. ' || coalesce(p_detalhe, ''), 500));
  return v_hoje;
end;
$$;

revoke execute on function public.encerrar_acesso_reembolso(uuid, text) from public, anon;
grant execute on function public.encerrar_acesso_reembolso(uuid, text) to authenticated, service_role;

-- 6) Quem já tinha assinatura continua no mensal (o padrão da coluna). Nada mais a fazer.
