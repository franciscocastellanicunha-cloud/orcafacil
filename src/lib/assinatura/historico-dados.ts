import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehSituacaoCobranca, ordenarHistorico, type CobrancaHistorico } from "./historico";

type Linha = {
  asaas_id: string;
  vencimento: string;
  valor_centavos: number | string;
  situacao: string;
  forma: string | null;
  pago_em: string | null;
  confirmado_em: string | null;
  estornado_em: string | null;
  link: string | null;
  comprovante_asaas: string | null;
  meses?: number | null;
};

export const COLUNAS_COBRANCA = "asaas_id, vencimento, valor_centavos, situacao, forma, pago_em, confirmado_em, estornado_em, link, comprovante_asaas";
// Com o 011_plano_anual.sql, cada cobrança diz quantos meses paga. Sem ele, usa as colunas acima (1 mês).
export const COLUNAS_COBRANCA_ANUAL = `${COLUNAS_COBRANCA}, meses`;

export function converterCobranca(l: Linha): CobrancaHistorico {
  return {
    asaasId: l.asaas_id,
    vencimento: l.vencimento,
    valorCentavos: Number(l.valor_centavos),
    situacao: ehSituacaoCobranca(l.situacao) ? l.situacao : "pendente",
    forma: l.forma,
    pagoEm: l.pago_em,
    confirmadoEm: l.confirmado_em,
    estornadoEm: l.estornado_em,
    link: l.link,
    comprovanteAsaas: l.comprovante_asaas,
    meses: l.meses === 12 ? 12 : 1,
  };
}

// Todas as cobranças da assinatura do usuário (mais recente primeiro). null = SQL 010 não rodou.
export async function carregarHistorico(supabase: SupabaseClient, usuarioId: string): Promise<CobrancaHistorico[] | null> {
  const comMeses = await supabase.from("assinatura_cobrancas").select(COLUNAS_COBRANCA_ANUAL).eq("usuario_id", usuarioId).limit(500);
  const r = comMeses.error ? await supabase.from("assinatura_cobrancas").select(COLUNAS_COBRANCA).eq("usuario_id", usuarioId).limit(500) : comMeses;
  if (r.error) return null;
  return ordenarHistorico(((r.data ?? []) as Linha[]).map(converterCobranca));
}

export type RegistroCancelamento = { solicitadoEm: string; resultado: "cancelada" | "falhou" | "ja_cancelada"; detalhe: string; acessoAte: string | null };

export async function carregarCancelamentos(supabase: SupabaseClient, usuarioId: string): Promise<RegistroCancelamento[]> {
  const { data, error } = await supabase
    .from("cancelamentos")
    .select("solicitado_em, resultado, detalhe, acesso_ate")
    .eq("usuario_id", usuarioId)
    .order("solicitado_em", { ascending: false })
    .limit(20);
  if (error) return [];
  return (data ?? []).map((c) => ({
    solicitadoEm: c.solicitado_em as string,
    resultado: c.resultado as RegistroCancelamento["resultado"],
    detalhe: (c.detalhe as string) ?? "",
    acessoAte: (c.acesso_ate as string | null) ?? null,
  }));
}
