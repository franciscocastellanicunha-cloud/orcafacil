-- =====================================================================
-- OrçaSempre — Tabela de perfil do eletricista
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- =====================================================================

-- 1) Tabela: um perfil para cada usuário (mesmo id do login).
create table if not exists public.perfis (
  id          uuid primary key references auth.users (id) on delete cascade,
  nome        text not null default '',
  telefone    text not null default '',
  empresa     text not null default '',
  logo_url    text,              -- usado mais tarde, no PDF do orçamento
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- 2) Segurança (RLS): cada pessoa só vê e edita o próprio perfil.
alter table public.perfis enable row level security;

drop policy if exists "ver o próprio perfil" on public.perfis;
create policy "ver o próprio perfil" on public.perfis
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "editar o próprio perfil" on public.perfis;
create policy "editar o próprio perfil" on public.perfis
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3) Cria o perfil sozinho quando alguém se cadastra.
--    Pega nome/telefone/empresa do formulário de cadastro, ou o nome do Google.
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfis (id, nome, telefone, empresa)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'empresa', '')
  );
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- 4) Atualiza "atualizado_em" sempre que o perfil mudar.
create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists perfis_atualizado_em on public.perfis;
create trigger perfis_atualizado_em
  before update on public.perfis
  for each row execute function public.tocar_atualizado_em();
