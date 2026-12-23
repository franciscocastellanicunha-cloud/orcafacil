-- =====================================================================
-- TESTE DA AGENDA: um usuário não vê nem mexe nos compromissos de outro,
-- não liga compromisso em orçamento alheio, e o lembrete "rearma" ao remarcar.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 005_agenda.sql já rodado. Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: agenda funcionando".
-- Se algo falhar, aparece um erro começando com "FALHOU:".
-- =====================================================================

begin;

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000a1', 'authenticated', 'authenticated', 'agenda-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000b1', 'authenticated', 'authenticated', 'agenda-b@orcafacil.invalid');

set local role authenticated;

-- ---------- A cria um orçamento e um compromisso ligado a ele ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a1","role":"authenticated"}', true);

-- Desde o 009, orçamento só nasce pela função criar_orcamento (com limite grátis);
-- aqui o teste cria direto como administrador, para usar um id fixo.
reset role;
insert into public.orcamentos (usuario_id, id, cliente_nome)
values ('00000000-0000-4000-a000-0000000000a1', '00000000-0000-4000-b000-0000000000a1', 'Cliente do A');
set local role authenticated;

insert into public.compromissos (id, usuario_id, titulo, data, hora, orcamento_id)
values ('00000000-0000-4000-c000-0000000000a1', '00000000-0000-4000-a000-0000000000a1',
        'Instalar chuveiro', '2026-12-17', '14:00', '00000000-0000-4000-b000-0000000000a1');

-- Simula o lembrete já enviado e confere que remarcar limpa a marca.
update public.compromissos set lembrete_enviado_em = now(), lembrete_canal = 'navegador'
where id = '00000000-0000-4000-c000-0000000000a1';

do $$
begin
  if (select lembrete_enviado_em from public.compromissos where id = '00000000-0000-4000-c000-0000000000a1') is null then
    raise exception 'FALHOU: não gravou o envio do lembrete';
  end if;
  update public.compromissos set hora = '15:00', status = 'remarcado' where id = '00000000-0000-4000-c000-0000000000a1';
  if (select lembrete_enviado_em from public.compromissos where id = '00000000-0000-4000-c000-0000000000a1') is not null then
    raise exception 'FALHOU: remarcar não rearmou o lembrete';
  end if;
end $$;

-- ---------- B tenta ver e mexer ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000b1","role":"authenticated"}', true);

do $$
declare
  n integer;
begin
  if exists (select 1 from public.compromissos) then
    raise exception 'FALHOU: B consegue ver o compromisso de A';
  end if;

  update public.compromissos set titulo = 'invadido' where id = '00000000-0000-4000-c000-0000000000a1';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu alterar o compromisso de A'; end if;

  delete from public.compromissos where id = '00000000-0000-4000-c000-0000000000a1';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu apagar o compromisso de A'; end if;

  -- B tenta criar compromisso em nome de A.
  begin
    insert into public.compromissos (usuario_id, titulo, data, hora)
    values ('00000000-0000-4000-a000-0000000000a1', 'intruso', '2026-12-17', '10:00');
    raise exception 'FALHOU: B criou compromisso em nome de A';
  exception when insufficient_privilege then null;
  end;

  -- B tenta ligar o próprio compromisso ao orçamento de A.
  begin
    insert into public.compromissos (usuario_id, titulo, data, hora, orcamento_id)
    values ('00000000-0000-4000-a000-0000000000b1', 'espião', '2026-12-17', '10:00', '00000000-0000-4000-b000-0000000000a1');
    raise exception 'FALHOU: B ligou compromisso ao orçamento de A';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- A confere que nada mudou ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a1","role":"authenticated"}', true);

do $$
begin
  if not exists (
    select 1 from public.compromissos
    where id = '00000000-0000-4000-c000-0000000000a1' and titulo = 'Instalar chuveiro'
  ) then
    raise exception 'FALHOU: o compromisso de A sumiu ou foi alterado';
  end if;
end $$;

select 'OK: agenda funcionando' as resultado;

rollback;
