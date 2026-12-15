-- =====================================================================
-- DESFAZ o 005_agenda.sql.
-- ATENÇÃO: apaga TODOS os compromissos da agenda. Só use se tiver certeza.
-- =====================================================================

drop table if exists public.compromissos;
drop function if exists public.compromisso_rearmar_lembrete();
