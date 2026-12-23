-- =====================================================================
-- TESTE: um usuário não vê nem mexe nos orçamentos de outro.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Cria 2 usuários de mentira, testa e apaga os dois no final.
-- Se der erro no meio, nada fica salvo (o teste roda numa transação).
-- Resultado esperado: uma linha "OK: isolamento por usuário funcionando".
-- Se algo falhar, aparece um erro começando com "FALHOU:".
-- =====================================================================

begin;

-- Dois usuários de teste.
insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-00000000000a', 'authenticated', 'authenticated', 'teste-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-00000000000b', 'authenticated', 'authenticated', 'teste-b@orcafacil.invalid');

-- Passa a agir como um usuário logado comum (sujeito às regras de segurança).
set local role authenticated;

-- ---------- Usuário A cria um orçamento com 1 item ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000a","role":"authenticated"}', true);

-- Desde o 009, orçamento só nasce pela função criar_orcamento (com limite grátis);
-- aqui o teste cria direto como administrador, para usar um id fixo.
reset role;
insert into public.orcamentos (usuario_id, id, cliente_nome)
values ('00000000-0000-4000-a000-00000000000a', '00000000-0000-4000-b000-000000000001', 'Cliente do A');
set local role authenticated;

select public.salvar_orcamento(
  '00000000-0000-4000-b000-000000000001',
  '{"cliente_nome":"Cliente do A","cliente_telefone":"","data":"2026-12-14","status":"rascunho","modo_exibicao":"detalhado","valor_fechado_centavos":null,"unidade_padrao":"ponto"}',
  '[{"ordem":0,"descricao":"Ponto de tomada","quantidade":"25.000","unidade":"ponto","valor_unitario_centavos":4000}]'
);

-- ---------- Usuário B tenta ver e mexer ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000b","role":"authenticated"}', true);

do $$
declare
  n integer;
begin
  if exists (select 1 from public.orcamentos) then
    raise exception 'FALHOU: B consegue ver o orçamento de A';
  end if;
  if exists (select 1 from public.orcamento_itens) then
    raise exception 'FALHOU: B consegue ver os itens de A';
  end if;

  update public.orcamentos set cliente_nome = 'invadido' where id = '00000000-0000-4000-b000-000000000001';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu alterar o orçamento de A'; end if;

  delete from public.orcamentos where id = '00000000-0000-4000-b000-000000000001';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: B conseguiu apagar o orçamento de A'; end if;

  -- B tenta pendurar um item no orçamento de A.
  begin
    insert into public.orcamento_itens (orcamento_id, ordem, descricao, quantidade, unidade)
    values ('00000000-0000-4000-b000-000000000001', 1, 'intruso', 1, 'unidade');
    raise exception 'FALHOU: B conseguiu adicionar item no orçamento de A';
  exception when insufficient_privilege then null; -- bloqueado, como deve ser
  end;

  -- B tenta salvar por cima do orçamento de A pela função.
  begin
    perform public.salvar_orcamento(
      '00000000-0000-4000-b000-000000000001',
      '{"cliente_nome":"invadido","cliente_telefone":"","data":"2026-12-14","status":"rascunho","modo_exibicao":"detalhado","valor_fechado_centavos":null,"unidade_padrao":null}',
      '[]'
    );
    raise exception 'FALHOU: B conseguiu salvar o orçamento de A';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if; -- "orcamento_nao_encontrado" é o esperado
  end;
end $$;

-- ---------- A confere que nada mudou ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000a","role":"authenticated"}', true);

do $$
begin
  if (select cliente_nome from public.orcamentos where id = '00000000-0000-4000-b000-000000000001') is distinct from 'Cliente do A' then
    raise exception 'FALHOU: o orçamento de A foi alterado';
  end if;
  if (select count(*) from public.orcamento_itens where orcamento_id = '00000000-0000-4000-b000-000000000001') <> 1 then
    raise exception 'FALHOU: os itens de A foram alterados';
  end if;
end $$;

-- ---------- Limpeza: apaga os usuários de teste (e, junto, os dados deles) ----------
reset role;
delete from auth.users where id in ('00000000-0000-4000-a000-00000000000a', '00000000-0000-4000-a000-00000000000b');
commit;

select 'OK: isolamento por usuário funcionando' as resultado;
