-- =====================================================================
-- OrçaSempre — Materiais nos orçamentos + "preço lembrado" de cada material
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 004_catalogo.sql já rodado. Pode rodar mais de uma vez.
-- Para desfazer: 006_materiais_desfazer.sql
--
-- A LISTA de materiais sugeridos fica no app (src/lib/materiais/materiais-sugeridos.ts).
-- Aqui ficam só: a marca de "material" no item do orçamento e os preços de cada eletricista.
-- =====================================================================

-- 1) Item do orçamento que é material: guarda o identificador do material
--    (o nome normalizado: sem maiúsculas, acentos e espaços extras). Vazio = serviço.
alter table public.orcamento_itens
  add column if not exists material text check (material is null or length(material) between 1 and 200);

-- 2) Preço lembrado: o último preço que o eletricista usou para cada material.
create table if not exists public.precos_materiais (
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  material       text not null check (length(material) between 1 and 200), -- identificador (nome normalizado)
  nome           text not null check (length(trim(nome)) > 0),              -- nome como aparece
  unidade        text not null,
  preco_centavos bigint not null check (preco_centavos >= 0),
  atualizado_em  timestamptz not null default now(),
  primary key (usuario_id, material)
);

-- Segurança: cada eletricista só vê e mexe nos próprios preços.
alter table public.precos_materiais enable row level security;

drop policy if exists "precos_materiais: dono" on public.precos_materiais;
create policy "precos_materiais: dono" on public.precos_materiais
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

-- 3) Função de salvar o orçamento, agora gravando também "material".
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
    (orcamento_id, usuario_id, ordem, descricao, quantidade, unidade, valor_unitario_centavos, servico_id, faixa, material)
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
    item ->> 'faixa',
    nullif(item ->> 'material', '')
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as item;
end;
$$;

revoke execute on function public.salvar_orcamento(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.salvar_orcamento(uuid, jsonb, jsonb) to authenticated;
