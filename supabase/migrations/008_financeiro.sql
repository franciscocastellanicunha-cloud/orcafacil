-- =====================================================================
-- OrçaSempre — Financeiro: contas a receber, pagamentos, despesas e ajustes
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 007_finalizar_orcamento.sql já rodado. Pode rodar mais de uma vez.
-- Para desfazer: 008_financeiro_desfazer.sql
--
-- Dinheiro em CENTAVOS (bigint). Percentual em CENTÉSIMOS de ponto (4,99% = 499).
-- =====================================================================

-- 1) Ajustes do financeiro (na mesma linha das configurações do negócio).
alter table public.configuracoes_negocio
  add column if not exists taxa_credito        integer not null default 0 check (taxa_credito between 0 and 10000),
  add column if not exists taxa_debito         integer not null default 0 check (taxa_debito between 0 and 10000),
  add column if not exists reserva_percentual  integer not null default 0 check (reserva_percentual between 0 and 10000),
  add column if not exists meta_mensal_centavos bigint check (meta_mensal_centavos > 0),
  add column if not exists limite_mei_centavos  bigint not null default 8100000 check (limite_mei_centavos > 0);

-- 2) Orçamento aprovado pelo cliente: as partes do pagamento viram cobranças.
alter table public.orcamentos
  add column if not exists aprovado_em date;

-- 3) Pagamentos recebidos (cada vez que o cliente paga, total ou parte).
create table if not exists public.pagamentos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- "restrict": uma cobrança com pagamento não some sem querer.
  recebimento_id  uuid not null references public.orcamento_recebimentos (id) on delete restrict,
  data            date not null,
  valor_centavos  bigint not null check (valor_centavos > 0),
  taxa_centavos   bigint not null default 0 check (taxa_centavos >= 0 and taxa_centavos <= valor_centavos),
  forma           text not null check (forma in ('pix', 'dinheiro', 'credito', 'debito', 'transferencia', 'boleto')),
  observacao      text not null default '' check (length(observacao) <= 300),
  criado_em       timestamptz not null default now()
);

create index if not exists pagamentos_recebimento_idx on public.pagamentos (recebimento_id);
create index if not exists pagamentos_usuario_data_idx on public.pagamentos (usuario_id, data);

alter table public.pagamentos enable row level security;

drop policy if exists "pagamentos: dono" on public.pagamentos;
create policy "pagamentos: dono" on public.pagamentos
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.orcamento_recebimentos r where r.id = recebimento_id and r.usuario_id = (select auth.uid()))
  );

-- 4) Despesas e contas a pagar (inclui ajudantes, material do bolso e retiradas para você).
create table if not exists public.despesas (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data            date not null,
  descricao       text not null default '' check (length(descricao) <= 200),
  categoria       text not null check (categoria in ('material', 'combustivel', 'ferramentas', 'ajudante', 'das_mei',
                                                     'celular_internet', 'alimentacao', 'outros', 'retirada')),
  valor_centavos  bigint not null check (valor_centavos > 0),
  orcamento_id    uuid references public.orcamentos (id) on delete set null, -- obra a que pertence
  ajudante        text not null default '' check (length(ajudante) <= 80),
  pago            boolean not null default true,  -- false = conta a pagar
  vencimento      date,
  do_bolso        boolean not null default false, -- material pago com dinheiro próprio, cliente vai reembolsar
  reembolsado     boolean not null default false,
  criado_em       timestamptz not null default now()
);

create index if not exists despesas_usuario_data_idx on public.despesas (usuario_id, data);
create index if not exists despesas_orcamento_idx on public.despesas (orcamento_id);

alter table public.despesas enable row level security;

drop policy if exists "despesas: dono" on public.despesas;
create policy "despesas: dono" on public.despesas
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and (orcamento_id is null
         or exists (select 1 from public.orcamentos o where o.id = orcamento_id and o.usuario_id = (select auth.uid())))
  );

-- 5) Depois de aprovado, os valores e o pagamento do orçamento ficam travados
--    (as cobranças já existem). Para mudar: "Desfazer aprovação" (só sem pagamentos).
create or replace function public.salvar_finalizacao(p_id uuid, p_dados jsonb, p_recebimentos jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.orcamentos where id = p_id and aprovado_em is not null) then
    raise exception 'orcamento_aprovado';
  end if;

  update public.orcamentos set
    cliente_nome             = coalesce(p_dados ->> 'cliente_nome', cliente_nome),
    cliente_telefone         = coalesce(p_dados ->> 'cliente_telefone', cliente_telefone),
    status                   = coalesce(p_dados ->> 'status', status),
    validade                 = (p_dados ->> 'validade')::date,
    mao_obra_centavos        = (p_dados ->> 'mao_obra_centavos')::bigint,
    deslocamento_centavos    = (p_dados ->> 'deslocamento_centavos')::bigint,
    nota_fiscal_tipo         = p_dados ->> 'nota_fiscal_tipo',
    nota_fiscal_valor        = (p_dados ->> 'nota_fiscal_valor')::bigint,
    condicao_pagamento       = p_dados ->> 'condicao_pagamento',
    parcelas                 = (p_dados ->> 'parcelas')::integer,
    primeira_parcela         = (p_dados ->> 'primeira_parcela')::date,
    sinal_tipo               = p_dados ->> 'sinal_tipo',
    sinal_valor              = (p_dados ->> 'sinal_valor')::bigint,
    formas_pagamento         = coalesce(array(select jsonb_array_elements_text(p_dados -> 'formas_pagamento')), '{}'),
    incluir_dados_pagamento  = (p_dados ->> 'incluir_dados_pagamento')::boolean,
    observacoes              = coalesce(p_dados ->> 'observacoes', ''),
    pdf_manual               = (p_dados ->> 'pdf_manual')::boolean,
    pdf_apresentacao         = (p_dados ->> 'pdf_apresentacao')::boolean,
    pdf_apresentacao_posicao = p_dados ->> 'pdf_apresentacao_posicao',
    pdf_assinatura           = (p_dados ->> 'pdf_assinatura')::boolean,
    cor_destaque             = p_dados ->> 'cor_destaque',
    total_centavos           = (p_dados ->> 'total_centavos')::bigint,
    finalizado_em            = now()
  where id = p_id and usuario_id = (select auth.uid());

  if not found then
    raise exception 'orcamento_nao_encontrado';
  end if;

  delete from public.orcamento_recebimentos where orcamento_id = p_id;

  insert into public.orcamento_recebimentos (orcamento_id, usuario_id, tipo, numero, vencimento, valor_centavos)
  select
    p_id,
    (select auth.uid()),
    r ->> 'tipo',
    (r ->> 'numero')::integer,
    (r ->> 'vencimento')::date,
    (r ->> 'valor_centavos')::bigint
  from jsonb_array_elements(coalesce(p_recebimentos, '[]'::jsonb)) as r;
end;
$$;

revoke execute on function public.salvar_finalizacao(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.salvar_finalizacao(uuid, jsonb, jsonb) to authenticated;

-- 6) Cliente aprovou: o orçamento vira cobrança. Sinal e à vista vencem no dia da aprovação.
create or replace function public.aprovar_orcamento(p_id uuid, p_hoje date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.orcamentos set aprovado_em = p_hoje
  where id = p_id and usuario_id = (select auth.uid())
    and status = 'final' and finalizado_em is not null and aprovado_em is null;

  if not found then
    raise exception 'nao_pode_aprovar';
  end if;

  update public.orcamento_recebimentos set vencimento = p_hoje
  where orcamento_id = p_id and vencimento is null and tipo in ('sinal', 'a_vista');
end;
$$;

-- 7) Desfazer a aprovação (só enquanto nada foi pago).
create or replace function public.desfazer_aprovacao(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.pagamentos p
    join public.orcamento_recebimentos r on r.id = p.recebimento_id
    where r.orcamento_id = p_id
  ) then
    raise exception 'tem_pagamentos';
  end if;

  update public.orcamentos set aprovado_em = null
  where id = p_id and usuario_id = (select auth.uid()) and aprovado_em is not null;

  if not found then
    raise exception 'orcamento_nao_encontrado';
  end if;
end;
$$;

revoke execute on function public.aprovar_orcamento(uuid, date) from public, anon;
grant execute on function public.aprovar_orcamento(uuid, date) to authenticated;
revoke execute on function public.desfazer_aprovacao(uuid) from public, anon;
grant execute on function public.desfazer_aprovacao(uuid) to authenticated;
