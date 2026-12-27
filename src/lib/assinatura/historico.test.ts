import { test } from "node:test";
import assert from "node:assert/strict";
import { esconderDocumento, fimDoPeriodo, ordenarHistorico, prazoArrependimento, primeiraConfirmacao, rotuloFormaAsaas, temComprovante } from "./historico.ts";

test("comprovante só para pagamento confirmado pelo Asaas", () => {
  assert.equal(temComprovante({ situacao: "paga", confirmadoEm: "2026-12-20" }), true);
  assert.equal(temComprovante({ situacao: "estornada", confirmadoEm: "2026-12-20" }), true); // pagou e foi reembolsado
  assert.equal(temComprovante({ situacao: "estornada", confirmadoEm: null }), false); // estorno sem pagamento confirmado
  assert.equal(temComprovante({ situacao: "pendente", confirmadoEm: null }), false);
  assert.equal(temComprovante({ situacao: "vencida", confirmadoEm: null }), false);
  assert.equal(temComprovante({ situacao: "removida", confirmadoEm: null }), false);
});

test("documento do pagador fica com parte escondida", () => {
  assert.equal(esconderDocumento("529.982.247-25"), "***.982.247-**");
  assert.equal(esconderDocumento("11222333000181"), "**.222.333/0001-**");
});

test("arrependimento: 7 dias a partir da primeira confirmação", () => {
  assert.deepEqual(prazoArrependimento("2026-12-20", "2026-12-27"), { dentro: true, ate: "2026-12-27" });
  assert.deepEqual(prazoArrependimento("2026-12-20", "2026-12-28"), { dentro: false, ate: "2026-12-27" });
  assert.deepEqual(prazoArrependimento(null, "2026-12-20"), { dentro: false, ate: null });
});

test("primeira confirmação ignora o que nunca foi pago", () => {
  assert.equal(
    primeiraConfirmacao([
      { situacao: "paga", confirmadoEm: "2027-01-20" },
      { situacao: "pendente", confirmadoEm: null },
      { situacao: "estornada", confirmadoEm: "2026-12-20" },
    ]),
    "2026-12-20",
  );
  assert.equal(primeiraConfirmacao([{ situacao: "vencida", confirmadoEm: null }]), null);
});

test("histórico mais recente primeiro e formas do Asaas", () => {
  const l = ordenarHistorico([
    { asaasId: "pay_1", vencimento: "2026-11-20" },
    { asaasId: "pay_2", vencimento: "2026-12-20" },
  ]);
  assert.equal(l[0].asaasId, "pay_2");
  assert.equal(rotuloFormaAsaas("PIX"), "Pix");
  assert.equal(rotuloFormaAsaas(null), "Não informado");
});

test("período pago do comprovante: do vencimento até a véspera do mês seguinte", () => {
  assert.equal(fimDoPeriodo("2026-12-20"), "2027-01-19");
  assert.equal(fimDoPeriodo("2027-01-31"), "2027-02-27");
  assert.equal(fimDoPeriodo("2026-12-20", 12), "2027-12-19");
  assert.equal(fimDoPeriodo("2028-02-29", 12), "2029-02-27");
});
