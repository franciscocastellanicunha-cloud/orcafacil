import { test } from "node:test";
import assert from "node:assert/strict";
import { lerEvento, tokenValido } from "./webhook.ts";

const TOKEN = "a".repeat(64);

test("token certo passa; errado, vazio ou de outro tamanho não", () => {
  assert.equal(tokenValido(TOKEN, TOKEN), true);
  assert.equal(tokenValido("b".repeat(64), TOKEN), false);
  assert.equal(tokenValido(null, TOKEN), false);
  assert.equal(tokenValido("", TOKEN), false);
  assert.equal(tokenValido("a".repeat(63), TOKEN), false);
});

test("sem token configurado (ou curto demais), nada passa", () => {
  assert.equal(tokenValido(TOKEN, undefined), false);
  assert.equal(tokenValido("abc", "abc"), false);
});

test("lê o aviso de pagamento do Asaas", () => {
  const e = lerEvento({
    id: "evt_123",
    event: "PAYMENT_RECEIVED",
    dateCreated: "2026-12-22 10:00:00",
    payment: { id: "pay_1", subscription: "sub_1", value: 39.99 },
    campoNovoQueOAsaasInventou: true,
  });
  assert.deepEqual(e, { id: "evt_123", tipo: "PAYMENT_RECEIVED", cobranca: { id: "pay_1", subscription: "sub_1", value: 39.99 }, assinatura: null });
});

test("lê o aviso de assinatura", () => {
  const e = lerEvento({ id: "evt_9", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } });
  assert.equal(e?.tipo, "SUBSCRIPTION_DELETED");
  assert.deepEqual(e?.assinatura, { id: "sub_1" });
  assert.equal(e?.cobranca, null);
});

test("aviso sem id ou sem tipo é recusado", () => {
  assert.equal(lerEvento(null), null);
  assert.equal(lerEvento({ event: "PAYMENT_RECEIVED" }), null);
  assert.equal(lerEvento({ id: "evt_1" }), null);
  assert.equal(lerEvento("texto"), null);
});
