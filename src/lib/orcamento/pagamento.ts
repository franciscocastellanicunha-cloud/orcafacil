// Valores finais e pagamento do orçamento (etapa "Finalizar orçamento").
// - Dinheiro: CENTAVOS inteiros. Percentual: CENTÉSIMOS de ponto (5,5% = 550).
// - Arredondamento: metade para cima, com BigInt (sem número quebrado).
// - Divisão em parcelas: os centavos que sobram vão para a 1ª parcela
//   (R$ 100,00 em 3x = 33,34 + 33,33 + 33,33), assim a soma bate sempre com o total.
import { VALOR_MAX_CENTAVOS, type Leitura } from "./calculos.ts";

export const PARCELAS_MIN = 2;
export const PARCELAS_MAX = 24;
export const PERCENTUAL_MAX = 100_00; // 100%

export type TipoValor = "reais" | "percentual";
export type ValorOuPercentual = { tipo: TipoValor; valor: number }; // centavos ou centésimos de %

export type Condicao =
  | { tipo: "a_vista" }
  | { tipo: "parcelado"; parcelas: number; primeiraData: string } // aaaa-mm-dd
  | { tipo: "sinal"; sinal: ValorOuPercentual };

export type TipoRecebimento = "a_vista" | "sinal" | "restante" | "parcela";

// Uma linha do que o cliente vai pagar. É o que o futuro "contas a receber" vai usar.
export type Recebimento = {
  tipo: TipoRecebimento;
  numero: number; // 1, 2, 3... (para parcela); 1 nos outros
  vencimento: string | null; // aaaa-mm-dd; null = combinar com o cliente
  valorCentavos: number;
};

// ---------- Leitura ----------

// "5" / "5,5" / "12,75" / "10%" -> centésimos de ponto (550 = 5,5%). Precisa ser > 0 e <= 100%.
export function lerPercentual(texto: string): Leitura {
  const t = texto.trim().replace(/%$/, "").trim().replace(",", ".");
  if (!t) return { ok: false, erro: "Informe o percentual." };
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false, erro: "Percentual inválido." };
  const [inteiro, decimal = ""] = t.split(".");
  if (decimal.length > 2) return { ok: false, erro: "Use no máximo 2 casas decimais." };
  const centesimos = Number(inteiro) * 100 + Number(decimal.padEnd(2, "0"));
  if (centesimos <= 0) return { ok: false, erro: "O percentual precisa ser maior que zero." };
  if (centesimos > PERCENTUAL_MAX) return { ok: false, erro: "O percentual vai até 100%." };
  return { ok: true, valor: centesimos };
}

// ---------- Contas ----------

// base × percentual, arredondado para centavos (metade para cima).
export function percentualDe(baseCentavos: number, centesimos: number) {
  const produto = BigInt(baseCentavos) * BigInt(centesimos); // em centésimos de centavo × 100
  return Number((produto + BigInt(5000)) / BigInt(10000));
}

// Quanto vale um "R$ ou %" sobre uma base.
export function valorDe(v: ValorOuPercentual, baseCentavos: number) {
  return v.tipo === "reais" ? v.valor : percentualDe(baseCentavos, v.valor);
}

export type EntradaValores = {
  baseCentavos: number; // serviços + materiais (ou o valor fechado)
  maoObraCentavos: number; // 0 quando vazio
  deslocamentoCentavos: number | null; // null = sem deslocamento
  notaFiscal: ValorOuPercentual | null; // null = sem acréscimo
};

export type Valores = {
  baseCentavos: number;
  maoObraCentavos: number;
  deslocamentoCentavos: number;
  subtotalCentavos: number; // antes da nota fiscal
  notaFiscalCentavos: number;
  totalCentavos: number;
};

// O % da nota fiscal vale sobre tudo: serviços + materiais + mão de obra + deslocamento.
export function calcularValores(e: EntradaValores): Valores {
  const deslocamentoCentavos = e.deslocamentoCentavos ?? 0;
  const subtotalCentavos = e.baseCentavos + e.maoObraCentavos + deslocamentoCentavos;
  const notaFiscalCentavos = e.notaFiscal ? valorDe(e.notaFiscal, subtotalCentavos) : 0;
  return {
    baseCentavos: e.baseCentavos,
    maoObraCentavos: e.maoObraCentavos,
    deslocamentoCentavos,
    subtotalCentavos,
    notaFiscalCentavos,
    totalCentavos: subtotalCentavos + notaFiscalCentavos,
  };
}

// Divide o total em parcelas iguais; o que sobra de centavos vai para a 1ª.
export function dividirEmParcelas(totalCentavos: number, parcelas: number): number[] {
  if (!Number.isInteger(parcelas) || parcelas < 1) return [];
  const base = Math.floor(totalCentavos / parcelas);
  const sobra = totalCentavos - base * parcelas;
  return Array.from({ length: parcelas }, (_, i) => (i === 0 ? base + sobra : base));
}

// "2026-01-31" + 1 mês = "2026-02-28" (fica no último dia quando o mês é mais curto).
export function somarMeses(iso: string, meses: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimoDia));
  return alvo.toISOString().slice(0, 10);
}

export function somarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function calcularSinal(totalCentavos: number, sinal: ValorOuPercentual) {
  const sinalCentavos = valorDe(sinal, totalCentavos);
  return { sinalCentavos, restanteCentavos: totalCentavos - sinalCentavos };
}

// Problema na condição de pagamento (texto para o usuário) ou null se está tudo certo.
export function validarCondicao(totalCentavos: number, c: Condicao): string | null {
  if (c.tipo === "parcelado") {
    if (!Number.isInteger(c.parcelas) || c.parcelas < PARCELAS_MIN || c.parcelas > PARCELAS_MAX) {
      return `O número de parcelas vai de ${PARCELAS_MIN} a ${PARCELAS_MAX}.`;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.primeiraData)) return "Informe a data da 1ª parcela.";
    if (totalCentavos > 0 && totalCentavos < c.parcelas) return "O total é pequeno demais para tantas parcelas.";
  }
  if (c.tipo === "sinal") {
    if (!Number.isInteger(c.sinal.valor) || c.sinal.valor <= 0) return "Informe o valor do sinal.";
    if (c.sinal.tipo === "percentual" && c.sinal.valor >= PERCENTUAL_MAX) return "O sinal precisa ser menor que 100%.";
    if (c.sinal.tipo === "reais" && c.sinal.valor > VALOR_MAX_CENTAVOS) return "Sinal grande demais.";
    if (totalCentavos > 0 && calcularSinal(totalCentavos, c.sinal).sinalCentavos >= totalCentavos) {
      return "O sinal precisa ser menor que o total.";
    }
  }
  return null;
}

// O que o cliente vai pagar, linha por linha (a soma é sempre igual ao total).
export function montarRecebimentos(totalCentavos: number, c: Condicao): Recebimento[] {
  if (c.tipo === "parcelado") {
    return dividirEmParcelas(totalCentavos, c.parcelas).map((valorCentavos, i) => ({
      tipo: "parcela",
      numero: i + 1,
      vencimento: somarMeses(c.primeiraData, i),
      valorCentavos,
    }));
  }
  if (c.tipo === "sinal") {
    const { sinalCentavos, restanteCentavos } = calcularSinal(totalCentavos, c.sinal);
    return [
      { tipo: "sinal", numero: 1, vencimento: null, valorCentavos: sinalCentavos },
      { tipo: "restante", numero: 1, vencimento: null, valorCentavos: restanteCentavos },
    ];
  }
  return [{ tipo: "a_vista", numero: 1, vencimento: null, valorCentavos: totalCentavos }];
}

// ---------- Formatação ----------

// 550 -> "5,5%"; 1000 -> "10%"; 1275 -> "12,75%"
export function formatarPercentual(centesimos: number) {
  const inteiro = Math.floor(centesimos / 100);
  const decimal = String(centesimos % 100).padStart(2, "0").replace(/0+$/, "");
  return `${inteiro}${decimal ? `,${decimal}` : ""}%`;
}

// Para preencher o campo de edição: 550 -> "5,5"
export function percentualParaCampo(centesimos: number) {
  return formatarPercentual(centesimos).replace("%", "");
}
