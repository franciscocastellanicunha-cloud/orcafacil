-- =====================================================================
-- TESTE do catálogo de serviços. Rode DEPOIS do 004_catalogo.sql e do 004_catalogo_seed.sql.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Cria 2 usuários de mentira, testa e apaga os dois no final.
-- Resultado esperado: uma linha "OK: catálogo funcionando".
-- Se algo falhar, aparece um erro começando com "FALHOU:".
-- =====================================================================

begin;

-- ---------- Seed: 27 serviços de referência, sem duplicar ----------
do $$
begin
  if (select count(*) from public.servicos where usuario_id is null) <> 27 then
    raise exception 'FALHOU: esperava 27 serviços de referência, há %',
      (select count(*) from public.servicos where usuario_id is null);
  end if;
  if exists (
    select nome from public.servicos where usuario_id is null group by nome having count(*) > 1
  ) then
    raise exception 'FALHOU: há serviço de referência duplicado';
  end if;
  if (select preco_medio_centavos from public.servicos where chave = 'troca-de-tomada') <> 6000 then
    raise exception 'FALHOU: o preço Médio da troca de tomada deveria ser R$ 60,00';
  end if;
end $$;

-- Dois usuários de teste.
insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000c1', 'authenticated', 'authenticated', 'teste-c1@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000c2', 'authenticated', 'authenticated', 'teste-c2@orcafacil.invalid');

set local role authenticated;

-- ---------- Usuário A: salva "seu preço" e cria um serviço próprio ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c1","role":"authenticated"}', true);

insert into public.servico_precos (servico_id, faixa, valor_centavos)
select id, 'medio', 7000 from public.servicos where chave = 'troca-de-tomada';

insert into public.servicos (id, usuario_id, categoria, nome, unidade,
  preco_simples_centavos, preco_medio_centavos, preco_complexo_centavos)
values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-0000000000c1',
  'Outros', 'Serviço próprio do A', 'servico', 8000, 8000, 8000);

do $$
declare
  n integer;
begin
  -- A não altera o preço de referência (só o dele, em outra tabela).
  update public.servicos set preco_medio_centavos = 1 where chave = 'troca-de-tomada';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário conseguiu alterar um serviço de referência'; end if;

  -- A não cria serviço de "referência" (sem dono).
  begin
    insert into public.servicos (chave, categoria, nome, unidade, preco_simples_centavos, preco_medio_centavos, preco_complexo_centavos)
    values ('falso', 'Outros', 'Falso', 'unidade', 1, 1, 1);
    raise exception 'FALHOU: usuário conseguiu criar serviço de referência';
  exception when insufficient_privilege or check_violation then null;
  end;

  -- A não grava "preço personalizado" em serviço próprio (esse é editado direto).
  begin
    insert into public.servico_precos (servico_id, faixa, valor_centavos)
    values ('00000000-0000-4000-c000-000000000001', 'medio', 1);
    raise exception 'FALHOU: preço personalizado aceito em serviço próprio';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- Usuário B: não vê nada do A ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c2","role":"authenticated"}', true);

do $$
declare
  n integer;
begin
  if (select count(*) from public.servicos where usuario_id is null) <> 27 then
    raise exception 'FALHOU: B deveria ver os 27 serviços de referência';
  end if;
  if exists (select 1 from public.servicos where id = '00000000-0000-4000-c000-000000000001') then
    raise exception 'FALHOU: B consegue ver o serviço próprio de A';
  end if;
  if exists (select 1 from public.servico_precos) then
    raise exception 'FALHOU: B consegue ver os preços de A';
  end if;

  update public.servicos set nome = 'invadido' where id = '00000000-0000-4000-c000-000000000001';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu alterar o serviço de A'; end if;

  delete from public.servico_precos;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu apagar os preços de A'; end if;
end $$;

-- ---------- A confere que nada mudou ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c1","role":"authenticated"}', true);

do $$
begin
  if (select valor_centavos from public.servico_precos sp join public.servicos s on s.id = sp.servico_id
      where s.chave = 'troca-de-tomada' and sp.faixa = 'medio') is distinct from 7000 then
    raise exception 'FALHOU: o preço de A foi alterado';
  end if;
  if (select nome from public.servicos where id = '00000000-0000-4000-c000-000000000001') <> 'Serviço próprio do A' then
    raise exception 'FALHOU: o serviço de A foi alterado';
  end if;
end $$;

-- ---------- Limpeza ----------
reset role;
do $$
begin
  -- O preço de referência continua o original.
  if (select preco_medio_centavos from public.servicos where chave = 'troca-de-tomada') <> 6000 then
    raise exception 'FALHOU: o preço de referência foi alterado';
  end if;
end $$;
delete from auth.users where id in ('00000000-0000-4000-a000-0000000000c1', '00000000-0000-4000-a000-0000000000c2');
commit;

select 'OK: catálogo funcionando' as resultado;
