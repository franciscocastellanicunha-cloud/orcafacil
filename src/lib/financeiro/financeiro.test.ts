import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aReceber,
  crc16,
  faturamentoDoAno,
  lucroDaObra,
  mesAnterior,
  pixCopiaECola,
  reservaSugerida,
  resumoAjudantes,
  resumoDoMes,
  rotuloCobranca,
  statusCobranca,
  taxaDaMaquininha,
  variacao,
  type Despesa,
  type Pagamento,
} from "./financeiro.ts";

const pag = (data: string, valorCentavos: number, taxaCentavos = 0): Pagamento => ({ id: data + valorCentavos, data, valorCentavos, taxaCentavos, forma: "pix" });
const desp = (p: Partial<Despesa>): Despesa => ({
  id: Math.random().toString(),
  data: "2026-12-10",
  descricao: "",
  categoria: "material",
  valorCentavos: 0,
  orcamentoId: null,
  ajudante: "",
  pago: true,
  vencimento: null,
  doBolso: false,
  reembolsado: false,
  ...p,
});

test("status da cobrança: pago, pago em parte, pendente e atrasado", () => {
  assert.equal(statusCobranca(10000, 10000, "2026-12-01", "2026-12-20"), "pago");
  assert.equal(statusCobranca(10000, 12000, null, "2026-12-20"), "pago");
  assert.equal(statusCobranca(10000, 4000, "2026-12-25", "2026-12-20"), "parcial");
  assert.equal(statusCobranca(10000, 4000, "2026-12-19", "2026-12-20"), "atrasado");
  assert.equal(statusCobranca(10000, 0, "2026-12-20", "2026-12-20"), "pendente"); // vence hoje: ainda não atrasou
  assert.equal(statusCobranca(10000, 0, null, "2026-12-20"), "pendente");
});

test("taxa da maquininha só no cartão, arredondada em centavos", () => {
  const taxas = { creditoCentesimos: 499, debitoCentesimos: 199 };
  assert.equal(taxaDaMaquininha(10000, "credito", taxas), 499);
  assert.equal(taxaDaMaquininha(12345, "debito", taxas), 246); // 245,6655 -> 246
  assert.equal(taxaDaMaquininha(10000, "pix", taxas), 0);
});

test("rótulos das cobranças", () => {
  assert.equal(rotuloCobranca("parcela", 2, 3), "2ª parcela de 3");
  assert.equal(rotuloCobranca("sinal", 1, 0), "Sinal (entrada)");
  assert.equal(rotuloCobranca("a_vista", 1, 0), "À vista");
});

test("resumo do mês: entrou sem taxa, gastos sem retirada, conta a pagar não conta", () => {
  const cobrancas = [
    { valorCentavos: 50000, vencimento: "2026-12-05", pagamentos: [pag("2026-12-05", 50000, 2000)] },
    { valorCentavos: 30000, vencimento: "2026-11-05", pagamentos: [pag("2026-11-05", 30000)] },
  ];
  const despesas = [
    desp({ valorCentavos: 10000 }),
    desp({ valorCentavos: 5000, categoria: "retirada" }),
    desp({ valorCentavos: 7000, pago: false }),
    desp({ valorCentavos: 9000, data: "2026-11-20" }),
  ];
  assert.deepEqual(resumoDoMes("2026-12", cobrancas, despesas), {
    entrouCentavos: 48000,
    gasteiCentavos: 10000,
    retiradasCentavos: 5000,
    lucroCentavos: 38000,
  });
  assert.equal(resumoDoMes("2026-11", cobrancas, despesas).lucroCentavos, 21000);
});

test("a receber: total, atrasados e próximos 30 dias", () => {
  const r = aReceber(
    [
      { valorCentavos: 10000, vencimento: "2026-12-10", pagamentos: [pag("2026-12-10", 4000)] }, // atrasado: falta 6000
      { valorCentavos: 20000, vencimento: "2027-01-10", pagamentos: [] }, // próximos 30 dias
      { valorCentavos: 30000, vencimento: "2027-03-10", pagamentos: [] }, // mais longe
      { valorCentavos: 5000, vencimento: null, pagamentos: [] }, // sem data
      { valorCentavos: 8000, vencimento: "2026-12-01", pagamentos: [pag("2026-12-01", 8000)] }, // pago
    ],
    "2026-12-20",
  );
  assert.deepEqual(r, { faltaCentavos: 61000, atrasadoCentavos: 6000, proximosCentavos: 20000 });
});

test("variação e mês anterior", () => {
  assert.equal(variacao(12000, 10000), 20);
  assert.equal(variacao(5000, 10000), -50);
  assert.equal(variacao(5000, 0), null);
  assert.equal(mesAnterior("2027-01"), "2026-12");
  assert.equal(mesAnterior("2026-12"), "2026-11");
});

test("reserva sugerida", () => {
  assert.equal(reservaSugerida(100000, 1000), 10000);
  assert.equal(reservaSugerida(-500, 1000), 0);
});

test("lucro da obra: cobrado - taxas - custos ligados à obra", () => {
  const l = lucroDaObra(
    100000,
    [pag("2026-12-01", 50000), pag("2026-12-10", 50000, 2500)],
    [desp({ valorCentavos: 20000 }), desp({ valorCentavos: 5000, categoria: "combustivel" }), desp({ valorCentavos: 10000, categoria: "ajudante" })],
  );
  assert.equal(l.custosCentavos, 35000);
  assert.equal(l.taxasCentavos, 2500);
  assert.equal(l.lucroCentavos, 62500);
  assert.equal(l.margem, 63);
  assert.equal(l.recebidoCentavos, 97500);
  assert.deepEqual(l.porCategoria.map((c) => c.categoria), ["material", "ajudante", "combustivel"]);
  assert.equal(lucroDaObra(0, [], []).margem, null);
});

test("ajudantes: quanto devo e quanto já paguei a cada um", () => {
  const r = resumoAjudantes([
    desp({ categoria: "ajudante", ajudante: "Zé", valorCentavos: 15000 }),
    desp({ categoria: "ajudante", ajudante: "zé ", valorCentavos: 15000, pago: false }),
    desp({ categoria: "ajudante", ajudante: "Ana", valorCentavos: 20000 }),
    desp({ categoria: "material", valorCentavos: 999 }),
  ]);
  assert.deepEqual(r, [
    { nome: "Zé", devoCentavos: 15000, pagoCentavos: 15000 },
    { nome: "Ana", devoCentavos: 0, pagoCentavos: 20000 },
  ]);
});

test("faturamento do ano em relação ao limite do MEI", () => {
  const f = faturamentoDoAno("2026", [{ valorCentavos: 0, vencimento: null, pagamentos: [pag("2026-03-01", 6_500_000, 100), pag("2025-12-30", 999)] }], 8_100_000);
  assert.deepEqual(f, { faturadoCentavos: 6_500_000, usado: 80, perto: true });
});

test("Pix copia e cola: CRC16 e estrutura do código", () => {
  assert.equal(crc16("123456789"), "29B1"); // valor de referência do CRC-16/CCITT-FALSE
  const codigo = pixCopiaECola({ chave: "+5561999991234", nome: "João Elétrica Ltda", valorCentavos: 15050 });
  assert.ok(codigo.startsWith("000201"));
  assert.ok(codigo.includes("0014br.gov.bcb.pix0114+5561999991234"));
  assert.ok(codigo.includes("5406150.50"));
  assert.ok(codigo.includes("5918JOAO ELETRICA LTDA"));
  assert.ok(codigo.includes("6304"));
  assert.equal(codigo.slice(-4), crc16(codigo.slice(0, -4)));
});

test("mensagem de cobrança educada, com Pix e link do WhatsApp", async () => {
  const { mensagemCobranca, linkWhatsApp } = await import("./financeiro.ts");
  const m = mensagemCobranca({
    clienteNome: "Maria Souza",
    rotulo: "2ª parcela de 3",
    faltaCentavos: 15050,
    vencimento: "2026-12-10",
    hoje: "2026-12-20",
    empresa: "Castellani Elétrica",
    pix: { rotulo: "celular", chave: "(61) 99999-1234", copiaECola: "000201...ABCD" },
  });
  assert.match(m, /^Olá, Maria! Tudo bem\?/);
  assert.match(m, /\(2ª parcela de 3\) do serviço da Castellani Elétrica, que venceu em 10\/12\/2026: R\$ 150,50\./);
  assert.match(m, /Pix \(celular\): \(61\) 99999-1234/);
  assert.match(m, /000201\.\.\.ABCD/);
  assert.match(m, /Se já pagou, por favor desconsidere/);
  assert.match(mensagemCobranca({ clienteNome: "", rotulo: "À vista", faltaCentavos: 100, vencimento: "2026-12-20", hoje: "2026-12-20", empresa: "", pix: null }), /que vence hoje/);
  assert.equal(linkWhatsApp("(61) 98888-7777", "oi"), "https://wa.me/5561988887777?text=oi");
  assert.equal(linkWhatsApp("123", "oi"), null);
});
