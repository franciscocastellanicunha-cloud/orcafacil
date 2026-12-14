// Regras de negócio do orçamento. Usadas no formulário (aviso na hora) e no servidor (validação final).
import { algumItemComPreco, totalCliente, type ItemCalculo, type ModoExibicao } from "./calculos.ts";
import { ehUnidade, unidade } from "./unidades.ts";

export type StatusOrcamento = "rascunho" | "final";

export type ItemValidar = ItemCalculo & {
  descricao: string;
  unidade: string;
};

export type ErrosItem = Partial<Record<"descricao" | "quantidade" | "unidade" | "valor", string>>;

// Ponto, unidade, serviço, visita e chamado não aceitam quantidade quebrada.
export function quantidadePermitida(quantidadeMil: number, valorUnidade: string) {
  return unidade(valorUnidade).aceitaDecimal || quantidadeMil % 1000 === 0;
}

export function validarItem(item: ItemValidar, modo: ModoExibicao): ErrosItem {
  const erros: ErrosItem = {};
  if (!item.descricao.trim()) erros.descricao = "Descreva o item.";
  if (!ehUnidade(item.unidade)) erros.unidade = "Escolha a unidade.";
  if (!(item.quantidadeMil > 0)) erros.quantidade = "A quantidade precisa ser maior que zero.";
  else if (!quantidadePermitida(item.quantidadeMil, item.unidade)) {
    erros.quantidade = `${unidade(item.unidade).rotulo} só aceita número inteiro.`;
  }
  if (modo === "detalhado" && item.valorUnitarioCentavos === null) {
    erros.valor = "No modo detalhado, informe o valor unitário.";
  }
  return erros;
}

export type OrcamentoValidar = {
  clienteNome: string;
  status: StatusOrcamento;
  modo: ModoExibicao;
  valorFechadoCentavos: number | null;
  itens: ItemValidar[];
};

export type ResultadoValidacao = {
  geral: string[];
  itens: Record<number, ErrosItem>; // por posição na lista
};

export function validarOrcamento(orc: OrcamentoValidar): ResultadoValidacao {
  const geral: string[] = [];
  const itens: Record<number, ErrosItem> = {};

  // Rascunho pode ficar incompleto (sem preço, sem itens). A estrutura do item continua valendo.
  const modoItem: ModoExibicao = orc.status === "final" ? orc.modo : "valor_fechado";
  orc.itens.forEach((item, i) => {
    const e = validarItem(item, modoItem);
    if (Object.keys(e).length) itens[i] = e;
  });

  if (orc.status === "final") {
    if (!orc.clienteNome.trim()) geral.push("Informe o nome do cliente.");
    if (orc.itens.length === 0) geral.push("Adicione pelo menos 1 item para finalizar.");
    if (orc.modo === "valor_fechado" && totalCliente(orc.modo, orc.valorFechadoCentavos, orc.itens) <= 0) {
      geral.push(
        algumItemComPreco(orc.itens)
          ? "O valor fechado precisa ser maior que zero."
          : "Digite o valor fechado ou informe o preço dos itens.",
      );
    }
  }

  return { geral, itens };
}

export function semErros(r: ResultadoValidacao) {
  return r.geral.length === 0 && Object.keys(r.itens).length === 0;
}
