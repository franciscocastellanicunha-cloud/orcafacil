import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { visaoCliente } from "../orcamento/visao-cliente.ts";
import {
  completarPrecos,
  devePerguntarPreco,
  faixaDoValor,
  faixaParaGravar,
  mostrarBotoesFaixa,
  resolverPrecos,
} from "./faixas.ts";

const tomada = { simples: 4500, medio: 6000, complexo: 9500 }; // Troca de tomada

describe("botão marcado a partir do valor", () => {
  it("valor igual a uma faixa marca essa faixa", () => {
    assert.equal(faixaDoValor(tomada, 6000), "medio");
    assert.equal(faixaDoValor(tomada, 4500), "simples");
    assert.equal(faixaDoValor(tomada, 9500), "complexo");
  });

  it("valor fora das faixas não marca nenhum", () => {
    assert.equal(faixaDoValor(tomada, 7000), null);
    assert.equal(faixaDoValor(tomada, null), null);
  });

  it("faixas com o mesmo preço: mantém a que já estava marcada", () => {
    const p = { simples: 5000, medio: 5000, complexo: 8000 };
    assert.equal(faixaDoValor(p, 5000, "simples"), "simples");
    assert.equal(faixaDoValor(p, 5000), "medio");
  });

  it("o que é gravado no item", () => {
    assert.equal(faixaParaGravar(tomada, 9500), "complexo");
    assert.equal(faixaParaGravar(tomada, 7000), "personalizado");
    assert.equal(faixaParaGravar(null, 7000), null); // item digitado à mão, sem catálogo
  });
});

describe("pergunta para salvar como seu preço", () => {
  const base = { veioDoCatalogo: true, precos: tomada, jaPerguntou: false };

  it("pergunta quando o valor não bate com nenhuma faixa", () => {
    assert.equal(devePerguntarPreco({ ...base, valor: 7000 }), true);
  });

  it("não pergunta quando o valor é de uma faixa (só seleciona o botão)", () => {
    assert.equal(devePerguntarPreco({ ...base, valor: 9500 }), false);
  });

  it("no máximo uma vez por linha", () => {
    assert.equal(devePerguntarPreco({ ...base, valor: 7000, jaPerguntou: true }), false);
  });

  it("não pergunta em item fora do catálogo ou sem valor", () => {
    assert.equal(devePerguntarPreco({ ...base, veioDoCatalogo: false, valor: 7000 }), false);
    assert.equal(devePerguntarPreco({ ...base, valor: null }), false);
  });
});

describe("seu preço x preço de referência", () => {
  it("o personalizado prevalece, faixa por faixa", () => {
    const r = resolverPrecos(tomada, { medio: 7000 });
    assert.deepEqual(r.precos, { simples: 4500, medio: 7000, complexo: 9500 });
    assert.deepEqual(r.seuPreco, { simples: false, medio: true, complexo: false });
    assert.equal(r.temPersonalizado, true);
  });

  it("sem personalizado, usa a referência sem alterá-la", () => {
    const r = resolverPrecos(tomada, {});
    assert.deepEqual(r.precos, tomada);
    assert.equal(r.temPersonalizado, false);
    assert.notEqual(r.precos, tomada); // cópia: a referência original não é modificada
  });
});

describe("botões das faixas", () => {
  it("escondidos quando as 3 faixas são iguais", () => {
    assert.equal(mostrarBotoesFaixa({ simples: 5000, medio: 5000, complexo: 5000 }), false);
    assert.equal(mostrarBotoesFaixa(tomada), true);
  });

  it("serviço próprio com um preço só vale para as três faixas", () => {
    assert.deepEqual(completarPrecos({ medio: 8000 }), { simples: 8000, medio: 8000, complexo: 8000 });
    assert.deepEqual(completarPrecos({ simples: 5000 }), { simples: 5000, medio: 5000, complexo: 5000 });
    assert.deepEqual(completarPrecos({ simples: 5000, complexo: 9000 }), { simples: 5000, medio: 5000, complexo: 9000 });
    assert.equal(completarPrecos({}), null);
  });
});

describe("o cliente nunca vê as faixas", () => {
  it("a visão do cliente não carrega faixa, serviço nem dica", () => {
    const itens = [
      {
        descricao: "Troca de tomada",
        quantidadeMil: 25_000,
        unidade: "unidade",
        valorUnitarioCentavos: 6000,
        servicoId: "00000000-0000-4000-a000-000000000001",
        faixa: "medio" as const,
      },
    ];
    for (const modo of ["detalhado", "valor_fechado"] as const) {
      const texto = JSON.stringify(visaoCliente({ modo, valorFechadoCentavos: null, itens }));
      for (const proibido of ["medio", "Médio", "simples", "complexo", "faixa", "servico", "referência"]) {
        assert.equal(texto.includes(proibido), false, `${modo}: "${proibido}" vazou`);
      }
    }
  });
});
