import { test } from "node:test";
import assert from "node:assert/strict";
import { conferirPagador, mascararPagador, tipoDoDocumento } from "./pagador.ts";

test("descobre se é CPF ou CNPJ pelo tamanho", () => {
  assert.equal(tipoDoDocumento("529.982.247-25"), "cpf");
  assert.equal(tipoDoDocumento("11.222.333/0001-81"), "cnpj");
  assert.equal(tipoDoDocumento("12ABC34501DE35"), "cnpj"); // CNPJ alfanumérico
});

test("máscara acompanha o que é digitado", () => {
  assert.equal(mascararPagador("52998224725"), "529.982.247-25");
  assert.equal(mascararPagador("11222333000181"), "11.222.333/0001-81");
});

test("dados certos passam e o documento vai só com números", () => {
  const r = conferirPagador({ nome: "João da Silva", email: "joao@exemplo.com", documento: "529.982.247-25" });
  assert.deepEqual(r.erros, {});
  assert.equal(r.documentoLimpo, "52998224725");
});

test("CPF com dígito errado, e-mail ruim e nome sem sobrenome são apontados", () => {
  const r = conferirPagador({ nome: "João", email: "joao@", documento: "529.982.247-26" });
  assert.ok(r.erros.nome);
  assert.ok(r.erros.email);
  assert.equal(r.erros.documento, "CPF inválido. Confira os números.");
});

test("CNPJ válido passa; repetido (00000000000000) não", () => {
  assert.deepEqual(conferirPagador({ nome: "Elétrica Silva Ltda", email: "a@b.com", documento: "11.222.333/0001-81" }).erros, {});
  assert.ok(conferirPagador({ nome: "Elétrica Silva Ltda", email: "a@b.com", documento: "00.000.000/0000-00" }).erros.documento);
});
