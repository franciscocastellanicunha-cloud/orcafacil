// Plano grátis e assinatura: regras para MOSTRAR na tela.
// Quem decide de verdade se pode criar é o banco (função criar_orcamento no 009_assinatura.sql);
// a conta aqui é a mesma, só para a tela avisar antes.
import type { SupabaseClient } from "@supabase/supabase-js";

export const GRATIS_LIMITE = 5;
export const PRECO_CENTAVOS = 3999; // R$ 39,99 por mês (o valor cobrado é sempre este, definido no servidor)
export const TOLERANCIA_DIAS = 3; // dias de atraso antes de bloquear a criação

// Plano anual: 10% de desconto sobre 12 mensalidades, cobrado de uma vez por ano.
// 12 × R$ 39,99 = R$ 479,88; menos 10% = R$ 431,89 (R$ 35,99 por mês). O valor cobrado é sempre este, definido no servidor.
export const PRECO_ANUAL_CENTAVOS = 43189;
export const DESCONTO_ANUAL_PERCENTUAL = 10;

// CHAVE DO CARTÃO DE CRÉDITO. Por enquanto a assinatura é só por Pix.
// Para voltar a aceitar cartão (depois de abrir a PJ): troque para true.
// Lembre também de atualizar o site (página inicial) e publicar novas versões dos Termos,
// da Privacidade e do Cancelamento falando do cartão.
export const ACEITA_CARTAO = false;

export type Periodo = "mensal" | "anual";
export const ehPeriodo = (v: unknown): v is Periodo => v === "mensal" || v === "anual";

export const PERIODOS: Record<Periodo, { rotulo: string; centavos: number; meses: number; por: string }> = {
  mensal: { rotulo: "Mensal", centavos: PRECO_CENTAVOS, meses: 1, por: "por mês" },
  anual: { rotulo: "Anual", centavos: PRECO_ANUAL_CENTAVOS, meses: 12, por: "por ano" },
};

// Quanto o anual sai por mês (R$ 35,99) e quanto economiza no ano (R$ 47,99).
export const ANUAL_POR_MES_CENTAVOS = Math.round(PRECO_ANUAL_CENTAVOS / 12);
export const ECONOMIA_ANUAL_CENTAVOS = PRECO_CENTAVOS * 12 - PRECO_ANUAL_CENTAVOS;

// Meses usados do plano anual: os meses completos desde o início do período + o mês em andamento.
// Ex.: começou em 20/01; em 20/01 = 1º mês; em 20/02 = 2º mês; em 19/03 = 2º; em 20/03 = 3º.
export function mesesUsados(inicio: string, hoje: string) {
  if (hoje < inicio) return 0;
  const [ai, mi, di] = inicio.split("-").map(Number);
  const [ah, mh, dh] = hoje.split("-").map(Number);
  let completos = (ah - ai) * 12 + (mh - mi);
  if (dh < di) completos -= 1;
  return Math.min(12, Math.max(0, completos) + 1);
}

// Reembolso do anual depois dos 7 dias de arrependimento: devolve o valor pago menos
// os meses usados cobrados pelo preço cheio do mensal (perde o desconto). Nunca negativo.
// Ex.: cancelou no 3º mês → 431,89 − 3 × 39,99 = 311,92.
export function reembolsoAnual(valorPagoCentavos: number, inicio: string, hoje: string) {
  const meses = mesesUsados(inicio, hoje);
  const descontar = meses * PRECO_CENTAVOS;
  return { meses, descontarCentavos: descontar, devolverCentavos: Math.max(0, valorPagoCentavos - descontar) };
}

export type LinhaAssinatura = {
  gratis_usados: number;
  forma: "cartao" | "pix" | null;
  pago_ate: string | null; // "AAAA-MM-DD"
  cancelada_em: string | null;
  asaas_assinatura_id: string | null;
};

export type EstadoPlano = "gratis" | "ativa" | "atrasada" | "cancelada" | "vencida";

export type SituacaoPlano = {
  estado: EstadoPlano;
  emDia: boolean; // pode criar sem limite
  gratisUsados: number;
  gratisRestantes: number;
  podeCriar: boolean;
};

// Soma dias a uma data "AAAA-MM-DD" (sem fuso: a data é só o dia).
function somarDias(data: string, dias: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function situacaoDoPlano(a: LinhaAssinatura | null, hoje: string): SituacaoPlano {
  const gratisUsados = a?.gratis_usados ?? 0;
  const gratisRestantes = Math.max(0, GRATIS_LIMITE - gratisUsados);

  let estado: EstadoPlano = "gratis";
  let emDia = false;
  if (a?.pago_ate) {
    const cancelada = a.cancelada_em !== null;
    const limite = cancelada ? a.pago_ate : somarDias(a.pago_ate, TOLERANCIA_DIAS);
    emDia = hoje <= limite; // datas "AAAA-MM-DD" comparam certo como texto
    if (!emDia) estado = "vencida";
    else if (cancelada) estado = "cancelada"; // cancelou, mas ainda vale até o fim do período pago
    else if (hoje > a.pago_ate) estado = "atrasada"; // dentro dos 3 dias de tolerância
    else estado = "ativa";
  }

  return { estado, emDia, gratisUsados, gratisRestantes, podeCriar: emDia || gratisRestantes > 0 };
}

// Lê a assinatura do usuário. Devolve null se o 009 ainda não foi rodado (aí a tela não limita nada).
export async function buscarPlano(supabase: SupabaseClient, usuarioId: string, hoje: string): Promise<SituacaoPlano | null> {
  const { data, error } = await supabase
    .from("assinaturas")
    .select("gratis_usados, forma, pago_ate, cancelada_em, asaas_assinatura_id")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) return null;
  return situacaoDoPlano((data as LinhaAssinatura | null) ?? null, hoje);
}
