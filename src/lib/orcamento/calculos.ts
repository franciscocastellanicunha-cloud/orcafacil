// Cálculos do orçamento, sem erro de centavos.
// - Dinheiro: sempre em CENTAVOS inteiros (R$ 40,00 = 4000).
// - Quantidade: sempre em MILÉSIMOS inteiros (1,5 = 1500), até 3 casas decimais.
// As contas usam BigInt, então nunca passam por número quebrado (float).
import { unidade, type ValorUnidade } from "./unidades.ts";

export type ItemCalculo = {
  quantidadeMil: number;
  valorUnitarioCentavos: number | null; // null = sem preço (permitido no modo valor fechado)
};

export type ModoExibicao = "detalhado" | "valor_fechado";

export const QUANTIDADE_MAX_MIL = 1_000_000 * 1000; // 1 milhão
// R$ 1 milhão. Com a quantidade máxima, o maior subtotal (R$ 1 trilhão) ainda é exato em JavaScript.
export const VALOR_MAX_CENTAVOS = 1_000_000 * 100;

// ---------- Leitura do que o usuário digita ----------

export type Leitura = { ok: true; valor: number } | { ok: false; erro: string };

// "1,5" / "1.5" / "25" -> milésimos. Vírgula é o separador decimal.
export function lerQuantidade(texto: string): Leitura {
  let t = texto.trim().replace(/\s/g, "");
  if (!t) return { ok: false, erro: "Informe a quantidade." };
  // Com vírgula: pontos são separador de milhar. Sem vírgula: um único ponto vira decimal.
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false, erro: "Quantidade inválida." };
  const [inteiro, decimal = ""] = t.split(".");
  if (decimal.length > 3) return { ok: false, erro: "Use no máximo 3 casas decimais." };
  const mil = Number(inteiro) * 1000 + Number(decimal.padEnd(3, "0"));
  if (mil <= 0) return { ok: false, erro: "A quantidade precisa ser maior que zero." };
  if (mil > QUANTIDADE_MAX_MIL) return { ok: false, erro: "Quantidade grande demais." };
  return { ok: true, valor: mil };
}

// "1.234,56" / "1234,56" / "1234.56" / "40" -> centavos. Vazio -> null.
export function lerDinheiro(texto: string): Leitura | { ok: true; valor: null } {
  let t = texto.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!t) return { ok: true, valor: null };
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (!/\.\d{1,2}$/.test(t)) {
    t = t.replace(/\./g, ""); // "1.234" = mil duzentos e trinta e quatro
  }
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false, erro: "Valor inválido." };
  const [inteiro, decimal = ""] = t.split(".");
  if (decimal.length > 2) return { ok: false, erro: "Use no máximo 2 casas nos centavos." };
  const centavos = Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));
  if (centavos > VALOR_MAX_CENTAVOS) return { ok: false, erro: "Valor grande demais." };
  return { ok: true, valor: centavos };
}

// ---------- Contas ----------

// quantidade × valor unitário, arredondado para 2 casas, metade para cima.
export function subtotalCentavos(quantidadeMil: number, valorUnitarioCentavos: number) {
  const produto = BigInt(quantidadeMil) * BigInt(valorUnitarioCentavos); // em milésimos de centavo
  return Number((produto + BigInt(500)) / BigInt(1000));
}

export function subtotalItem(item: ItemCalculo): number | null {
  return item.valorUnitarioCentavos === null ? null : subtotalCentavos(item.quantidadeMil, item.valorUnitarioCentavos);
}

// Soma dos subtotais (itens sem preço contam zero).
export function somaItens(itens: ItemCalculo[]) {
  return itens.reduce((soma, item) => soma + (subtotalItem(item) ?? 0), 0);
}

export function algumItemComPreco(itens: ItemCalculo[]) {
  return itens.some((i) => i.valorUnitarioCentavos !== null);
}

// Total que o CLIENTE vê.
// Valor fechado com valor digitado -> o valor digitado. Nos outros casos -> soma dos itens.
export function totalCliente(modo: ModoExibicao, valorFechadoCentavos: number | null, itens: ItemCalculo[]) {
  if (modo === "valor_fechado" && valorFechadoCentavos !== null) return valorFechadoCentavos;
  return somaItens(itens);
}

// Só para o eletricista: quanto o valor fechado digitado passa (ou fica abaixo) da soma dos itens.
// null quando não faz sentido comparar.
export function diferencaValorFechado(
  modo: ModoExibicao,
  valorFechadoCentavos: number | null,
  itens: ItemCalculo[],
) {
  if (modo !== "valor_fechado" || valorFechadoCentavos === null || !algumItemComPreco(itens)) return null;
  const soma = somaItens(itens);
  return { soma, cobrado: valorFechadoCentavos, diferenca: valorFechadoCentavos - soma };
}

// ---------- Formatação ----------

function agrupar(inteiro: string) {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// 123456 -> "R$ 1.234,56"
export function formatarDinheiro(centavos: number) {
  const negativo = centavos < 0;
  const abs = Math.abs(centavos);
  const texto = `R$ ${agrupar(String(Math.floor(abs / 100)))},${String(abs % 100).padStart(2, "0")}`;
  return negativo ? `-${texto}` : texto;
}

// 123456 -> "1.234,56" (para preencher um campo de edição)
export function dinheiroParaCampo(centavos: number) {
  return formatarDinheiro(centavos).replace("R$ ", "");
}

// 1500 -> "1,5"; 25000 -> "25"; 1000000 -> "1.000" (com agrupamento) ou "1000" (sem, para edição).
export function formatarNumero(quantidadeMil: number, { agrupado = true } = {}) {
  const inteiro = String(Math.floor(quantidadeMil / 1000));
  const decimal = String(quantidadeMil % 1000).padStart(3, "0").replace(/0+$/, "");
  const parteInteira = agrupado ? agrupar(inteiro) : inteiro;
  return decimal ? `${parteInteira},${decimal}` : parteInteira;
}

// "25 pt" (curto, para a lista) ou "25 pontos" (extenso, para o cliente).
// Plural a partir de 2 (em português: "1,5 diária", "2 diárias").
export function quantidadeComUnidade(
  quantidadeMil: number,
  valorUnidade: ValorUnidade | string,
  forma: "curta" | "extenso" = "extenso",
) {
  const u = unidade(valorUnidade);
  const numero = formatarNumero(quantidadeMil);
  if (forma === "curta") return `${numero} ${u.abrev}`;
  return `${numero} ${quantidadeMil >= 2000 ? u.plural : u.singular}`;
}
