-- =====================================================================
-- OrçaSempre — Troca do nome do app (OrçaFácil -> OrçaSempre) no banco
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Rode POR ÚLTIMO, depois do 012_so_pix_documentos.sql e do 013_notas_fiscais.sql.
-- Pode rodar mais de uma vez (não duplica).
--
-- O que muda:
-- - Termos, Privacidade e Cancelamento: nova versão de cada um, igual à última, só com o nome novo.
--   As versões antigas continuam guardadas. Não pede novo aceite (só mudou o nome do app).
-- - Dados do fornecedor: nome fantasia "OrçaFácil" vira "OrçaSempre".
-- ATENÇÃO: textos são minutas. Peça para um advogado revisar antes de abrir para o público.
-- =====================================================================

-- 1) Documentos legais: nova versão com o nome novo (só se a última ainda tiver o nome antigo).
insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select d.tipo, d.versao + 1,
  replace(d.titulo, 'OrçaFácil', 'OrçaSempre'),
  replace(d.conteudo, 'OrçaFácil', 'OrçaSempre'),
  'O aplicativo mudou de nome: agora se chama OrçaSempre. Nenhuma regra mudou.', false
from public.documentos_legais d
where d.versao = (select max(versao) from public.documentos_legais x where x.tipo = d.tipo)
  and (d.conteudo like '%OrçaFácil%' or d.titulo like '%OrçaFácil%');

-- 2) Fornecedor: nome fantasia padrão.
alter table public.fornecedor alter column nome_fantasia set default 'OrçaSempre';
update public.fornecedor set nome_fantasia = 'OrçaSempre' where nome_fantasia = 'OrçaFácil';

-- Conferência: a versão atual de cada documento não pode ter mais o nome antigo.
select tipo, versao, (conteudo like '%OrçaFácil%' or titulo like '%OrçaFácil%') as ainda_tem_nome_antigo
from public.documentos_legais d
where versao = (select max(versao) from public.documentos_legais x where x.tipo = d.tipo)
order by tipo;
