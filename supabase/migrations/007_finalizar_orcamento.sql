-- =====================================================================
-- OrçaSempre — Etapa "Finalizar orçamento": valores, pagamento e opções do PDF
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 006_materiais.sql já rodado. Pode rodar mais de uma vez.
-- Para desfazer: 007_finalizar_orcamento_desfazer.sql
--
-- Dinheiro em CENTAVOS (bigint). Percentual em CENTÉSIMOS de ponto (5,5% = 550).
-- Tudo aqui é opcional: os orçamentos antigos continuam abrindo como antes.
-- =====================================================================

-- 1) Configurações do negócio: preenchidas uma vez, usadas em todos os orçamentos.
create table if not exists public.configuracoes_negocio (
  usuario_id              uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Dados de pagamento
  pix_favorecido          text not null default '' check (length(pix_favorecido) <= 120),
  pix_tipo                text check (pix_tipo in ('cpf', 'cnpj', 'celular', 'email', 'aleatoria')),
  pix_chave               text not null default '' check (length(pix_chave) <= 120),
  banco                   text not null default '' check (length(banco) <= 80),
  agencia                 text not null default '' check (length(agencia) <= 20),
  conta                   text not null default '' check (length(conta) <= 30),
  conta_tipo              text check (conta_tipo in ('corrente', 'poupanca')),
  observacao_pagamento    text not null default '' check (length(observacao_pagamento) <= 500),
  -- Padrões do orçamento e do PDF
  validade_dias           integer not null default 15 check (validade_dias between 1 and 365),
  cor_destaque            text not null default '#1d4ed8' check (cor_destaque ~ '^#[0-9a-fA-F]{6}$'),
  incluir_dados_pagamento boolean not null default true,
  incluir_manual          boolean not null default false,
  incluir_apresentacao    boolean not null default false,
  apresentacao_posicao    text not null default 'depois' check (apresentacao_posicao in ('antes', 'depois')),
  incluir_assinatura      boolean not null default true,
  -- Páginas da apresentação da empresa (caminhos no Storage "apresentacoes"), em ordem.
  apresentacao_arquivos   text[] not null default '{}' check (cardinality(apresentacao_arquivos) <= 5),
  atualizado_em           timestamptz not null default now()
);

drop trigger if exists configuracoes_negocio_atualizado_em on public.configuracoes_negocio;
create trigger configuracoes_negocio_atualizado_em
  before update on public.configuracoes_negocio
  for each row execute function public.tocar_atualizado_em();

alter table public.configuracoes_negocio enable row level security;

drop policy if exists "configuracoes_negocio: dono" on public.configuracoes_negocio;
create policy "configuracoes_negocio: dono" on public.configuracoes_negocio
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

-- 2) Campos novos do orçamento (todos opcionais).
alter table public.orcamentos
  add column if not exists validade                 date,
  add column if not exists mao_obra_centavos        bigint check (mao_obra_centavos >= 0),
  add column if not exists deslocamento_centavos    bigint check (deslocamento_centavos >= 0), -- vazio = sem deslocamento
  add column if not exists nota_fiscal_tipo         text check (nota_fiscal_tipo in ('reais', 'percentual')), -- vazio = sem acréscimo
  add column if not exists nota_fiscal_valor        bigint check (nota_fiscal_valor > 0),
  add column if not exists condicao_pagamento       text check (condicao_pagamento in ('a_vista', 'parcelado', 'sinal')),
  add column if not exists parcelas                 integer check (parcelas between 2 and 24),
  add column if not exists primeira_parcela         date,
  add column if not exists sinal_tipo               text check (sinal_tipo in ('reais', 'percentual')),
  add column if not exists sinal_valor              bigint check (sinal_valor > 0),
  add column if not exists formas_pagamento         text[] not null default '{}',
  add column if not exists incluir_dados_pagamento  boolean,
  add column if not exists observacoes              text not null default '' check (length(observacoes) <= 2000),
  add column if not exists pdf_manual               boolean,
  add column if not exists pdf_apresentacao         boolean,
  add column if not exists pdf_apresentacao_posicao text check (pdf_apresentacao_posicao in ('antes', 'depois')),
  add column if not exists pdf_assinatura           boolean,
  add column if not exists cor_destaque             text check (cor_destaque ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists total_centavos           bigint check (total_centavos >= 0), -- total na última finalização
  add column if not exists finalizado_em            timestamptz; -- vazio = etapa "Finalizar" ainda não foi salva

-- 3) O que o cliente vai pagar, linha por linha (para o futuro "contas a receber").
--    Recalculado a cada vez que a etapa "Finalizar" é salva.
create table if not exists public.orcamento_recebimentos (
  id             uuid primary key default gen_random_uuid(),
  orcamento_id   uuid not null references public.orcamentos (id) on delete cascade,
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo           text not null check (tipo in ('a_vista', 'sinal', 'restante', 'parcela')),
  numero         integer not null check (numero between 1 and 24),
  vencimento     date, -- vazio = combinar com o cliente
  valor_centavos bigint not null check (valor_centavos >= 0),
  criado_em      timestamptz not null default now()
);

create index if not exists orcamento_recebimentos_orcamento_idx on public.orcamento_recebimentos (orcamento_id, tipo, numero);
create index if not exists orcamento_recebimentos_usuario_idx on public.orcamento_recebimentos (usuario_id, vencimento);

alter table public.orcamento_recebimentos enable row level security;

drop policy if exists "orcamento_recebimentos: dono" on public.orcamento_recebimentos;
create policy "orcamento_recebimentos: dono" on public.orcamento_recebimentos
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.orcamentos o where o.id = orcamento_id and o.usuario_id = (select auth.uid()))
  );

-- 4) Salvar a etapa "Finalizar" de uma vez só (tudo ou nada).
--    Não mexe nos itens: eles continuam sendo salvos por salvar_orcamento.
create or replace function public.salvar_finalizacao(p_id uuid, p_dados jsonb, p_recebimentos jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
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

-- 5) Pasta da apresentação da empresa (Storage). PRIVADA: só o dono vê.
--    Imagens PNG ou JPG de até 5 MB (até 5 páginas, controlado pelo app).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apresentacoes', 'apresentacoes', false, 5242880, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "apresentacoes: ver a própria pasta" on storage.objects;
create policy "apresentacoes: ver a própria pasta" on storage.objects
  for select to authenticated
  using (bucket_id = 'apresentacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "apresentacoes: enviar na própria pasta" on storage.objects;
create policy "apresentacoes: enviar na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'apresentacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "apresentacoes: apagar da própria pasta" on storage.objects;
create policy "apresentacoes: apagar da própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'apresentacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
