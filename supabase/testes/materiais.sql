-- =====================================================================
-- TESTE DOS MATERIAIS: um eletricista não vê nem mexe nos preços de outro,
-- e o item de material é salvo com a marca "material".
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 006_materiais.sql já rodado. Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: materiais funcionando".
-- =====================================================================

begin;

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000a2', 'authenticated', 'authenticated', 'mat-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000b2', 'authenticated', 'authenticated', 'mat-b@orcafacil.invalid');

set local role authenticated;

-- ---------- A guarda um preço e salva um orçamento com material ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a2","role":"authenticated"}', true);

insert into public.precos_materiais (material, nome, unidade, preco_centavos)
values ('fita isolante', 'Fita isolante', 'rolo', 850);

-- Desde o 009, orçamento só nasce pela função criar_orcamento (com limite grátis);
-- aqui o teste cria direto como administrador, para usar um id fixo.
reset role;
insert into public.orcamentos (usuario_id, id, cliente_nome) values ('00000000-0000-4000-a000-0000000000a2', '00000000-0000-4000-b000-0000000000a2', 'Cliente do A');
set local role authenticated;

select public.salvar_orcamento(
  '00000000-0000-4000-b000-0000000000a2',
  '{"cliente_nome":"Cliente do A","cliente_telefone":"","data":"2026-12-16","status":"rascunho","modo_exibicao":"detalhado","valor_fechado_centavos":null,"unidade_padrao":"unidade"}',
  '[{"ordem":0,"descricao":"Troca de tomada","quantidade":"1.000","unidade":"unidade","valor_unitario_centavos":6000,"servico_id":null,"faixa":null,"material":null},
    {"ordem":1,"descricao":"Fita isolante","quantidade":"1.000","unidade":"rolo","valor_unitario_centavos":850,"servico_id":null,"faixa":null,"material":"fita isolante"}]'
);

do $$
begin
  if (select material from public.orcamento_itens where ordem = 1) is distinct from 'fita isolante' then
    raise exception 'FALHOU: o item de material não guardou a marca';
  end if;
  if (select material from public.orcamento_itens where ordem = 0) is not null then
    raise exception 'FALHOU: o serviço ficou marcado como material';
  end if;
end $$;

-- ---------- B tenta ver e mexer nos preços de A ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000b2","role":"authenticated"}', true);

do $$
declare
  n integer;
begin
  if exists (select 1 from public.precos_materiais) then
    raise exception 'FALHOU: B consegue ver os preços de A';
  end if;

  update public.precos_materiais set preco_centavos = 1 where material = 'fita isolante';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B alterou o preço de A'; end if;

  delete from public.precos_materiais where material = 'fita isolante';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B apagou o preço de A'; end if;

  begin
    insert into public.precos_materiais (usuario_id, material, nome, unidade, preco_centavos)
    values ('00000000-0000-4000-a000-0000000000a2', 'cabo', 'Cabo', 'metro', 100);
    raise exception 'FALHOU: B gravou preço em nome de A';
  exception when insufficient_privilege then null;
  end;

  -- B guarda o próprio preço do mesmo material: pode, e é separado do de A.
  insert into public.precos_materiais (material, nome, unidade, preco_centavos)
  values ('fita isolante', 'Fita isolante', 'rolo', 999);
end $$;

-- ---------- A confere que o preço dele não mudou ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a2","role":"authenticated"}', true);

do $$
begin
  if (select count(*) from public.precos_materiais) <> 1
     or (select preco_centavos from public.precos_materiais where material = 'fita isolante') <> 850 then
    raise exception 'FALHOU: o preço de A mudou ou A vê o preço de B';
  end if;
end $$;

select 'OK: materiais funcionando' as resultado;

rollback;
