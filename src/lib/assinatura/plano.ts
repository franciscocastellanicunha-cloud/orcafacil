// Plano grátis e assinatura: regras para MOSTRAR na tela.
// Quem decide de verdade se pode criar é o banco (função criar_orcamento no 009_assinatura.sql);
// a conta aqui é a mesma, só para a tela avisar antes.
import type { SupabaseClient } from "@supabase/supabase-js";

export const GRATIS_LIMITE = 5;
export const PRECO_CENTAVOS = 3999; // R$ 39,99 por mês (o valor cobrado é sempre este, definido no servidor)
export const TOLERANCIA_DIAS = 3; // dias de atraso antes de bloquear a criação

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
