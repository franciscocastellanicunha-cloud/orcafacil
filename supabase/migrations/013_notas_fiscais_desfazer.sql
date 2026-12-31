-- =====================================================================
-- DESFAZ o 013_notas_fiscais.sql (só se precisar voltar atrás).
-- ATENÇÃO: apaga os itens das notas, a loja e o vínculo com os arquivos.
-- Os arquivos da pasta "notas" NÃO são apagados por aqui: apague pelo painel
-- do Supabase (Storage > notas) se quiser. A versão da Política de Privacidade continua guardada.
-- =====================================================================

drop function if exists public.salvar_itens_despesa(uuid, jsonb);
drop table if exists public.despesa_itens;
alter table public.despesas drop column if exists loja, drop column if exists nota_arquivo;

drop policy if exists "notas: ver a própria pasta" on storage.objects;
drop policy if exists "notas: enviar na própria pasta" on storage.objects;
drop policy if exists "notas: apagar da própria pasta" on storage.objects;
