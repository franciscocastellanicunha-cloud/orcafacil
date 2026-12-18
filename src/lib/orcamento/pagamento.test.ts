import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calcularSinal,
  calcularValores,
  dividirEmParcelas,
  formatarPercentual,
  lerPercentual,
  montarRecebimentos,
  percentualDe,
  somarDias,
  somarMeses,
  validarCondicao,
} from "./pagamento.ts";

test("lê percentual com vírgula, ponto e símbolo", () => {
  assert.deepEqual(lerPercentual("5"), { ok: true, valor: 500 });
  assert.deepEqual(lerPercentual("5,5"), { ok: true, valor: 550 });
  assert.deepEqual(lerPercentual("12.75%"), { ok: true, valor: 1275 });
  assert.deepEqual(lerPercentual("100"), { ok: true, valor: 10000 });
  assert.equal(lerPercentual("0").ok, false);
  assert.equal(lerPercentual("100,01").ok, false);
  assert.equal(lerPercentual("1,234").ok, false);
  assert.equal(lerPercentual("abc").ok, false);
  assert.equal(lerPercentual("").ok, false);
});

test("percentual arredonda os centavos metade para cima", () => {
  assert.equal(percentualDe(10000, 1000), 1000); // 10% de R$ 100 = R$ 10
  assert.equal(percentualDe(12345, 550), 679); // 5,5% de 123,45 = 6,78975 -> 6,79
  assert.equal(percentualDe(100, 250), 3); // 2,5% de 1,00 = 0,025 -> 0,03
  assert.equal(percentualDe(100, 240), 2); // 0,024 -> 0,02
  assert.equal(percentualDe(0, 1000), 0);
});

test("nota fiscal em % vale sobre serviços + materiais + mão de obra + deslocamento", () => {
  const v = calcularValores({
    baseCentavos: 100000,
    maoObraCentavos: 20000,
    deslocamentoCentavos: 5000,
    notaFiscal: { tipo: "percentual", valor: 600 },
  });
  assert.equal(v.subtotalCentavos, 125000);
  assert.equal(v.notaFiscalCentavos, 7500);
  assert.equal(v.totalCentavos, 132500);
});

test("nota fiscal em R$, sem deslocamento e sem mão de obra", () => {
  const v = calcularValores({
    baseCentavos: 44850,
    maoObraCentavos: 0,
    deslocamentoCentavos: null,
    notaFiscal: { tipo: "reais", valor: 1500 },
  });
  assert.equal(v.deslocamentoCentavos, 0);
  assert.equal(v.totalCentavos, 46350);
  assert.equal(calcularValores({ baseCentavos: 500, maoObraCentavos: 0, deslocamentoCentavos: null, notaFiscal: null }).totalCentavos, 500);
});

test("parcelas: sobra de centavos vai para a 1ª e a soma bate com o total", () => {
  assert.deepEqual(dividirEmParcelas(10000, 3), [3334, 3333, 3333]);
  assert.deepEqual(dividirEmParcelas(10002, 4), [2502, 2500, 2500, 2500]);
  assert.deepEqual(dividirEmParcelas(9000, 2), [4500, 4500]);
  for (const [total, n] of [[123457, 7], [1, 1], [99999, 24], [100, 3]]) {
    const p = dividirEmParcelas(total, n);
    assert.equal(p.length, n);
    assert.equal(p.reduce((s, x) => s + x, 0), total);
  }
});

test("vencimentos mensais ficam no último dia em meses curtos", () => {
  assert.equal(somarMeses("2026-01-31", 1), "2026-02-28");
  assert.equal(somarMeses("2028-01-31", 1), "2028-02-29");
  assert.equal(somarMeses("2026-12-15", 1), "2027-01-15");
  assert.equal(somarMeses("2026-03-31", 0), "2026-03-31");
  assert.equal(somarDias("2026-12-18", 15), "2027-01-02");
});

test("sinal em % e em R$, com o restante", () => {
  assert.deepEqual(calcularSinal(132500, { tipo: "percentual", valor: 3000 }), { sinalCentavos: 39750, restanteCentavos: 92750 });
  assert.deepEqual(calcularSinal(10001, { tipo: "percentual", valor: 5000 }), { sinalCentavos: 5001, restanteCentavos: 5000 });
  assert.deepEqual(calcularSinal(50000, { tipo: "reais", valor: 20000 }), { sinalCentavos: 20000, restanteCentavos: 30000 });
});

test("valida a condição de pagamento", () => {
  assert.equal(validarCondicao(10000, { tipo: "a_vista" }), null);
  assert.equal(validarCondicao(10000, { tipo: "parcelado", parcelas: 3, primeiraData: "2027-01-10" }), null);
  assert.match(validarCondicao(10000, { tipo: "parcelado", parcelas: 1, primeiraData: "2027-01-10" })!, /parcelas/);
  assert.match(validarCondicao(10000, { tipo: "parcelado", parcelas: 3, primeiraData: "" })!, /data/);
  assert.equal(validarCondicao(10000, { tipo: "sinal", sinal: { tipo: "reais", valor: 3000 } }), null);
  assert.match(validarCondicao(10000, { tipo: "sinal", sinal: { tipo: "reais", valor: 10000 } })!, /menor que o total/);
  assert.match(validarCondicao(10000, { tipo: "sinal", sinal: { tipo: "percentual", valor: 10000 } })!, /100%/);
  assert.match(validarCondicao(10000, { tipo: "sinal", sinal: { tipo: "reais", valor: 0 } })!, /sinal/);
});

test("recebimentos estruturados somam o total", () => {
  const parcelado = montarRecebimentos(10000, { tipo: "parcelado", parcelas: 3, primeiraData: "2027-01-31" });
  assert.deepEqual(parcelado, [
    { tipo: "parcela", numero: 1, vencimento: "2027-01-31", valorCentavos: 3334 },
    { tipo: "parcela", numero: 2, vencimento: "2027-02-28", valorCentavos: 3333 },
    { tipo: "parcela", numero: 3, vencimento: "2027-03-31", valorCentavos: 3333 },
  ]);
  const sinal = montarRecebimentos(10000, { tipo: "sinal", sinal: { tipo: "percentual", valor: 4000 } });
  assert.deepEqual(sinal.map((r) => [r.tipo, r.valorCentavos]), [["sinal", 4000], ["restante", 6000]]);
  assert.deepEqual(montarRecebimentos(500, { tipo: "a_vista" }), [{ tipo: "a_vista", numero: 1, vencimento: null, valorCentavos: 500 }]);
});

test("formata percentual", () => {
  assert.equal(formatarPercentual(550), "5,5%");
  assert.equal(formatarPercentual(1000), "10%");
  assert.equal(formatarPercentual(1275), "12,75%");
  assert.equal(formatarPercentual(5), "0,05%");
});
