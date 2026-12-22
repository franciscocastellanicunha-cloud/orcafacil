// Leitura do financeiro no banco (Supabase). A segurança (RLS) limita tudo ao usuário logado.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  LIMITE_MEI_PADRAO_CENTAVOS,
  ehCategoriaDespesa,
  type Despesa,
  type Pagamento,
} from "./financeiro.ts";

export type Cobranca = {
  id: string; // id da parte (recebimento)
  orcamentoId: string;
  clienteNome: string;
  clienteTelefone: string;
  tipo: string; // a_vista | sinal | restante | parcela
  numero: number;
  totalParcelas: number;
  vencimento: string | null;
  valorCentavos: number;
  pagamentos: Pagamento[];
};

export type AjustesFinanceiro = {
  taxaCreditoCentesimos: number;
  taxaDebitoCentesimos: number;
  reservaCentesimos: number;
  metaMensalCentavos: number | null;
  limiteMeiCentavos: number;
};

export const AJUSTES_PADRAO: AjustesFinanceiro = {
  taxaCreditoCentesimos: 0,
  taxaDebitoCentesimos: 0,
  reservaCentesimos: 0,
  metaMensalCentavos: null,
  limiteMeiCentavos: LIMITE_MEI_PADRAO_CENTAVOS,
};

export type OrcamentoAprovar = { id: string; clienteNome: string; totalCentavos: number; data: string };
export type ObraAprovada = { id: string; clienteNome: string; aprovadoEm: string; totalCentavos: number };

export type DadosFinanceiro = {
  cobrancas: Cobranca[];
  despesas: Despesa[];
  aguardandoAprovacao: OrcamentoAprovar[];
  obras: ObraAprovada[];
  ajustes: AjustesFinanceiro;
};

const n = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

type LinhaPagamento = { id: string; data: string; valor_centavos: number | string; taxa_centavos: number | string; forma: string };

export function converterPagamento(p: LinhaPagamento): Pagamento {
  return { id: p.id, data: p.data, valorCentavos: Number(p.valor_centavos), taxaCentavos: Number(p.taxa_centavos), forma: p.forma };
}

type LinhaDespesa = {
  id: string;
  data: string;
  descricao: string;
  categoria: string;
  valor_centavos: number | string;
  orcamento_id: string | null;
  ajudante: string;
  pago: boolean;
  vencimento: string | null;
  do_bolso: boolean;
  reembolsado: boolean;
};

export const COLUNAS_DESPESA = "id, data, descricao, categoria, valor_centavos, orcamento_id, ajudante, pago, vencimento, do_bolso, reembolsado";

export function converterDespesa(d: LinhaDespesa): Despesa {
  return {
    id: d.id,
    data: d.data,
    descricao: d.descricao ?? "",
    categoria: ehCategoriaDespesa(d.categoria) ? d.categoria : "outros",
    valorCentavos: Number(d.valor_centavos),
    orcamentoId: d.orcamento_id,
    ajudante: d.ajudante ?? "",
    pago: d.pago,
    vencimento: d.vencimento,
    doBolso: d.do_bolso,
    reembolsado: d.reembolsado,
  };
}

// null = o SQL 008 ainda não rodou (ou houve erro): a tela mostra o aviso.
export async function carregarFinanceiro(supabase: SupabaseClient, usuarioId: string): Promise<DadosFinanceiro | null> {
  const [receb, desp, orcs, conf] = await Promise.all([
    supabase
      .from("orcamento_recebimentos")
      .select(
        "id, orcamento_id, tipo, numero, vencimento, valor_centavos, " +
          "orcamentos!inner(cliente_nome, cliente_telefone, aprovado_em), " +
          "pagamentos(id, data, valor_centavos, taxa_centavos, forma)",
      )
      .eq("usuario_id", usuarioId)
      .not("orcamentos.aprovado_em", "is", null),
    supabase.from("despesas").select(COLUNAS_DESPESA).eq("usuario_id", usuarioId).order("data", { ascending: false }).limit(1000),
    supabase
      .from("orcamentos")
      .select("id, cliente_nome, data, status, aprovado_em, finalizado_em, total_centavos")
      .eq("usuario_id", usuarioId)
      .eq("status", "final")
      .not("finalizado_em", "is", null)
      .order("criado_em", { ascending: false })
      .limit(200),
    supabase
      .from("configuracoes_negocio")
      .select("taxa_credito, taxa_debito, reserva_percentual, meta_mensal_centavos, limite_mei_centavos")
      .eq("usuario_id", usuarioId)
      .maybeSingle(),
  ]);

  const erro = receb.error ?? desp.error ?? orcs.error ?? conf.error;
  if (erro) {
    console.error("Erro ao carregar o financeiro:", erro);
    return null;
  }

  type LinhaReceb = {
    id: string;
    orcamento_id: string;
    tipo: string;
    numero: number;
    vencimento: string | null;
    valor_centavos: number | string;
    orcamentos: { cliente_nome: string; cliente_telefone: string } | null;
    pagamentos: LinhaPagamento[] | null;
  };
  const linhas = (receb.data ?? []) as unknown as LinhaReceb[];
  const parcelasPorOrcamento = new Map<string, number>();
  for (const l of linhas) if (l.tipo === "parcela") parcelasPorOrcamento.set(l.orcamento_id, (parcelasPorOrcamento.get(l.orcamento_id) ?? 0) + 1);

  const ordemTipo: Record<string, number> = { sinal: 0, a_vista: 1, parcela: 2, restante: 3 };
  const cobrancas = linhas
    .map(
      (l): Cobranca => ({
        id: l.id,
        orcamentoId: l.orcamento_id,
        clienteNome: l.orcamentos?.cliente_nome ?? "",
        clienteTelefone: l.orcamentos?.cliente_telefone ?? "",
        tipo: l.tipo,
        numero: l.numero,
        totalParcelas: parcelasPorOrcamento.get(l.orcamento_id) ?? 0,
        vencimento: l.vencimento,
        valorCentavos: Number(l.valor_centavos),
        pagamentos: (l.pagamentos ?? []).map(converterPagamento).sort((a, b) => a.data.localeCompare(b.data)),
      }),
    )
    .sort(
      (a, b) =>
        (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999") ||
        a.orcamentoId.localeCompare(b.orcamentoId) ||
        (ordemTipo[a.tipo] ?? 9) - (ordemTipo[b.tipo] ?? 9) ||
        a.numero - b.numero,
    );

  type LinhaOrc = { id: string; cliente_nome: string; data: string; aprovado_em: string | null; total_centavos: number | string | null };
  const orcamentos = (orcs.data ?? []) as LinhaOrc[];

  const c = conf.data as {
    taxa_credito: number;
    taxa_debito: number;
    reserva_percentual: number;
    meta_mensal_centavos: number | string | null;
    limite_mei_centavos: number | string;
  } | null;

  return {
    cobrancas,
    despesas: ((desp.data ?? []) as LinhaDespesa[]).map(converterDespesa),
    aguardandoAprovacao: orcamentos
      .filter((o) => !o.aprovado_em)
      .map((o) => ({ id: o.id, clienteNome: o.cliente_nome, totalCentavos: n(o.total_centavos) ?? 0, data: o.data })),
    obras: orcamentos
      .filter((o) => o.aprovado_em)
      .map((o) => ({ id: o.id, clienteNome: o.cliente_nome, aprovadoEm: o.aprovado_em!, totalCentavos: n(o.total_centavos) ?? 0 }))
      .sort((a, b) => b.aprovadoEm.localeCompare(a.aprovadoEm)),
    ajustes: c
      ? {
          taxaCreditoCentesimos: c.taxa_credito,
          taxaDebitoCentesimos: c.taxa_debito,
          reservaCentesimos: c.reserva_percentual,
          metaMensalCentavos: n(c.meta_mensal_centavos),
          limiteMeiCentavos: n(c.limite_mei_centavos) ?? LIMITE_MEI_PADRAO_CENTAVOS,
        }
      : AJUSTES_PADRAO,
  };
}
