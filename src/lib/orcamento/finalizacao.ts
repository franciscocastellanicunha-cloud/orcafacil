// Etapa "Finalizar orçamento": o que fica guardado em cada orçamento
// (valores finais, pagamento e opções do PDF) e como vem preenchido.
import type { SupabaseClient } from "@supabase/supabase-js";
import { VALOR_MAX_CENTAVOS, totalCliente, type ItemCalculo, type ModoExibicao } from "./calculos.ts";
import {
  PARCELAS_MAX,
  PARCELAS_MIN,
  PERCENTUAL_MAX,
  calcularValores,
  somarDias,
  type Condicao,
  type ValorOuPercentual,
} from "./pagamento.ts";
import { ehCor, type Configuracoes, type OpcoesPdf } from "../negocio/configuracoes.ts";

// DOC e TED saíram (DOC foi extinto; TED virou "Transferência").
export const FORMAS_PAGAMENTO = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "credito", rotulo: "Cartão de Crédito" },
  { valor: "debito", rotulo: "Cartão de Débito" },
  { valor: "boleto", rotulo: "Boleto" },
  { valor: "transferencia", rotulo: "Transferência" },
] as const;

export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]["valor"];
export const ehFormaPagamento = (v: unknown): v is FormaPagamento => FORMAS_PAGAMENTO.some((f) => f.valor === v);
export const rotuloForma = (v: FormaPagamento) => FORMAS_PAGAMENTO.find((f) => f.valor === v)?.rotulo ?? v;

export type Finalizacao = {
  validade: string; // aaaa-mm-dd
  maoObraCentavos: number | null; // null = vazio
  deslocamentoCentavos: number | null; // null = sem deslocamento
  notaFiscal: ValorOuPercentual | null; // null = sem acréscimo
  condicao: Condicao;
  formas: FormaPagamento[];
  incluirDadosPagamento: boolean;
  observacoes: string;
  pdf: OpcoesPdf;
};

export type LinhaFinalizacao = {
  validade: string | null;
  mao_obra_centavos: number | string | null;
  deslocamento_centavos: number | string | null;
  nota_fiscal_tipo: string | null;
  nota_fiscal_valor: number | string | null;
  condicao_pagamento: string | null;
  parcelas: number | null;
  primeira_parcela: string | null;
  sinal_tipo: string | null;
  sinal_valor: number | string | null;
  formas_pagamento: string[] | null;
  incluir_dados_pagamento: boolean | null;
  observacoes: string | null;
  pdf_manual: boolean | null;
  pdf_apresentacao: boolean | null;
  pdf_apresentacao_posicao: string | null;
  pdf_assinatura: boolean | null;
  cor_destaque: string | null;
  finalizado_em: string | null;
};

export const COLUNAS_FINALIZACAO =
  "validade, mao_obra_centavos, deslocamento_centavos, nota_fiscal_tipo, nota_fiscal_valor, condicao_pagamento, parcelas, " +
  "primeira_parcela, sinal_tipo, sinal_valor, formas_pagamento, incluir_dados_pagamento, observacoes, pdf_manual, " +
  "pdf_apresentacao, pdf_apresentacao_posicao, pdf_assinatura, cor_destaque, finalizado_em";

// Campos da etapa "Finalizar" de um orçamento. null = SQL 007 ainda não rodou (ou erro).
export async function buscarFinalizacao(
  supabase: SupabaseClient,
  usuarioId: string,
  id: string,
): Promise<LinhaFinalizacao | null> {
  const { data, error } = await supabase
    .from("orcamentos")
    .select(COLUNAS_FINALIZACAO)
    .eq("id", id)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) {
    console.error("Erro ao buscar finalização:", error);
    return null;
  }
  return data as unknown as LinhaFinalizacao | null;
}

const num = (v: number | string | null) => (v === null || v === undefined ? null : Number(v));
const tipoValor = (v: string | null) => (v === "percentual" ? "percentual" : "reais");

// Como a tela começa: o que já foi salvo neste orçamento; o resto vem das configurações.
// A validade nova é hoje + validade padrão (15 dias, se nada foi configurado).
export function finalizacaoInicial(l: LinhaFinalizacao | null, config: Configuracoes, hoje: string): Finalizacao {
  const jaSalva = !!l?.finalizado_em;

  let condicao: Condicao = { tipo: "a_vista" };
  if (l?.condicao_pagamento === "parcelado" && l.parcelas && l.primeira_parcela) {
    condicao = { tipo: "parcelado", parcelas: l.parcelas, primeiraData: l.primeira_parcela };
  } else if (l?.condicao_pagamento === "sinal" && num(l.sinal_valor)) {
    condicao = { tipo: "sinal", sinal: { tipo: tipoValor(l.sinal_tipo), valor: num(l.sinal_valor)! } };
  }

  const nfValor = num(l?.nota_fiscal_valor ?? null);
  return {
    validade: l?.validade ?? somarDias(hoje, config.validadeDias),
    maoObraCentavos: num(l?.mao_obra_centavos ?? null),
    deslocamentoCentavos: num(l?.deslocamento_centavos ?? null),
    notaFiscal: l?.nota_fiscal_tipo && nfValor ? { tipo: tipoValor(l.nota_fiscal_tipo), valor: nfValor } : null,
    condicao,
    formas: (l?.formas_pagamento ?? []).filter(ehFormaPagamento),
    incluirDadosPagamento: jaSalva ? !!l?.incluir_dados_pagamento : config.incluirDadosPagamento,
    observacoes: l?.observacoes ?? "",
    pdf: jaSalva
      ? {
          incluirManual: l?.pdf_manual ?? config.pdf.incluirManual,
          incluirApresentacao: l?.pdf_apresentacao ?? config.pdf.incluirApresentacao,
          posicaoApresentacao: l?.pdf_apresentacao_posicao === "antes" ? "antes" : l?.pdf_apresentacao_posicao === "depois" ? "depois" : config.pdf.posicaoApresentacao,
          incluirAssinatura: l?.pdf_assinatura ?? config.pdf.incluirAssinatura,
          corDestaque: ehCor(l?.cor_destaque) ? l!.cor_destaque! : config.pdf.corDestaque,
        }
      : config.pdf,
  };
}

const inteiroEntre = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const ehData = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));

function conferirValorOuPercentual(v: unknown): v is ValorOuPercentual {
  if (typeof v !== "object" || v === null) return false;
  const o = v as ValorOuPercentual;
  if (o.tipo === "reais") return inteiroEntre(o.valor, 1, VALOR_MAX_CENTAVOS);
  if (o.tipo === "percentual") return inteiroEntre(o.valor, 1, PERCENTUAL_MAX);
  return false;
}

// Os dados vêm do navegador: confere tipo e limite de tudo. Devolve o problema ou null.
export function conferirFinalizacao(f: Finalizacao): string | null {
  if (typeof f !== "object" || f === null) return "Dados inválidos.";
  if (!ehData(f.validade)) return "Validade inválida.";
  if (f.maoObraCentavos !== null && !inteiroEntre(f.maoObraCentavos, 0, VALOR_MAX_CENTAVOS)) return "Mão de obra inválida.";
  if (f.deslocamentoCentavos !== null && !inteiroEntre(f.deslocamentoCentavos, 0, VALOR_MAX_CENTAVOS)) {
    return "Deslocamento inválido.";
  }
  if (f.notaFiscal !== null && !conferirValorOuPercentual(f.notaFiscal)) return "Acréscimo de nota fiscal inválido.";
  const c = f.condicao as Condicao;
  if (typeof c !== "object" || c === null) return "Condição de pagamento inválida.";
  if (c.tipo === "parcelado") {
    if (!inteiroEntre(c.parcelas, PARCELAS_MIN, PARCELAS_MAX) || !ehData(c.primeiraData)) return "Parcelamento inválido.";
  } else if (c.tipo === "sinal") {
    if (!conferirValorOuPercentual(c.sinal)) return "Sinal inválido.";
  } else if (c.tipo !== "a_vista") {
    return "Condição de pagamento inválida.";
  }
  if (!Array.isArray(f.formas) || f.formas.length > FORMAS_PAGAMENTO.length || !f.formas.every(ehFormaPagamento)) {
    return "Formas de pagamento inválidas.";
  }
  if (typeof f.incluirDadosPagamento !== "boolean") return "Dados inválidos.";
  if (typeof f.observacoes !== "string" || f.observacoes.length > 2000) return "Observações longas demais (máx. 2000 letras).";
  const p = f.pdf;
  if (
    typeof p !== "object" || p === null ||
    typeof p.incluirManual !== "boolean" ||
    typeof p.incluirApresentacao !== "boolean" ||
    typeof p.incluirAssinatura !== "boolean" ||
    (p.posicaoApresentacao !== "antes" && p.posicaoApresentacao !== "depois") ||
    !ehCor(p.corDestaque)
  ) {
    return "Opções do PDF inválidas.";
  }
  return null;
}

// Formato que a função salvar_finalizacao (SQL 007) recebe.
export function paraBanco(f: Finalizacao, totalCentavos: number) {
  const c = f.condicao;
  return {
    validade: f.validade,
    mao_obra_centavos: f.maoObraCentavos,
    deslocamento_centavos: f.deslocamentoCentavos,
    nota_fiscal_tipo: f.notaFiscal?.tipo ?? null,
    nota_fiscal_valor: f.notaFiscal?.valor ?? null,
    condicao_pagamento: c.tipo,
    parcelas: c.tipo === "parcelado" ? c.parcelas : null,
    primeira_parcela: c.tipo === "parcelado" ? c.primeiraData : null,
    sinal_tipo: c.tipo === "sinal" ? c.sinal.tipo : null,
    sinal_valor: c.tipo === "sinal" ? c.sinal.valor : null,
    formas_pagamento: [...new Set(f.formas)],
    incluir_dados_pagamento: f.incluirDadosPagamento,
    observacoes: f.observacoes.trim(),
    pdf_manual: f.pdf.incluirManual,
    pdf_apresentacao: f.pdf.incluirApresentacao,
    pdf_apresentacao_posicao: f.pdf.posicaoApresentacao,
    pdf_assinatura: f.pdf.incluirAssinatura,
    cor_destaque: f.pdf.corDestaque,
    total_centavos: totalCentavos,
  };
}

// Total que o cliente paga (com mão de obra, deslocamento e nota fiscal) de cada orçamento da lista.
// Sem a etapa "Finalizar" (ou sem o SQL 007), é a soma dos itens / valor fechado, como antes.
export async function totaisFinais(
  supabase: SupabaseClient,
  usuarioId: string,
  orcamentos: { id: string; modo: ModoExibicao; valorFechadoCentavos: number | null; itens: ItemCalculo[] }[],
): Promise<Map<string, number>> {
  const totais = new Map(orcamentos.map((o) => [o.id, totalCliente(o.modo, o.valorFechadoCentavos, o.itens)]));
  if (!orcamentos.length) return totais;
  const { data, error } = await supabase
    .from("orcamentos")
    .select("id, mao_obra_centavos, deslocamento_centavos, nota_fiscal_tipo, nota_fiscal_valor, finalizado_em")
    .eq("usuario_id", usuarioId)
    .in("id", orcamentos.map((o) => o.id));
  if (error || !data) return totais; // SQL 007 ainda não rodou: fica a soma dos itens
  for (const l of data as unknown as (Pick<LinhaFinalizacao, "mao_obra_centavos" | "deslocamento_centavos" | "nota_fiscal_tipo" | "nota_fiscal_valor" | "finalizado_em"> & { id: string })[]) {
    if (!l.finalizado_em) continue;
    const nf = num(l.nota_fiscal_valor);
    const v = calcularValores({
      baseCentavos: totais.get(l.id) ?? 0,
      maoObraCentavos: num(l.mao_obra_centavos) ?? 0,
      deslocamentoCentavos: num(l.deslocamento_centavos),
      notaFiscal: l.nota_fiscal_tipo && nf ? { tipo: tipoValor(l.nota_fiscal_tipo), valor: nf } : null,
    });
    totais.set(l.id, v.totalCentavos);
  }
  return totais;
}
