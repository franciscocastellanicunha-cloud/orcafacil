// O que o CLIENTE pode ver de um orçamento.
// No modo valor fechado, os preços dos itens nem entram neste objeto,
// então a tela do cliente (e, no futuro, o PDF e o link) não tem como mostrá-los.
import { quantidadeComUnidade, subtotalItem, totalCliente, type ItemCalculo, type ModoExibicao } from "./calculos.ts";
import { unidade } from "./unidades.ts";

export type LinhaCliente = {
  descricao: string;
  quantidade: string; // "25 pontos"
  icone: string;
  valorUnitarioCentavos?: number | null; // só no modo detalhado
  subtotalCentavos?: number | null; // só no modo detalhado
};

export type VisaoCliente = {
  modo: ModoExibicao;
  linhas: LinhaCliente[];
  totalCentavos: number;
};

export function visaoCliente(orc: {
  modo: ModoExibicao;
  valorFechadoCentavos: number | null;
  itens: (ItemCalculo & { descricao: string; unidade: string })[];
}): VisaoCliente {
  const linhas = orc.itens.map((item): LinhaCliente => {
    const base = {
      descricao: item.descricao,
      quantidade: quantidadeComUnidade(item.quantidadeMil, item.unidade, "extenso"),
      icone: unidade(item.unidade).icone,
    };
    if (orc.modo === "valor_fechado") return base;
    return { ...base, valorUnitarioCentavos: item.valorUnitarioCentavos, subtotalCentavos: subtotalItem(item) };
  });

  return { modo: orc.modo, linhas, totalCentavos: totalCliente(orc.modo, orc.valorFechadoCentavos, orc.itens) };
}
