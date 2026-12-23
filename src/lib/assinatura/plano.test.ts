import { test } from "node:test";
import assert from "node:assert/strict";
import { situacaoDoPlano, type LinhaAssinatura } from "./plano.ts";

const base: LinhaAssinatura = { gratis_usados: 0, forma: null, pago_ate: null, cancelada_em: null, asaas_assinatura_id: null };

test("conta nova: 5 grátis, pode criar", () => {
  const s = situacaoDoPlano(null, "2026-12-22");
  assert.equal(s.estado, "gratis");
  assert.equal(s.gratisRestantes, 5);
  assert.equal(s.podeCriar, true);
});

test("usou 4: ainda pode o 5º; usou 5: bloqueia", () => {
  assert.equal(situacaoDoPlano({ ...base, gratis_usados: 4 }, "2026-12-22").podeCriar, true);
  const s = situacaoDoPlano({ ...base, gratis_usados: 5 }, "2026-12-22");
  assert.equal(s.podeCriar, false);
  assert.equal(s.gratisRestantes, 0);
});

test("assinatura em dia libera mesmo sem grátis", () => {
  const s = situacaoDoPlano({ ...base, gratis_usados: 5, pago_ate: "2027-01-22" }, "2026-12-22");
  assert.equal(s.estado, "ativa");
  assert.equal(s.podeCriar, true);
});

test("atraso: 3 dias de tolerância, no 4º bloqueia", () => {
  const a = { ...base, gratis_usados: 5, pago_ate: "2026-12-19" };
  assert.equal(situacaoDoPlano(a, "2026-12-22").estado, "atrasada");
  assert.equal(situacaoDoPlano(a, "2026-12-22").podeCriar, true);
  assert.equal(situacaoDoPlano(a, "2026-12-23").estado, "vencida");
  assert.equal(situacaoDoPlano(a, "2026-12-23").podeCriar, false);
});

test("tolerância atravessa o fim do mês", () => {
  const a = { ...base, gratis_usados: 5, pago_ate: "2026-12-30" };
  assert.equal(situacaoDoPlano(a, "2027-01-02").podeCriar, true);
  assert.equal(situacaoDoPlano(a, "2027-01-03").podeCriar, false);
});

test("cancelada vale até o último dia pago, sem tolerância", () => {
  const a = { ...base, gratis_usados: 5, pago_ate: "2026-12-22", cancelada_em: "2026-12-01T10:00:00Z" };
  assert.equal(situacaoDoPlano(a, "2026-12-22").estado, "cancelada");
  assert.equal(situacaoDoPlano(a, "2026-12-22").podeCriar, true);
  assert.equal(situacaoDoPlano(a, "2026-12-23").podeCriar, false);
});

test("assinatura vencida ainda usa os grátis que sobraram", () => {
  const s = situacaoDoPlano({ ...base, gratis_usados: 2, pago_ate: "2026-01-01" }, "2026-12-22");
  assert.equal(s.estado, "vencida");
  assert.equal(s.podeCriar, true);
  assert.equal(s.gratisRestantes, 3);
});
