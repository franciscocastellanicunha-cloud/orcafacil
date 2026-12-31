-- =====================================================================
-- OrçaSempre — Catálogo de serviços com 3 faixas de preço (Simples / Médio / Complexo)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Depois rode o 004_catalogo_seed.sql (os 27 serviços de referência).
-- Pode rodar mais de uma vez. Para desfazer: 004_catalogo_desfazer.sql
--
-- Preços em CENTAVOS (bigint), nunca em número quebrado (float).
-- Preços salvos POR USUÁRIO (cada conta é de um eletricista).
-- =====================================================================

-- 1) Serviços.
--    usuario_id vazio  -> serviço de REFERÊNCIA (seed), igual para todos, ninguém altera pelo app.
--    usuario_id cheio  -> serviço PRÓPRIO do eletricista.
create table if not exists public.servicos (
  id                      uuid primary key default gen_random_uuid(),
  usuario_id              uuid references auth.users (id) on delete cascade,
  chave                   text unique, -- identificador fixo dos serviços de referência (seed)
  categoria               text not null,
  nome                    text not null check (length(trim(nome)) > 0),
  unidade                 text not null,
  preco_simples_centavos  bigint not null check (preco_simples_centavos >= 0),
  preco_medio_centavos    bigint not null check (preco_medio_centavos >= 0),
  preco_complexo_centavos bigint not null check (preco_complexo_centavos >= 0),
  quando_simples          text not null default '',
  quando_medio            text not null default '',
  quando_complexo         text not null default '',
  criado_em               timestamptz not null default now(),
  atualizado_em           timestamptz not null default now(),
  -- Referência sempre tem chave; serviço próprio nunca tem.
  constraint servicos_referencia_ou_proprio check ((usuario_id is null) = (chave is not null))
);

create index if not exists servicos_usuario_idx on public.servicos (usuario_id);

drop trigger if exists servicos_atualizado_em on public.servicos;
create trigger servicos_atualizado_em
  before update on public.servicos
  for each row execute function public.tocar_atualizado_em();

-- 2) Preço personalizado do eletricista para um serviço de REFERÊNCIA.
--    Uma linha por usuário + serviço + faixa. O preço de referência original não muda.
create table if not exists public.servico_precos (
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  servico_id     uuid not null references public.servicos (id) on delete cascade,
  faixa          text not null check (faixa in ('simples', 'medio', 'complexo')),
  valor_centavos bigint not null check (valor_centavos >= 0),
  atualizado_em  timestamptz not null default now(),
  primary key (usuario_id, servico_id, faixa)
);

-- 3) Segurança.
alter table public.servicos enable row level security;
alter table public.servico_precos enable row level security;

-- Cada um vê os de referência e os próprios.
drop policy if exists "servicos: ver" on public.servicos;
create policy "servicos: ver" on public.servicos
  for select to authenticated
  using (usuario_id is null or usuario_id = (select auth.uid()));

-- Só cria/altera/apaga os próprios (os de referência têm usuario_id vazio, então ficam protegidos).
drop policy if exists "servicos: criar proprio" on public.servicos;
create policy "servicos: criar proprio" on public.servicos
  for insert to authenticated
  with check (usuario_id = (select auth.uid()) and chave is null);

drop policy if exists "servicos: alterar proprio" on public.servicos;
create policy "servicos: alterar proprio" on public.servicos
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and chave is null);

drop policy if exists "servicos: apagar proprio" on public.servicos;
create policy "servicos: apagar proprio" on public.servicos
  for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- Preço personalizado: só os próprios, e só para serviço de referência.
drop policy if exists "servico_precos: dono" on public.servico_precos;
create policy "servico_precos: dono" on public.servico_precos
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.servicos s where s.id = servico_id and s.usuario_id is null)
  );

-- 4) Item do orçamento: de qual serviço veio e qual faixa foi usada (uso interno; o cliente não vê).
--    O valor unitário continua gravado no próprio item: mudar o catálogo não altera orçamentos já feitos.
alter table public.orcamento_itens
  add column if not exists servico_id uuid references public.servicos (id) on delete set null,
  add column if not exists faixa      text;

alter table public.orcamento_itens drop constraint if exists orcamento_itens_faixa_check;
alter table public.orcamento_itens
  add constraint orcamento_itens_faixa_check
  check (faixa is null or faixa in ('simples', 'medio', 'complexo', 'personalizado'));

-- 5) Função de salvar o orçamento, agora gravando servico_id e faixa.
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
    (orcamento_id, usuario_id, ordem, descricao, quantidade, unidade, valor_unitario_centavos, servico_id, faixa)
  select
    p_id,
    (select auth.uid()),
    (item ->> 'ordem')::integer,
    item ->> 'descricao',
    (item ->> 'quantidade')::numeric,
    item ->> 'unidade',
    (item ->> 'valor_unitario_centavos')::bigint,
    -- Só liga a um serviço que este usuário consegue ver (referência ou próprio).
    (select s.id from public.servicos s where s.id = (item ->> 'servico_id')::uuid),
    item ->> 'faixa'
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as item;
end;
$$;

revoke execute on function public.salvar_orcamento(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.salvar_orcamento(uuid, jsonb, jsonb) to authenticated;
