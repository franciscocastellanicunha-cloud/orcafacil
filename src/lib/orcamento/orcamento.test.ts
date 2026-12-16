// Testes: npm test   (testador do próprio Node, sem bibliotecas extras)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  diferencaValorFechado,
  formatarDinheiro,
  lerDinheiro,
  lerQuantidade,
  QUANTIDADE_MAX_MIL,
  quantidadeComUnidade,
  VALOR_MAX_CENTAVOS,
  somaItens,
  subtotalCentavos,
  totalCliente,
} from "./calculos.ts";
import { quantidadePermitida, semErros, validarItem, validarOrcamento } from "./regras.ts";
import { UNIDADES } from "./unidades.ts";
import { visaoCliente } from "./visao-cliente.ts";

const item = (descricao: string, q: number, u: string, valor: number | null) => ({
  descricao,
  quantidadeMil: q,
  unidade: u,
  valorUnitarioCentavos: valor,
});

describe("cálculos e arredondamento", () => {
  it("subtotal exato", () => {
    assert.equal(subtotalCentavos(25_000, 4000), 100_000); // 25 × R$ 40,00 = R$ 1.000,00
    assert.equal(subtotalCentavos(1_500, 12_000), 18_000); // 1,5 h × R$ 120,00
  });

  it("arredonda metade para cima", () => {
    assert.equal(subtotalCentavos(500, 1), 1); // 0,5 × R$ 0,01 = 0,005 -> 0,01
    assert.equal(subtotalCentavos(333, 100), 33); // 0,333 × R$ 1,00 = 0,333 -> 0,33
    assert.equal(subtotalCentavos(335, 100), 34); // 0,335 -> 0,34 (float daria 0,33)
    assert.equal(subtotalCentavos(1_005, 100), 101); // 1,005 × R$ 1,00 -> 1,01
  });

  it("sem erro de centavos em somas (0,1 + 0,2)", () => {
    assert.equal(somaItens([item("a", 1000, "unidade", 10), item("b", 1000, "unidade", 20)]), 30);
  });

  it("valores máximos continuam exatos", () => {
    const max = subtotalCentavos(QUANTIDADE_MAX_MIL, VALOR_MAX_CENTAVOS);
    assert.equal(max, 100_000_000_000_000); // 1 milhão × R$ 1 milhão
    assert.ok(Number.isSafeInteger(max));
    assert.equal(subtotalCentavos(999_999_999, 99_999_999), 99_999_998_900_000); // 999.999,999 × 999.999,99
  });

  it("orçamento misto: ponto, unidade, metro e diária", () => {
    const itens = [
      item("Ponto de tomada", 25_000, "ponto", 4_000),
      item("Quadro", 1_000, "unidade", 85_000),
      item("Cabo de entrada", 30_000, "metro", 1_250),
      item("Passagem de fiação", 1_000, "diaria", 35_000),
    ];
    assert.equal(somaItens(itens), 100_000 + 85_000 + 37_500 + 35_000);
  });
});

describe("leitura do que o usuário digita", () => {
  it("quantidade com vírgula ou ponto", () => {
    assert.deepEqual(lerQuantidade("1,5"), { ok: true, valor: 1500 });
    assert.deepEqual(lerQuantidade("1.5"), { ok: true, valor: 1500 });
    assert.deepEqual(lerQuantidade("25"), { ok: true, valor: 25000 });
    assert.equal(lerQuantidade("0").ok, false);
    assert.equal(lerQuantidade("abc").ok, false);
    assert.equal(lerQuantidade("1,2345").ok, false);
  });

  it("dinheiro em formatos brasileiros", () => {
    assert.deepEqual(lerDinheiro("1.234,56"), { ok: true, valor: 123456 });
    assert.deepEqual(lerDinheiro("R$ 40"), { ok: true, valor: 4000 });
    assert.deepEqual(lerDinheiro("1234.5"), { ok: true, valor: 123450 });
    assert.deepEqual(lerDinheiro("1.234"), { ok: true, valor: 123400 });
    assert.deepEqual(lerDinheiro(""), { ok: true, valor: null });
    assert.equal(lerDinheiro("12,345").ok, false);
  });

  it("formata dinheiro", () => {
    assert.equal(formatarDinheiro(123456), "R$ 1.234,56");
    assert.equal(formatarDinheiro(5), "R$ 0,05");
    assert.equal(formatarDinheiro(-55000), "-R$ 550,00");
  });
});

describe("decimal por unidade", () => {
  it("ponto, unidade, serviço, visita e chamado só aceitam inteiro", () => {
    for (const u of ["ponto", "unidade", "servico", "visita", "chamado"]) {
      assert.equal(quantidadePermitida(1500, u), false, u);
      assert.equal(quantidadePermitida(2000, u), true, u);
    }
  });

  it("metro, m², hora e diária aceitam decimal", () => {
    for (const u of ["metro", "metro_quadrado", "hora", "diaria"]) assert.equal(quantidadePermitida(1500, u), true, u);
  });

  it("validarItem avisa em português", () => {
    assert.match(validarItem(item("Tomada", 1500, "ponto", 100), "detalhado").quantidade!, /só aceita número inteiro/);
  });

  it("todas as unidades têm os campos do arquivo central", () => {
    assert.equal(UNIDADES.length, 11);
    for (const u of UNIDADES) assert.ok(u.rotulo && u.abrev && u.singular && u.plural && u.icone, u.valor);
  });
});

describe("modo valor fechado", () => {
  const itens = [item("Instalação", 1000, "servico", 745_000)];

  it("usa a soma dos itens quando não há valor digitado", () => {
    assert.equal(totalCliente("valor_fechado", null, itens), 745_000);
  });

  it("usa o valor digitado e mostra a diferença", () => {
    assert.equal(totalCliente("valor_fechado", 800_000, itens), 800_000);
    assert.deepEqual(diferencaValorFechado("valor_fechado", 800_000, itens), {
      soma: 745_000,
      cobrado: 800_000,
      diferenca: 55_000,
    });
  });

  it("sem itens com preço, não há diferença para mostrar", () => {
    assert.equal(diferencaValorFechado("valor_fechado", 800_000, [item("x", 1000, "unidade", null)]), null);
  });

  it("detalhado ignora o valor fechado guardado (trocar de modo não apaga nada)", () => {
    assert.equal(totalCliente("detalhado", 800_000, itens), 745_000);
  });

  it("valor unitário é opcional no valor fechado, obrigatório no detalhado", () => {
    const semPreco = item("Instalação", 1000, "servico", null);
    assert.deepEqual(validarItem(semPreco, "valor_fechado"), {});
    assert.ok(validarItem(semPreco, "detalhado").valor);
  });

  it("final em valor fechado exige total maior que zero", () => {
    const base = { clienteNome: "João", status: "final" as const, modo: "valor_fechado" as const, itens: [item("x", 1000, "unidade", null)] };
    assert.equal(semErros(validarOrcamento({ ...base, valorFechadoCentavos: null })), false);
    assert.equal(semErros(validarOrcamento({ ...base, valorFechadoCentavos: 800_000 })), true);
  });

  it("final exige pelo menos 1 item; rascunho pode ficar vazio", () => {
    const base = { clienteNome: "João", modo: "detalhado" as const, valorFechadoCentavos: null, itens: [] };
    assert.equal(semErros(validarOrcamento({ ...base, status: "final" })), false);
    assert.equal(semErros(validarOrcamento({ ...base, status: "rascunho" })), true);
  });
});

describe("visão do cliente", () => {
  const itens = [item("Ponto de tomada", 25_000, "ponto", 4_000), item("Cabo", 30_000, "metro", 1_250)];

  it("valor fechado: nenhum preço por item chega à tela do cliente", () => {
    const v = visaoCliente({ modo: "valor_fechado", valorFechadoCentavos: 200_000, itens });
    assert.equal(v.totalCentavos, 200_000);
    for (const l of v.linhas) {
      assert.equal("valorUnitarioCentavos" in l, false);
      assert.equal("subtotalCentavos" in l, false);
    }
    assert.equal(JSON.stringify(v).includes("4000"), false);
    assert.deepEqual(v.linhas.map((l) => l.quantidade), ["25 pontos", "30 m"]);
  });

  it("detalhado: mostra preço e subtotal de cada item", () => {
    const v = visaoCliente({ modo: "detalhado", valorFechadoCentavos: 200_000, itens });
    assert.equal(v.linhas[0].subtotalCentavos, 100_000);
    assert.equal(v.totalCentavos, 137_500);
  });
});

describe("quantidade com unidade (singular/plural)", () => {
  it("extenso", () => {
    assert.equal(quantidadeComUnidade(25_000, "ponto"), "25 pontos");
    assert.equal(quantidadeComUnidade(1_000, "ponto"), "1 ponto");
    assert.equal(quantidadeComUnidade(30_000, "metro"), "30 m");
    assert.equal(quantidadeComUnidade(1_000, "diaria"), "1 diária");
    assert.equal(quantidadeComUnidade(500, "diaria"), "0,5 diária");
    assert.equal(quantidadeComUnidade(2_000, "diaria"), "2 diárias");
    assert.equal(quantidadeComUnidade(1_500, "hora"), "1,5 h");
    assert.equal(quantidadeComUnidade(120_000, "metro_quadrado"), "120 m²");
    assert.equal(quantidadeComUnidade(3_000, "visita"), "3 visitas");
    assert.equal(quantidadeComUnidade(1_200_000, "metro"), "1.200 m");
  });

  it("curta", () => {
    assert.equal(quantidadeComUnidade(25_000, "ponto", "curta"), "25 pt");
    assert.equal(quantidadeComUnidade(2_000, "servico", "curta"), "2 serv.");
  });
});
