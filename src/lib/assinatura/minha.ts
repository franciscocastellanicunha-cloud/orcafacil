import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cobrancaEmAberto, cobrancasDaAssinatura } from "./asaas";
import { PERIODOS, ehPeriodo, situacaoDoPlano, type LinhaAssinatura, type Periodo, type SituacaoPlano } from "./plano";

export type MinhaAssinatura = {
  linha: LinhaAssinatura | null;
  plano: SituacaoPlano;
  aguardandoPrimeiroPagamento: boolean; // assinou, mas ainda não pagou nenhum mês
  emAberto: { vencimento: string; link: string; valorCentavos: number } | null; // cobrança a pagar (link do Asaas)
  periodo: Periodo; // mensal ou anual (sem o 011, sempre mensal)
  proximaCobranca: string | null; // "AAAA-MM-DD"
};

// Junta o que a tela "Minha assinatura" precisa. null = o SQL 009 ainda não foi rodado.
export async function carregarMinhaAssinatura(supabase: SupabaseClient, usuarioId: string, hoje: string): Promise<MinhaAssinatura | null> {
  const { data, error } = await supabase
    .from("assinaturas")
    .select("gratis_usados, forma, pago_ate, cancelada_em, asaas_assinatura_id")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) return null;
  const linha = (data as LinhaAssinatura | null) ?? null;
  const plano = situacaoDoPlano(linha, hoje);

  // Período (011_plano_anual.sql). Consulta separada: sem o 011, o resto continua funcionando.
  const { data: p, error: semAnual } = await supabase.from("assinaturas").select("periodo").eq("usuario_id", usuarioId).maybeSingle();
  const periodo: Periodo = !semAnual && ehPeriodo(p?.periodo) ? p.periodo : "mensal";

  const ativaNoAsaas = !!linha?.asaas_assinatura_id && !linha.cancelada_em;

  // Mensalidade em aberto: primeiro pelo que os avisos do Asaas já gravaram no banco...
  let emAberto: MinhaAssinatura["emAberto"] = null;
  if (ativaNoAsaas) {
    const { data: cobrancas } = await supabase
      .from("assinatura_cobrancas")
      .select("vencimento, situacao, link, valor_centavos")
      .eq("usuario_id", usuarioId)
      .in("situacao", ["pendente", "vencida"])
      .not("link", "is", null)
      .order("vencimento", { ascending: true })
      .limit(1);
    const c = cobrancas?.[0];
    if (c?.link) emAberto = { vencimento: c.vencimento, link: c.link, valorCentavos: Number(c.valor_centavos) || PERIODOS[periodo].centavos };

    // ...e, se o aviso ainda não chegou (logo depois de assinar), pergunta direto ao Asaas.
    if (!emAberto && !linha?.pago_ate) {
      try {
        const aberta = cobrancaEmAberto(await cobrancasDaAssinatura(linha!.asaas_assinatura_id!));
        if (aberta?.invoiceUrl)
          emAberto = { vencimento: aberta.dueDate, link: aberta.invoiceUrl, valorCentavos: Math.round(aberta.value * 100) || PERIODOS[periodo].centavos };
      } catch {
        // Asaas fora do ar: a tela só não mostra o link agora.
      }
    }
  }

  return {
    linha,
    plano,
    aguardandoPrimeiroPagamento: ativaNoAsaas && !linha?.pago_ate,
    emAberto,
    periodo,
    proximaCobranca: emAberto?.vencimento ?? (ativaNoAsaas ? (linha?.pago_ate ?? null) : null),
  };
}
