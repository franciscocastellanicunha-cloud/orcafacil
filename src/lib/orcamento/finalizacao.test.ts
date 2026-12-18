import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIGURACOES_PADRAO, PAGAMENTO_VAZIO, resumoPagamento, validarDadosPagamento } from "../negocio/configuracoes.ts";
import { conferirFinalizacao, finalizacaoInicial, paraBanco, type LinhaFinalizacao } from "./finalizacao.ts";

const linhaVazia: LinhaFinalizacao = {
  validade: null,
  mao_obra_centavos: null,
  deslocamento_centavos: null,
  nota_fiscal_tipo: null,
  nota_fiscal_valor: null,
  condicao_pagamento: null,
  parcelas: null,
  primeira_parcela: null,
  sinal_tipo: null,
  sinal_valor: null,
  formas_pagamento: [],
  incluir_dados_pagamento: null,
  observacoes: "",
  pdf_manual: null,
  pdf_apresentacao: null,
  pdf_apresentacao_posicao: null,
  pdf_assinatura: null,
  cor_destaque: null,
  finalizado_em: null,
};

test("orçamento novo: validade = hoje + padrão e opções vindas das configurações", () => {
  const config = { ...CONFIGURACOES_PADRAO, validadeDias: 10, pdf: { ...CONFIGURACOES_PADRAO.pdf, incluirManual: true, corDestaque: "#0f766e" } };
  const f = finalizacaoInicial(linhaVazia, config, "2026-12-18");
  assert.equal(f.validade, "2026-12-28");
  assert.equal(f.pdf.incluirManual, true);
  assert.equal(f.pdf.corDestaque, "#0f766e");
  assert.deepEqual(f.condicao, { tipo: "a_vista" });
  assert.equal(f.notaFiscal, null);
  // Sem o SQL 007 (linha null) também abre, com 15 dias por padrão.
  assert.equal(finalizacaoInicial(null, CONFIGURACOES_PADRAO, "2026-12-18").validade, "2027-01-02");
});

test("orçamento já finalizado volta como foi salvo", () => {
  const f = finalizacaoInicial(
    {
      ...linhaVazia,
      validade: "2027-01-10",
      nota_fiscal_tipo: "percentual",
      nota_fiscal_valor: "600",
      condicao_pagamento: "parcelado",
      parcelas: 3,
      primeira_parcela: "2027-01-15",
      formas_pagamento: ["pix", "doc", "boleto"],
      incluir_dados_pagamento: false,
      pdf_manual: false,
      pdf_assinatura: false,
      cor_destaque: "#b91c1c",
      finalizado_em: "2026-12-18T10:00:00Z",
    },
    { ...CONFIGURACOES_PADRAO, pdf: { ...CONFIGURACOES_PADRAO.pdf, incluirManual: true } },
    "2026-12-18",
  );
  assert.equal(f.validade, "2027-01-10");
  assert.deepEqual(f.notaFiscal, { tipo: "percentual", valor: 600 });
  assert.deepEqual(f.condicao, { tipo: "parcelado", parcelas: 3, primeiraData: "2027-01-15" });
  assert.deepEqual(f.formas, ["pix", "boleto"]); // "doc" não existe mais
  assert.equal(f.incluirDadosPagamento, false);
  assert.equal(f.pdf.incluirManual, false);
  assert.equal(f.pdf.corDestaque, "#b91c1c");
});

test("confere os dados vindos do navegador", () => {
  const ok = finalizacaoInicial(linhaVazia, CONFIGURACOES_PADRAO, "2026-12-18");
  assert.equal(conferirFinalizacao(ok), null);
  assert.match(conferirFinalizacao({ ...ok, validade: "18/12/2026" })!, /Validade/);
  assert.match(conferirFinalizacao({ ...ok, maoObraCentavos: -1 })!, /Mão de obra/);
  assert.match(conferirFinalizacao({ ...ok, notaFiscal: { tipo: "percentual", valor: 20000 } })!, /nota fiscal/);
  assert.match(conferirFinalizacao({ ...ok, condicao: { tipo: "parcelado", parcelas: 30, primeiraData: "2027-01-01" } })!, /Parcelamento/);
  assert.match(conferirFinalizacao({ ...ok, formas: ["ted" as never] })!, /Formas/);
  assert.match(conferirFinalizacao({ ...ok, pdf: { ...ok.pdf, corDestaque: "red" } })!, /PDF/);
});

test("formato para o banco guarda o pagamento de forma estruturada", () => {
  const f = { ...finalizacaoInicial(linhaVazia, CONFIGURACOES_PADRAO, "2026-12-18"), condicao: { tipo: "sinal" as const, sinal: { tipo: "percentual" as const, valor: 3000 } } };
  const b = paraBanco(f, 50000);
  assert.equal(b.condicao_pagamento, "sinal");
  assert.equal(b.sinal_tipo, "percentual");
  assert.equal(b.sinal_valor, 3000);
  assert.equal(b.parcelas, null);
  assert.equal(b.total_centavos, 50000);
});

test("dados de pagamento: valida a chave e mostra o resumo sem a chave inteira", () => {
  const { dados, erros } = validarDadosPagamento({ ...PAGAMENTO_VAZIO, favorecido: " João Silva ", pixTipo: "celular", pixChave: "(61) 99999-1234" });
  assert.deepEqual(erros, {});
  assert.equal(dados.pixChave, "61999991234");
  assert.equal(dados.favorecido, "João Silva");
  assert.equal(resumoPagamento(dados), "Pix celular •••• 1234 — João Silva");

  assert.ok(validarDadosPagamento({ ...PAGAMENTO_VAZIO, favorecido: "A", pixTipo: "cpf", pixChave: "111.111.111-11" }).erros.pixChave);
  assert.ok(validarDadosPagamento({ ...PAGAMENTO_VAZIO, favorecido: "A", pixTipo: "email", pixChave: "x@" }).erros.pixChave);
  assert.ok(validarDadosPagamento({ ...PAGAMENTO_VAZIO, favorecido: "A" }).erros.pixChave); // nada para pagar
  assert.ok(validarDadosPagamento({ ...PAGAMENTO_VAZIO, pixTipo: "email", pixChave: "a@b.com" }).erros.favorecido);
  // Só conta bancária também vale.
  assert.deepEqual(validarDadosPagamento({ ...PAGAMENTO_VAZIO, favorecido: "A", banco: "BB", agencia: "1234", conta: "56789-0" }).erros, {});
});
