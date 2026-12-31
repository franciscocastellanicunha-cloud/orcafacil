-- =====================================================================
-- OrçaSempre — Agenda de compromissos
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez. Para desfazer: 005_agenda_desfazer.sql
--
-- Data e hora são do horário de Brasília (America/Sao_Paulo).
-- O cliente fica no próprio compromisso (nome/telefone/endereço) porque o app
-- ainda não tem cadastro de clientes. Compromissos não são apagados (histórico).
-- =====================================================================

create table if not exists public.compromissos (
  id                  uuid primary key default gen_random_uuid(),
  usuario_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo              text not null check (length(trim(titulo)) > 0),
  tipo                text not null default 'servico'
                        check (tipo in ('visita_tecnica', 'servico', 'orcamento', 'retorno', 'outro')),
  data                date not null,
  hora                time not null,
  duracao_minutos     integer check (duracao_minutos > 0 and duracao_minutos <= 1440), -- vazio = não informada
  cliente_nome        text not null default '',
  cliente_telefone    text not null default '',
  endereco            text not null default '',
  orcamento_id        uuid references public.orcamentos (id) on delete set null,
  observacoes         text not null default '',
  status              text not null default 'agendado'
                        check (status in ('agendado', 'concluido', 'cancelado', 'remarcado')),
  lembrete            text not null default '1h' check (lembrete in ('nenhum', '30min', '1h', '1dia')),
  -- Controle de envio do lembrete (para nunca avisar duas vezes). Preparado para outros canais (ex.: WhatsApp).
  lembrete_enviado_em timestamptz,
  lembrete_canal      text,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);

create index if not exists compromissos_usuario_data_idx on public.compromissos (usuario_id, data, hora);

-- "atualizado_em" automático (função do 001_perfis.sql).
drop trigger if exists compromissos_atualizado_em on public.compromissos;
create trigger compromissos_atualizado_em
  before update on public.compromissos
  for each row execute function public.tocar_atualizado_em();

-- Mudou data, hora ou lembrete (ex.: remarcou)? O lembrete volta a ficar pendente.
create or replace function public.compromisso_rearmar_lembrete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.data is distinct from old.data
     or new.hora is distinct from old.hora
     or new.lembrete is distinct from old.lembrete then
    new.lembrete_enviado_em = null;
    new.lembrete_canal = null;
  end if;
  return new;
end;
$$;

drop trigger if exists compromissos_rearmar_lembrete on public.compromissos;
create trigger compromissos_rearmar_lembrete
  before update on public.compromissos
  for each row execute function public.compromisso_rearmar_lembrete();

-- Segurança: cada eletricista só vê e mexe nos próprios compromissos.
-- Não há permissão de apagar: cancelar muda o status e o histórico fica guardado.
alter table public.compromissos enable row level security;

drop policy if exists "compromissos: ver" on public.compromissos;
create policy "compromissos: ver" on public.compromissos
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Só liga a um orçamento do próprio usuário.
drop policy if exists "compromissos: criar" on public.compromissos;
create policy "compromissos: criar" on public.compromissos
  for insert to authenticated
  with check (
    usuario_id = (select auth.uid())
    and (orcamento_id is null or exists (
      select 1 from public.orcamentos o where o.id = orcamento_id and o.usuario_id = (select auth.uid())
    ))
  );

drop policy if exists "compromissos: alterar" on public.compromissos;
create policy "compromissos: alterar" on public.compromissos
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and (orcamento_id is null or exists (
      select 1 from public.orcamentos o where o.id = orcamento_id and o.usuario_id = (select auth.uid())
    ))
  );
