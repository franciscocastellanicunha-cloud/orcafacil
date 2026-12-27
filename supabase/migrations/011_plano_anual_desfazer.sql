-- =====================================================================
-- Desfaz o 011_plano_anual.sql.
-- DEPOIS DE RODAR ESTE, rode de novo o 010_legal.sql (ele recoloca o aviso do Asaas sem o anual).
-- Atenção: quem assinou o anual passa a ser tratado como mensal no "pago até".
-- =====================================================================

drop function if exists public.encerrar_acesso_reembolso(uuid, text);
drop function if exists public.registrar_assinatura_asaas(uuid, text, text, text, text);

create or replace function public.registrar_assinatura_asaas(
  p_usuario uuid,
  p_cliente_id text,
  p_assinatura_id text,
  p_forma text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.assinaturas (usuario_id) values (p_usuario) on conflict (usuario_id) do nothing;
  update public.assinaturas set
    asaas_cliente_id = coalesce(p_cliente_id, asaas_cliente_id),
    asaas_assinatura_id = p_assinatura_id,
    forma = p_forma,
    cancelada_em = null
  where usuario_id = p_usuario;
end;
$$;

revoke execute on function public.registrar_assinatura_asaas(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_assinatura_asaas(uuid, text, text, text) to service_role;

drop function if exists public.recalcular_pago_ate(uuid);

alter table public.assinatura_cobrancas drop column if exists meses;
alter table public.assinaturas drop column if exists acesso_encerrado_em;
alter table public.assinaturas drop column if exists periodo;
