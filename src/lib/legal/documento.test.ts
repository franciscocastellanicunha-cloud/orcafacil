import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FORNECEDOR_VAZIO,
  ancora,
  camposDesconhecidos,
  camposDoDocumento,
  camposFaltando,
  documentoDoFornecedor,
  lerDocumento,
  lerLinha,
} from "./documento.ts";

const extras = { preco: "R$ 39,99", limiteGratis: 5, toleranciaDias: 3 };

test("campo vazio vira 'ainda não informado' (nunca inventa)", () => {
  const campos = camposDoDocumento(FORNECEDOR_VAZIO, extras);
  assert.deepEqual(lerLinha("CPF/CNPJ: {{fornecedor_documento}}", campos), [
    { tipo: "texto", texto: "CPF/CNPJ: " },
    { tipo: "faltando", texto: "ainda não informado" },
  ]);
});

test("campo preenchido, negrito e campo desconhecido", () => {
  const campos = camposDoDocumento({ ...FORNECEDOR_VAZIO, email: "contato@exemplo.com" }, extras);
  assert.deepEqual(lerLinha("Valor: **{{preco}} por mês**. E-mail {{fornecedor_email}} {{xyz}}", campos), [
    { tipo: "texto", texto: "Valor: " },
    { tipo: "negrito", texto: "R$ 39,99 por mês" },
    { tipo: "texto", texto: ". E-mail contato@exemplo.com {{xyz}}" },
  ]);
});

test("documento do fornecedor: pessoa física mostra CPF; vazio não mostra nada", () => {
  assert.equal(documentoDoFornecedor(FORNECEDOR_VAZIO), "");
  assert.equal(documentoDoFornecedor({ ...FORNECEDOR_VAZIO, documento: "52998224725" }), "CPF 529.982.247-25");
  assert.equal(
    documentoDoFornecedor({ ...FORNECEDOR_VAZIO, tipoPessoa: "juridica", documento: "11222333000181" }),
    "CNPJ 11.222.333/0001-81",
  );
});

test("lê seções, subtítulos, listas e parágrafos", () => {
  const texto = "## 1. Apresentação\n\nPrimeira linha\ncontinua.\n\n### Plano\n- um\n- **dois**\nDepois.\n## 1. Apresentação";
  const blocos = lerDocumento(texto, {});
  assert.deepEqual(
    blocos.map((b) => b.tipo),
    ["secao", "paragrafo", "subtitulo", "lista", "paragrafo", "secao"],
  );
  assert.equal(blocos[0].tipo === "secao" && blocos[0].id, "apresentacao");
  assert.equal(blocos[5].tipo === "secao" && blocos[5].id, "apresentacao-2"); // âncora repetida não colide
  assert.deepEqual(blocos[1].tipo === "paragrafo" && blocos[1].trechos, [{ tipo: "texto", texto: "Primeira linha continua." }]);
  assert.deepEqual(blocos[3].tipo === "lista" && blocos[3].itens[1], [{ tipo: "negrito", texto: "dois" }]);
});

test("âncora sem acentos e sem número", () => {
  assert.equal(ancora("10. Limitações de responsabilidade"), "limitacoes-de-responsabilidade");
});

test("avisos da área administrativa: campos vazios e campos com erro de digitação", () => {
  const campos = camposDoDocumento(FORNECEDOR_VAZIO, extras);
  assert.deepEqual(camposFaltando("{{fornecedor_email}} {{preco}} {{fornecedor_email}}", campos), ["fornecedor_email"]);
  assert.deepEqual(camposDesconhecidos("{{preco}} {{fornecedor_emial}}", campos), ["fornecedor_emial"]);
});
