-- =====================================================================
-- DESFAZ o 006_materiais.sql.
-- ATENÇÃO: apaga os preços lembrados dos materiais. Os itens de material dos
-- orçamentos continuam lá (como itens comuns), só perdem a marca de "material".
-- =====================================================================

-- Volta a função de salvar orçamento para a versão do 004 (sem "material").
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
    (orcamento_id, usuario_id, ordem, descricao, quantidade, unidade, valor_unitario_centavos, servico_id, faixa)
  select
    p_id,
    (select auth.uid()),
    (item ->> 'ordem')::integer,
    item ->> 'descricao',
    (item ->> 'quantidade')::numeric,
    item ->> 'unidade',
    (item ->> 'valor_unitario_centavos')::bigint,
    (select s.id from public.servicos s where s.id = (item ->> 'servico_id')::uuid),
    item ->> 'faixa'
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as item;
end;
$$;

alter table public.orcamento_itens drop column if exists material;
drop table if exists public.precos_materiais;
