-- =====================================================================
-- OrçaSempre — Orçamentos (mínimo) + forma de cobrança por item
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez. Para desfazer: 003_orcamentos_desfazer.sql
--
-- Dinheiro em CENTAVOS (bigint), nunca em número quebrado (float).
-- A lista de unidades válidas fica no app (src/lib/orcamento/unidades.ts),
-- para poder adicionar unidades sem mexer no banco.
-- =====================================================================

-- 1) Orçamento.
create table if not exists public.orcamentos (
  id                     uuid primary key default gen_random_uuid(),
  usuario_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_nome           text not null default '',
  cliente_telefone       text not null default '',
  data                   date not null default (now() at time zone 'America/Sao_Paulo')::date,
  status                 text not null default 'rascunho' check (status in ('rascunho', 'final')),
  modo_exibicao          text not null default 'detalhado' check (modo_exibicao in ('detalhado', 'valor_fechado')),
  valor_fechado_centavos bigint check (valor_fechado_centavos > 0), -- vazio = usar a soma dos itens
  unidade_padrao         text,                                       -- unidade sugerida para novos itens
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now()
);

create index if not exists orcamentos_usuario_idx on public.orcamentos (usuario_id, criado_em desc);

-- 2) Itens. O subtotal não é guardado: é sempre calculado (quantidade × valor unitário).
create table if not exists public.orcamento_itens (
  id                      uuid primary key default gen_random_uuid(),
  orcamento_id            uuid not null references public.orcamentos (id) on delete cascade,
  usuario_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ordem                   integer not null,
  descricao               text not null check (length(trim(descricao)) > 0),
  quantidade              numeric(12, 3) not null check (quantidade > 0),
  unidade                 text not null,
  valor_unitario_centavos bigint check (valor_unitario_centavos >= 0), -- opcional no modo valor fechado
  criado_em               timestamptz not null default now()
);

create index if not exists orcamento_itens_orcamento_idx on public.orcamento_itens (orcamento_id, ordem);

-- 3) "atualizado_em" automático (função criada no 001_perfis.sql).
drop trigger if exists orcamentos_atualizado_em on public.orcamentos;
create trigger orcamentos_atualizado_em
  before update on public.orcamentos
  for each row execute function public.tocar_atualizado_em();

-- 4) Segurança: cada pessoa só vê e mexe nos próprios orçamentos e itens.
alter table public.orcamentos enable row level security;
alter table public.orcamento_itens enable row level security;

drop policy if exists "orcamentos: dono" on public.orcamentos;
create policy "orcamentos: dono" on public.orcamentos
  for all to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

-- Item só pode ser ligado a um orçamento do próprio usuário.
drop policy if exists "orcamento_itens: dono" on public.orcamento_itens;
create policy "orcamento_itens: dono" on public.orcamento_itens
  for all to authenticated
  using ((select auth.uid()) = usuario_id)
  with check (
    (select auth.uid()) = usuario_id
    and exists (
      select 1 from public.orcamentos o
      where o.id = orcamento_id and o.usuario_id = (select auth.uid())
    )
  );

-- 5) Salvar orçamento + itens de uma vez só (tudo ou nada).
--    Roda com as permissões de quem chama, então a segurança acima continua valendo.
create or replace function public.salvar_orcamento(p_id uuid, p_orcamento jsonb, p_itens jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.orcamentos set
    cliente_nome           = coalesce(p_orcamento ->> 'cliente_nome', ''),
    cliente_telefone       = coalesce(p_orcamento ->> 'cliente_telefone', ''),
    data                   = (p_orcamento ->> 'data')::date,
    status                 = p_orcamento ->> 'status',
    modo_exibicao          = p_orcamento ->> 'modo_exibicao',
    valor_fechado_centavos = (p_orcamento ->> 'valor_fechado_centavos')::bigint,
    unidade_padrao         = p_orcamento ->> 'unidade_padrao'
  where id = p_id and usuario_id = (select auth.uid());

  if not found then
    raise exception 'orcamento_nao_encontrado';
  end if;

  delete from public.orcamento_itens where orcamento_id = p_id;

  insert into public.orcamento_itens
    (orcamento_id, usuario_id, ordem, descricao, quantidade, unidade, valor_unitario_centavos)
  select
    p_id,
    (select auth.uid()),
    (item ->> 'ordem')::integer,
    item ->> 'descricao',
    (item ->> 'quantidade')::numeric,
    item ->> 'unidade',
    (item ->> 'valor_unitario_centavos')::bigint
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as item;
end;
$$;

revoke execute on function public.salvar_orcamento(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.salvar_orcamento(uuid, jsonb, jsonb) to authenticated;
