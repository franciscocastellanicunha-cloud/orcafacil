-- =====================================================================
-- TESTE DOS DOCUMENTOS LEGAIS, ACEITES, PEDIDOS, CANCELAMENTOS E ÁREA ADMINISTRATIVA
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 010_legal.sql e do 010_legal_seed.sql já rodados.
-- Roda numa transação e desfaz tudo no final.
-- Resultado esperado: uma linha "OK: documentos legais funcionando".
-- =====================================================================

begin;

-- A = eletricista comum, B = outro eletricista, M = administrador.
insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-a000-0000000000aa', 'authenticated', 'authenticated', 'legal-a@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000bb', 'authenticated', 'authenticated', 'legal-b@orcafacil.invalid'),
  ('00000000-0000-4000-a000-0000000000cc', 'authenticated', 'authenticated', 'legal-m@orcafacil.invalid');
insert into public.administradores (usuario_id) values ('00000000-0000-4000-a000-0000000000cc');

-- ---------- Qualquer pessoa (sem login) lê documentos e fornecedor ----------
set local role anon;
do $$
begin
  if not exists (select 1 from public.documentos_legais where tipo = 'termos') then
    raise exception 'FALHOU: sem login não leu os Termos (rodou o 010_legal_seed.sql?)';
  end if;
  if not exists (select 1 from public.fornecedor) then
    raise exception 'FALHOU: sem login não leu os dados do fornecedor';
  end if;
end $$;
reset role;

-- ---------- A: ninguém além do admin muda documentos ou fornecedor ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000aa","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  n integer;
begin
  if public.eh_admin() then raise exception 'FALHOU: usuário comum aparece como admin'; end if;

  begin
    perform public.publicar_documento('termos', 'Termos falsos', repeat('x', 100), 'teste', true);
    raise exception 'FALHOU: usuário comum publicou documento';
  exception when raise_exception then
    if sqlerrm <> 'sem_permissao' then raise; end if;
  end;

  begin
    insert into public.documentos_legais (tipo, versao, titulo, conteudo) values ('termos', 999, 'x', 'x');
    raise exception 'FALHOU: usuário comum inseriu documento direto';
  exception when insufficient_privilege then null;
  end;

  update public.documentos_legais set conteudo = 'alterado';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário comum alterou um documento publicado'; end if;

  delete from public.documentos_legais;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário comum apagou um documento'; end if;

  update public.fornecedor set nome_empresarial = 'Golpista';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário comum alterou os dados do fornecedor'; end if;

  -- Aceite: conta nova precisa aceitar os dois.
  if public.aceites_pendentes() <> array['privacidade', 'termos'] then
    raise exception 'FALHOU: conta nova deveria ter Termos e Privacidade pendentes, veio %', public.aceites_pendentes();
  end if;
  perform public.registrar_aceite('203.0.113.7', 'Navegador de teste', 'primeiro_acesso');
  if public.aceites_pendentes() <> '{}'::text[] then
    raise exception 'FALHOU: depois de aceitar ainda há pendência';
  end if;
  if (select count(*) from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000aa') <> 2 then
    raise exception 'FALHOU: deveria registrar 2 aceites (Termos e Privacidade)';
  end if;
  if not exists (select 1 from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000aa' and ip = '203.0.113.7' and origem = 'primeiro_acesso') then
    raise exception 'FALHOU: aceite sem IP ou origem';
  end if;

  -- Aceite não se edita, não se apaga e não se inventa para outra pessoa.
  update public.aceites set versao = 999;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário alterou o próprio aceite'; end if;
  delete from public.aceites;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário apagou o próprio aceite'; end if;
  begin
    insert into public.aceites (usuario_id, documento_id, tipo, versao, origem)
    select '00000000-0000-4000-a000-0000000000bb', id, 'termos', versao, 'cadastro' from public.documentos_legais where tipo = 'termos' limit 1;
    raise exception 'FALHOU: usuário criou aceite em nome de outro';
  exception when insufficient_privilege then null;
  end;

  -- Pedidos: abre o próprio, só como "aberto", e não responde.
  insert into public.solicitacoes (tipo, mensagem) values ('exclusao_dados', 'Quero sair');
  begin
    insert into public.solicitacoes (usuario_id, tipo) values ('00000000-0000-4000-a000-0000000000bb', 'reembolso');
    raise exception 'FALHOU: abriu pedido em nome de outro usuário';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.solicitacoes (tipo, situacao, resposta) values ('reembolso', 'concluida', 'aprovado por mim mesmo');
    raise exception 'FALHOU: abriu pedido já concluído';
  exception when insufficient_privilege then null;
  end;
  update public.solicitacoes set situacao = 'concluida';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALHOU: usuário respondeu o próprio pedido'; end if;
  begin
    perform public.responder_solicitacao((select id from public.solicitacoes limit 1), 'concluida', 'ok');
    raise exception 'FALHOU: usuário comum usou a função de responder pedido';
  exception when raise_exception then
    if sqlerrm <> 'sem_permissao' then raise; end if;
  end;

  -- Cancelamento só é registrado pelo servidor.
  begin
    insert into public.cancelamentos (usuario_id, resultado) values ('00000000-0000-4000-a000-0000000000aa', 'cancelada');
    raise exception 'FALHOU: usuário inventou um registro de cancelamento';
  exception when insufficient_privilege then null;
  end;

  -- Pagador e aviso do Asaas: só o servidor.
  begin
    perform public.registrar_pagador('00000000-0000-4000-a000-0000000000aa', 'Eu', '***');
    raise exception 'FALHOU: usuário gravou dados de pagador';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- B não vê nada de A ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000bb","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000aa') then
    raise exception 'FALHOU: B viu os aceites de A';
  end if;
  if exists (select 1 from public.solicitacoes where usuario_id = '00000000-0000-4000-a000-0000000000aa') then
    raise exception 'FALHOU: B viu os pedidos de A';
  end if;
  if exists (select 1 from public.registro_admin) then
    raise exception 'FALHOU: usuário comum viu o registro administrativo';
  end if;
end $$;

-- ---------- Admin: publica versão, edita fornecedor, responde pedido ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000cc","role":"authenticated"}', true);
do $$
declare
  v_atual integer := (select max(versao) from public.documentos_legais where tipo = 'termos');
begin
  if not public.eh_admin() then raise exception 'FALHOU: admin não reconhecido'; end if;

  update public.fornecedor set email = 'atendimento@orcafacil.invalid' where id;
  if (select email from public.fornecedor) <> 'atendimento@orcafacil.invalid' then
    raise exception 'FALHOU: admin não conseguiu editar o fornecedor';
  end if;

  -- Mudança pequena: não pede novo aceite.
  if public.publicar_documento('termos', 'Termos de Uso', repeat('Texto novo. ', 10), 'Ajuste de texto', false) <> v_atual + 1 then
    raise exception 'FALHOU: número da versão nova errado';
  end if;
  if (select versao from public.documentos_legais where tipo = 'termos' and versao = v_atual) is null then
    raise exception 'FALHOU: a versão anterior sumiu';
  end if;

  perform public.responder_solicitacao(
    (select id from public.solicitacoes where usuario_id = '00000000-0000-4000-a000-0000000000aa' limit 1), 'concluida', 'Feito');
  if not exists (select 1 from public.registro_admin where acao = 'solicitacao_concluida') then
    raise exception 'FALHOU: resposta do pedido não entrou no registro';
  end if;
  if not exists (select 1 from public.registro_admin where acao = 'documento_publicado') then
    raise exception 'FALHOU: publicação não entrou no registro';
  end if;
  if not exists (select 1 from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000aa') then
    raise exception 'FALHOU: admin deveria ver os aceites de todos';
  end if;
end $$;

-- A não precisa aceitar de novo (mudança não relevante)...
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000aa","role":"authenticated"}', true);
do $$
begin
  if public.aceites_pendentes() <> '{}'::text[] then raise exception 'FALHOU: mudança não relevante pediu novo aceite'; end if;
  if (select situacao from public.solicitacoes limit 1) <> 'concluida' then raise exception 'FALHOU: A não vê a resposta do pedido'; end if;
end $$;

-- ...mas precisa depois de uma mudança relevante.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000cc","role":"authenticated"}', true);
select public.publicar_documento('termos', 'Termos de Uso', repeat('Mudança relevante. ', 10), 'Novo preço', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000aa","role":"authenticated"}', true);
do $$
begin
  if public.aceites_pendentes() <> array['termos'] then
    raise exception 'FALHOU: mudança relevante deveria pedir novo aceite dos Termos, veio %', public.aceites_pendentes();
  end if;
  perform public.registrar_aceite(null, null, 'nova_versao');
  if public.aceites_pendentes() <> '{}'::text[] then raise exception 'FALHOU: novo aceite não resolveu a pendência'; end if;
  if (select count(*) from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000aa' and tipo = 'termos') <> 2 then
    raise exception 'FALHOU: o aceite antigo deveria continuar guardado';
  end if;
end $$;

-- ---------- Aceite feito no formulário de cadastro (gatilho) ----------
reset role;
insert into auth.users (id, aud, role, email, raw_user_meta_data)
select '00000000-0000-4000-a000-0000000000dd', 'authenticated', 'authenticated', 'legal-d@orcafacil.invalid',
  jsonb_build_object(
    'nome', 'Dani',
    'aceite_termos_versao', (select max(versao)::text from public.documentos_legais where tipo = 'termos'),
    'aceite_privacidade_versao', (select max(versao)::text from public.documentos_legais where tipo = 'privacidade'),
    'aceite_ip', '198.51.100.9', 'aceite_navegador', 'Celular de teste');

do $$
begin
  if (select count(*) from public.aceites where usuario_id = '00000000-0000-4000-a000-0000000000dd' and origem = 'cadastro') <> 2 then
    raise exception 'FALHOU: aceite do cadastro não foi gravado';
  end if;
  if (select raw_user_meta_data ? 'aceite_ip' from auth.users where id = '00000000-0000-4000-a000-0000000000dd') then
    raise exception 'FALHOU: o IP do aceite ficou copiado nos dados do login';
  end if;
end $$;

-- ---------- Aviso do Asaas: forma, datas e estorno; pagador ----------
set local role service_role;
select public.registrar_assinatura_asaas('00000000-0000-4000-a000-0000000000aa', 'cus_legal', 'sub_legal', 'pix');
select public.registrar_pagador('00000000-0000-4000-a000-0000000000aa', 'Fulano de Tal', '***.982.247-**');

do $$
declare
  c jsonb := jsonb_build_object('id', 'pay_legal', 'subscription', 'sub_legal', 'dueDate', '2026-12-20', 'value', 39.99,
                                'billingType', 'PIX', 'paymentDate', '2026-12-20', 'confirmedDate', '2026-12-20',
                                'transactionReceiptUrl', 'https://sandbox.asaas.com/comprovantes/teste');
begin
  perform public.processar_evento_asaas('evt_legal_1', 'PAYMENT_RECEIVED', c, null);
  if not exists (
    select 1 from public.assinatura_cobrancas
    where asaas_id = 'pay_legal' and forma = 'PIX' and pago_em = '2026-12-20' and confirmado_em = '2026-12-20'
      and comprovante_asaas like 'https://%' and estornado_em is null
  ) then
    raise exception 'FALHOU: aviso de pagamento não gravou forma/datas/recibo';
  end if;

  perform public.processar_evento_asaas('evt_legal_2', 'PAYMENT_REFUNDED', c, null);
  if (select estornado_em from public.assinatura_cobrancas where asaas_id = 'pay_legal') is null then
    raise exception 'FALHOU: estorno não registrou a data';
  end if;
  if (select confirmado_em from public.assinatura_cobrancas where asaas_id = 'pay_legal') <> '2026-12-20' then
    raise exception 'FALHOU: estorno apagou a data em que o pagamento foi confirmado';
  end if;
  if (select pagador_nome from public.assinaturas where usuario_id = '00000000-0000-4000-a000-0000000000aa') <> 'Fulano de Tal' then
    raise exception 'FALHOU: pagador não gravado';
  end if;
end $$;

-- O admin vê a cobrança de A; B não vê.
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000cc","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if not exists (select 1 from public.assinatura_cobrancas where asaas_id = 'pay_legal') then
    raise exception 'FALHOU: admin não vê as cobranças';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000bb","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.assinatura_cobrancas where asaas_id = 'pay_legal') then
    raise exception 'FALHOU: B viu a cobrança de A';
  end if;
end $$;

-- ---------- Conta excluída: pagamento arquivado, aceites e pedido ficam sem vínculo ----------
reset role;
delete from auth.users where id = '00000000-0000-4000-a000-0000000000aa';
do $$
begin
  if not exists (select 1 from public.cobrancas_arquivadas where asaas_id = 'pay_legal' and valor_centavos = 3999) then
    raise exception 'FALHOU: o resumo do pagamento não foi guardado ao excluir a conta';
  end if;
  if (select count(*) from public.aceites where usuario_id is null) < 4 then
    raise exception 'FALHOU: os aceites deveriam continuar guardados (sem vínculo)';
  end if;
  if not exists (select 1 from public.solicitacoes where usuario_id is null and situacao = 'concluida') then
    raise exception 'FALHOU: o pedido atendido deveria continuar guardado';
  end if;
end $$;

select 'OK: documentos legais funcionando' as resultado;

rollback;
