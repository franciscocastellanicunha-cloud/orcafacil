-- =====================================================================
-- OrçaSempre — Plano grátis (5 orçamentos) + assinatura mensal (Asaas)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez. Para desfazer: 009_assinatura_desfazer.sql
-- Precisa do 003 ao 008 já rodados.
--
-- Regras:
-- - Cada conta cria 5 orçamentos grátis no total. Excluir NÃO devolve o crédito
--   (usamos um contador próprio, não a quantidade de orçamentos existentes).
-- - Com assinatura em dia não há limite, e o orçamento não gasta crédito grátis.
-- - O eletricista só LÊ a própria assinatura: plano, contador e pagamentos são
--   escritos só pelas funções abaixo ou pelo servidor (aviso do Asaas).
-- =====================================================================

-- 1) Assinatura de cada usuário (uma linha por conta; nasce no 1º orçamento).
create table if not exists public.assinaturas (
  usuario_id           uuid primary key references auth.users (id) on delete cascade,
  gratis_usados        integer not null default 0 check (gratis_usados >= 0),
  asaas_cliente_id     text,
  asaas_assinatura_id  text unique,
  forma                text check (forma in ('cartao', 'pix')),
  pago_ate             date,         -- acesso pago até este dia (vazio = nunca pagou)
  cancelada_em         timestamptz,  -- vazio = não cancelada
  criada_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);

drop trigger if exists assinaturas_atualizado_em on public.assinaturas;
create trigger assinaturas_atualizado_em
  before update on public.assinaturas
  for each row execute function public.tocar_atualizado_em();

alter table public.assinaturas enable row level security;

-- Só leitura para o dono. Sem política de insert/update/delete: o app logado não altera nada aqui.
drop policy if exists "assinaturas: dono lê" on public.assinaturas;
create policy "assinaturas: dono lê" on public.assinaturas
  for select to authenticated
  using ((select auth.uid()) = usuario_id);

-- 2) Cobranças mensais vindas do Asaas (uma linha por cobrança, pelo id do Asaas).
--    Como a chave é o id da cobrança, "confirmado" e depois "recebido" da MESMA cobrança
--    atualizam a mesma linha: nunca somam dois meses.
create table if not exists public.assinatura_cobrancas (
  asaas_id        text primary key,
  usuario_id      uuid not null references auth.users (id) on delete cascade,
  vencimento      date not null,
  valor_centavos  bigint not null check (valor_centavos >= 0),
  situacao        text not null check (situacao in ('pendente', 'paga', 'vencida', 'estornada', 'removida')),
  link            text,  -- página de pagamento do próprio Asaas (invoiceUrl)
  atualizado_em   timestamptz not null default now()
);

create index if not exists assinatura_cobrancas_usuario_idx on public.assinatura_cobrancas (usuario_id, vencimento desc);

alter table public.assinatura_cobrancas enable row level security;

drop policy if exists "assinatura_cobrancas: dono lê" on public.assinatura_cobrancas;
create policy "assinatura_cobrancas: dono lê" on public.assinatura_cobrancas
  for select to authenticated
  using ((select auth.uid()) = usuario_id);

-- 3) Avisos (webhooks) do Asaas já processados: o mesmo aviso nunca é processado duas vezes.
--    Sem nenhuma política: só o servidor (chave secreta) mexe aqui.
create table if not exists public.asaas_eventos (
  id           text primary key,  -- "id" único que o Asaas manda em cada aviso
  tipo         text not null,
  recebido_em  timestamptz not null default now()
);

alter table public.asaas_eventos enable row level security;

-- 4) Marca "Feito com OrçaSempre": cada orçamento guarda se nasceu no plano grátis.
--    Os que já existem ficam sem marca (false).
alter table public.orcamentos
  add column if not exists criado_no_gratis boolean not null default false;

-- O eletricista não consegue tirar a marca editando o orçamento: esse campo nunca muda depois de criado.
create or replace function public.manter_criado_no_gratis()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.criado_no_gratis := old.criado_no_gratis;
  return new;
end;
$$;

drop trigger if exists orcamentos_manter_criado_no_gratis on public.orcamentos;
create trigger orcamentos_manter_criado_no_gratis
  before update on public.orcamentos
  for each row execute function public.manter_criado_no_gratis();

-- 5) Orçamento só nasce pela função criar_orcamento (que confere o limite).
--    Antes a regra "dono" valia para tudo (inclusive criar direto). Agora: ver, editar e excluir.
drop policy if exists "orcamentos: dono" on public.orcamentos;
drop policy if exists "orcamentos: dono vê" on public.orcamentos;
drop policy if exists "orcamentos: dono edita" on public.orcamentos;
drop policy if exists "orcamentos: dono exclui" on public.orcamentos;

create policy "orcamentos: dono vê" on public.orcamentos
  for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "orcamentos: dono edita" on public.orcamentos
  for update to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

create policy "orcamentos: dono exclui" on public.orcamentos
  for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- 6) Hoje em Brasília e "tem assinatura em dia?".
--    Em dia = pagou até um dia >= hoje. Atrasou: mais 3 dias de tolerância.
--    Cancelou: vale até o fim do período pago, sem tolerância.
--    (A mesma conta está em src/lib/assinatura/plano.ts, para mostrar na tela.)
create or replace function public.hoje_brasilia()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.assinatura_em_dia(p_usuario uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select a.pago_ate is not null
       and public.hoje_brasilia() <= a.pago_ate + (case when a.cancelada_em is null then 3 else 0 end)
    from public.assinaturas a
    where a.usuario_id = p_usuario
  ), false)
$$;

-- Só as funções daqui usam (ninguém consulta a assinatura de outra pessoa).
revoke execute on function public.assinatura_em_dia(uuid) from public, anon, authenticated;

-- 7) Criar orçamento conferindo o limite grátis.
--    "for update" trava a linha da assinatura: se dois cliques chegam juntos, o segundo espera
--    o primeiro terminar e já vê o contador atualizado. Assim o limite nunca é furado.
create or replace function public.criar_orcamento(p_modo text, p_unidade text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario   uuid := auth.uid();
  v_usados    integer;
  v_assinante boolean;
  v_id        uuid;
begin
  if v_usuario is null then
    raise exception 'sem_login';
  end if;

  insert into public.assinaturas (usuario_id) values (v_usuario) on conflict (usuario_id) do nothing;

  select gratis_usados into v_usados
  from public.assinaturas
  where usuario_id = v_usuario
  for update;

  v_assinante := public.assinatura_em_dia(v_usuario);

  if not v_assinante and v_usados >= 5 then
    raise exception 'limite_gratis';
  end if;

  insert into public.orcamentos (usuario_id, modo_exibicao, unidade_padrao, criado_no_gratis)
  values (v_usuario, coalesce(p_modo, 'detalhado'), p_unidade, not v_assinante)
  returning id into v_id;

  if not v_assinante then
    update public.assinaturas set gratis_usados = gratis_usados + 1 where usuario_id = v_usuario;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.criar_orcamento(text, text) from public, anon;
grant execute on function public.criar_orcamento(text, text) to authenticated;

-- 8) Processar um aviso (webhook) do Asaas. Só o servidor chama (chave secreta).
--    Tudo numa transação: grava o id do aviso; se já existia, não faz nada ("repetido").
--    p_cobranca e p_assinatura são os objetos "payment" e "subscription" que o Asaas manda.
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
begin
  insert into public.asaas_eventos (id, tipo) values (p_evento_id, p_tipo)
  on conflict (id) do nothing;
  if not found then
    return 'repetido';
  end if;

  -- De quem é? Pelo id da assinatura no Asaas (o app grava ao assinar).
  select usuario_id into v_usuario from public.assinaturas where asaas_assinatura_id = v_assinatura_id;

  -- O aviso pode chegar antes de o app terminar de gravar a assinatura: aí vale o
  -- "externalReference", que o app preenche com o id do usuário ao criar a assinatura no Asaas.
  if v_usuario is null and v_referencia ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select usuario_id into v_usuario from public.assinaturas
    where usuario_id = v_referencia::uuid and (asaas_assinatura_id is null or asaas_assinatura_id = v_assinatura_id);
    if v_usuario is not null and v_assinatura_id is not null then
      update public.assinaturas set asaas_assinatura_id = v_assinatura_id
      where usuario_id = v_usuario and asaas_assinatura_id is null;
    end if;
  end if;

  if v_usuario is null then
    -- Não é de ninguém daqui: esquece o id, para o aviso poder ser processado se chegar de novo.
    delete from public.asaas_eventos where id = p_evento_id;
    return 'ignorado';
  end if;

  -- Assinatura cancelada ou desativada no Asaas: para de renovar, vale até o fim do pago.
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
    return 'ignorado'; -- outros avisos (visualizou boleto etc.) não mudam o acesso
  end if;

  insert into public.assinatura_cobrancas (asaas_id, usuario_id, vencimento, valor_centavos, situacao, link)
  values (
    p_cobranca ->> 'id',
    v_usuario,
    (p_cobranca ->> 'dueDate')::date,
    round(coalesce((p_cobranca ->> 'value')::numeric, 0) * 100)::bigint,
    v_situacao,
    p_cobranca ->> 'invoiceUrl'
  )
  on conflict (asaas_id) do update set
    vencimento = excluded.vencimento,
    valor_centavos = excluded.valor_centavos,
    link = coalesce(excluded.link, public.assinatura_cobrancas.link),
    atualizado_em = now(),
    situacao = case
      -- Estornada é final. Paga só volta atrás por estorno (aviso atrasado de "criada"/"vencida" não desfaz).
      when public.assinatura_cobrancas.situacao = 'estornada' then 'estornada'
      when public.assinatura_cobrancas.situacao = 'paga' and excluded.situacao in ('pendente', 'vencida', 'removida') then 'paga'
      else excluded.situacao
    end;

  -- Recalcula o "pago até" a partir das cobranças pagas: vencimento da última paga + 1 mês.
  -- Recalcular (em vez de somar) é o que garante que aviso repetido ou estorno nunca erram a conta.
  update public.assinaturas set pago_ate = (
    select (max(c.vencimento) + interval '1 month')::date
    from public.assinatura_cobrancas c
    where c.usuario_id = v_usuario and c.situacao = 'paga'
  )
  where usuario_id = v_usuario;

  return 'ok';
end;
$$;

revoke execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) to service_role;

-- 9) Gravar os dados do Asaas ao assinar (cliente, assinatura, forma). Só o servidor chama.
create or replace function public.registrar_assinatura_asaas(
  p_usuario uuid,
  p_cliente_id text,
  p_assinatura_id text,
  p_forma text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.assinaturas (usuario_id) values (p_usuario) on conflict (usuario_id) do nothing;
  update public.assinaturas set
    asaas_cliente_id = coalesce(p_cliente_id, asaas_cliente_id),
    asaas_assinatura_id = p_assinatura_id,
    forma = p_forma,
    cancelada_em = null
  where usuario_id = p_usuario;
end;
$$;

revoke execute on function public.registrar_assinatura_asaas(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_assinatura_asaas(uuid, text, text, text) to service_role;

-- 10) Cancelamento pedido no app: marca na hora (o aviso SUBSCRIPTION_DELETED do Asaas confirma depois).
create or replace function public.marcar_assinatura_cancelada(p_usuario uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.assinaturas set cancelada_em = coalesce(cancelada_em, now()) where usuario_id = p_usuario
$$;

revoke execute on function public.marcar_assinatura_cancelada(uuid) from public, anon, authenticated;
grant execute on function public.marcar_assinatura_cancelada(uuid) to service_role;
