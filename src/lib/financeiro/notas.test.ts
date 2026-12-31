import { test } from "node:test";
import assert from "node:assert/strict";
import { caminhoNotaDoUsuario, conferirItensNota, itensParaBanco, precosDaNota, somaItensNota, type ItemNota } from "./notas.ts";

const fio: ItemNota = { nome: "Fio flexível 2,5 mm", unidade: "metro", quantidadeMil: 50_000, valorUnitarioCentavos: 289 };
const tomada: ItemNota = { nome: "Tomada 10A", unidade: "unidade", quantidadeMil: 3000, valorUnitarioCentavos: 1250 };

test("soma dos itens: quantidade × preço", () => {
  assert.equal(somaItensNota([fio, tomada]), 50 * 289 + 3 * 1250);
  assert.equal(somaItensNota([]), 0);
});

test("confere itens vindos do navegador", () => {
  assert.equal(conferirItensNota([fio, tomada]), null);
  assert.equal(conferirItensNota("x"), "Itens inválidos.");
  assert.match(conferirItensNota([{ ...fio, nome: "  " }])!, /Item 1: informe o nome/);
  assert.match(conferirItensNota([fio, { ...tomada, unidade: "caixa" }])!, /Item 2: unidade/);
  assert.match(conferirItensNota([{ ...fio, quantidadeMil: 0 }])!, /quantidade/);
  assert.match(conferirItensNota([{ ...fio, valorUnitarioCentavos: 1.5 }])!, /preço/);
  assert.match(conferirItensNota(Array(101).fill(fio))!, /no máximo 100/);
});

test("itens para o banco levam o nome padronizado do material", () => {
  const [l] = itensParaBanco([{ ...tomada, nome: "  Tomada  10A " }]);
  assert.equal(l.material, "tomada 10a");
  assert.equal(l.nome, "Tomada  10A");
  assert.equal(l.quantidade_mil, 3000);
});

test("preços da nota: último vence, brinde (zero) não entra", () => {
  const p = precosDaNota([tomada, { ...tomada, nome: "tomada 10a", valorUnitarioCentavos: 1100 }, { ...fio, valorUnitarioCentavos: 0 }]);
  assert.equal(p.length, 1);
  assert.equal(p[0].chave, "tomada 10a");
  assert.equal(p[0].precoCentavos, 1100);
});

test("arquivo da nota só na pasta do próprio usuário", () => {
  const eu = "11111111-1111-4111-8111-111111111111";
  const outro = "22222222-2222-4222-8222-222222222222";
  assert.equal(caminhoNotaDoUsuario(`${eu}/abc-123.jpg`, eu), true);
  assert.equal(caminhoNotaDoUsuario(`${outro}/abc-123.jpg`, eu), false);
  assert.equal(caminhoNotaDoUsuario(`${eu}/../${outro}/x.jpg`, eu), false);
  assert.equal(caminhoNotaDoUsuario(`${eu}/sub/x.jpg`, eu), false);
  assert.equal(caminhoNotaDoUsuario(null, eu), false);
});
