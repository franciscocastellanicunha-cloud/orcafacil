-- =====================================================================
-- OrçaSempre — Dados da Empresa (aba em /painel/empresa)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema.
--
-- Reaproveita a tabela "perfis" (001_perfis.sql):
--   nome      -> Seu nome
--   telefone  -> Seu telefone
--   empresa   -> Nome da empresa
--   logo_url  -> Logo da empresa
-- e acrescenta os campos que faltavam.
-- =====================================================================

-- 1) Campos novos.
alter table public.perfis
  add column if not exists documento_tipo  text not null default 'cnpj',
  add column if not exists documento       text not null default '',
  add column if not exists instagram       text not null default '',
  add column if not exists email_comercial text not null default '';

alter table public.perfis drop constraint if exists perfis_documento_tipo_check;
alter table public.perfis
  add constraint perfis_documento_tipo_check check (documento_tipo in ('cpf', 'cnpj'));

-- 2) Permite criar o próprio perfil (para contas antigas que ficaram sem perfil).
drop policy if exists "criar o próprio perfil" on public.perfis;
create policy "criar o próprio perfil" on public.perfis
  for insert to authenticated
  with check ((select auth.uid()) = id);

-- 3) Pasta de logos (Storage). Pública para leitura, porque a logo aparece
--    no orçamento e no PDF enviado ao cliente. Limite: 2 MB, PNG ou JPG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 4) Cada pessoa só mexe na própria pasta: logos/<id do usuário>/...
drop policy if exists "logos: ver a própria pasta" on storage.objects;
create policy "logos: ver a própria pasta" on storage.objects
  for select to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "logos: enviar na própria pasta" on storage.objects;
create policy "logos: enviar na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "logos: trocar na própria pasta" on storage.objects;
create policy "logos: trocar na própria pasta" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "logos: apagar da própria pasta" on storage.objects;
create policy "logos: apagar da própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
