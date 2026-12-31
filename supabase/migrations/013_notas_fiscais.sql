-- =====================================================================
-- OrçaSempre — Notas fiscais nas despesas (compras de material)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 008_financeiro.sql e do 006_materiais.sql já rodados. Pode rodar mais de uma vez.
--
-- O que muda:
-- - Cada despesa pode ter a foto (ou PDF) da nota fiscal e o nome da loja.
-- - Compra de material pode ter os itens da nota (material, quantidade, preço).
--   Esses itens ficam guardados por loja e data: no futuro servem para comparar preços.
-- - Pasta PRIVADA "notas" no Storage: só o dono vê os próprios arquivos.
-- - Nova versão da Política de Privacidade explicando esses dados (não pede novo aceite).
-- =====================================================================

-- 1) Loja e arquivo da nota na despesa.
alter table public.despesas
  add column if not exists loja text not null default '' check (length(loja) <= 120),
  add column if not exists nota_arquivo text check (nota_arquivo is null or length(nota_arquivo) <= 300);

-- 2) Itens da nota (só para compra de material).
create table if not exists public.despesa_itens (
  id                      uuid primary key default gen_random_uuid(),
  usuario_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  despesa_id              uuid not null references public.despesas (id) on delete cascade,
  ordem                   smallint not null default 0,
  material                text not null check (length(material) between 1 and 200), -- nome padronizado (sem acento, minúsculo)
  nome                    text not null check (length(trim(nome)) between 1 and 200),
  unidade                 text not null check (unidade in ('unidade', 'metro', 'rolo', 'cartela')),
  quantidade_mil          bigint not null check (quantidade_mil > 0 and quantidade_mil <= 1000000000),
  valor_unitario_centavos bigint not null check (valor_unitario_centavos >= 0 and valor_unitario_centavos <= 100000000),
  criado_em               timestamptz not null default now()
);

create index if not exists despesa_itens_despesa_idx on public.despesa_itens (despesa_id);
create index if not exists despesa_itens_material_idx on public.despesa_itens (usuario_id, material);

-- Segurança: cada eletricista só vê e mexe nos próprios itens, e só em despesas dele.
alter table public.despesa_itens enable row level security;

drop policy if exists "despesa_itens: dono" on public.despesa_itens;
create policy "despesa_itens: dono" on public.despesa_itens
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.despesas d where d.id = despesa_id and d.usuario_id = (select auth.uid()))
  );

-- 3) Troca todos os itens de uma despesa de uma vez (apaga os antigos e grava os novos juntos).
create or replace function public.salvar_itens_despesa(p_despesa uuid, p_itens jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (select 1 from public.despesas where id = p_despesa and usuario_id = (select auth.uid())) then
    raise exception 'despesa_nao_encontrada';
  end if;
  if jsonb_typeof(coalesce(p_itens, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_itens, '[]'::jsonb)) > 100 then
    raise exception 'itens_invalidos';
  end if;

  delete from public.despesa_itens where despesa_id = p_despesa;

  insert into public.despesa_itens (usuario_id, despesa_id, ordem, material, nome, unidade, quantidade_mil, valor_unitario_centavos)
  select (select auth.uid()), p_despesa, (i.ord - 1)::smallint,
         i.item ->> 'material', trim(i.item ->> 'nome'), i.item ->> 'unidade',
         (i.item ->> 'quantidade_mil')::bigint, (i.item ->> 'valor_unitario_centavos')::bigint
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) with ordinality as i(item, ord);
end;
$$;

revoke execute on function public.salvar_itens_despesa(uuid, jsonb) from public, anon;
grant execute on function public.salvar_itens_despesa(uuid, jsonb) to authenticated;

-- 4) Pasta das notas (Storage). PRIVADA: só o dono vê.
--    Foto (PNG, JPG, WEBP) ou PDF, de até 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notas', 'notas', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "notas: ver a própria pasta" on storage.objects;
create policy "notas: ver a própria pasta" on storage.objects
  for select to authenticated
  using (bucket_id = 'notas' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "notas: enviar na própria pasta" on storage.objects;
create policy "notas: enviar na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'notas' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "notas: apagar da própria pasta" on storage.objects;
create policy "notas: apagar da própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'notas' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 5) Política de Privacidade: nova versão explicando as notas (não pede novo aceite).
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1, d.titulo, novo.conteudo,
  $t$Explica as notas fiscais e os itens de compra que você pode anexar às despesas.$t$, false
from public.documentos_legais d
cross join lateral (select replace(d.conteudo,
      $t$despesas da obra. Tratados como operador, conforme a seção 3.$t$,
      $t$despesas da obra. Tratados como operador, conforme a seção 3.

### Notas fiscais e compras de material (opcionais)

- Fotos ou arquivos de notas fiscais que você anexa às despesas, o nome da loja e os itens que você anota (material, quantidade e preço): para você guardar o comprovante, ver quanto gastou em cada obra e atualizar os seus preços de material. Base legal: execução do contrato.
- A nota pode conter dados pessoais (por exemplo, um CPF). O arquivo fica numa pasta privada que só você acessa, e o OrçaSempre não lê nem copia os dados dele.
- Se no futuro quisermos usar preços de materiais de forma agregada e anônima (por exemplo, para comparar preços entre lojas), esta política será atualizada antes e você será avisado.$t$) as conteudo) novo
where d.tipo = $t$privacidade$t$
  and d.versao = (select max(versao) from public.documentos_legais where tipo = $t$privacidade$t$)
  and d.conteudo not like $t$%### Notas fiscais e compras de material%$t$
  and novo.conteudo like $t$%### Notas fiscais e compras de material%$t$;

-- Conferência
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'despesas' and column_name in ('loja', 'nota_arquivo')) = 2 as despesas_ok,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'despesa_itens') as itens_ok,
  exists (select 1 from storage.buckets where id = 'notas' and not public) as pasta_privada_ok,
  (select conteudo like '%### Notas fiscais e compras de material%' from public.documentos_legais
     where tipo = 'privacidade' order by versao desc limit 1) as privacidade_ok;
