import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MATERIAIS_SUGERIDOS } from "./materiais-sugeridos.ts";
import {
  chaveMaterial,
  conferirCorrespondencia,
  consolidarMateriais,
  ehDoCliente,
  precosParaLembrar,
  quantidadeSugerida,
  sugestoesDoServico,
  unidadeDoMaterial,
} from "./materiais.ts";
import { ehUnidade } from "../orcamento/unidades.ts";

// Chaves dos 27 serviços do catálogo, lidas do próprio SQL do seed.
const seed = readFileSync(new URL("../../../supabase/migrations/004_catalogo_seed.sql", import.meta.url), "utf8");
const chavesCatalogo = [...seed.matchAll(/^\s+\('([a-z0-9-]+)',/gm)].map((m) => m[1]);

describe("ligação com o catálogo", () => {
  it("todos os 27 serviços do catálogo têm lista, e toda lista tem serviço", () => {
    assert.equal(chavesCatalogo.length, 27);
    assert.deepEqual(conferirCorrespondencia(chavesCatalogo), { semLista: [], semServico: [] });
  });

  it("cada serviço aparece uma vez só", () => {
    const chaves = MATERIAIS_SUGERIDOS.map((s) => s.chaveCatalogo);
    assert.equal(new Set(chaves).size, chaves.length);
  });

  it("toda unidade vira uma unidade válida do orçamento", () => {
    for (const s of MATERIAIS_SUGERIDOS) for (const m of s.materiais) assert.ok(ehUnidade(unidadeDoMaterial(m)), m.nome);
  });

  it("só os materiais do serviço escolhido", () => {
    const disjuntor = sugestoesDoServico("troca-de-disjuntor")!;
    assert.deepEqual(
      disjuntor.materiais.map((m) => m.nome),
      ["Disjuntor DIN (mesma corrente e nº de polos)", "Terminal tubular (ponteira)"],
    );
    assert.equal(sugestoesDoServico("visita-tecnica")!.materiais.length, 0);
    assert.equal(sugestoesDoServico(null), undefined);
    assert.equal(sugestoesDoServico("servico-proprio-qualquer"), undefined);
  });
});

describe("materiais", () => {
  it("chave ignora maiúsculas, acentos e espaços extras", () => {
    assert.equal(chaveMaterial("  Fita   ISOLANTE "), "fita isolante");
    assert.equal(chaveMaterial("Lâmpada LED"), chaveMaterial("lampada led"));
  });

  it("etiqueta 'Geralmente do cliente'", () => {
    assert.equal(ehDoCliente({ observacao: "Geralmente fornecida pelo cliente" }), true);
    assert.equal(ehDoCliente({ observacao: "Geralmente comprado pelo cliente; conferir tensão" }), true);
    assert.equal(ehDoCliente({ observacao: "Consumível" }), false);
    assert.equal(ehDoCliente({}), false);
  });

  it("quantidade em texto vira dica e campo vazio", () => {
    assert.deepEqual(quantidadeSugerida({ nome: "Cabo", quantidade: "conforme distância", unidade: "metro" }, null), {
      quantidadeMil: null,
      dica: "conforme distância",
    });
    assert.deepEqual(quantidadeSugerida({ nome: "Fita", quantidade: 1, unidade: "rolo" }, null), { quantidadeMil: 1000, dica: null });
  });

  it("por metro: 5 m de eletroduto sugere 10 abraçadeiras; o resto não muda", () => {
    const eletroduto = sugestoesDoServico("instalacao-de-eletroduto")!.materiais;
    const abracadeira = eletroduto.find((m) => m.nome === "Abraçadeiras tipo D")!;
    assert.equal(quantidadeSugerida(abracadeira, 5000).quantidadeMil, 10_000);
    const tubo = eletroduto.find((m) => m.nome.startsWith("Eletroduto"))!;
    assert.equal(quantidadeSugerida(tubo, 2500).quantidadeMil, 2500); // metro aceita 2,5
    const fonte = sugestoesDoServico("instalacao-de-fita-led")!.materiais.find((m) => m.nome.startsWith("Fonte"))!;
    assert.equal(quantidadeSugerida(fonte, 5000).quantidadeMil, 1000);
    // Unidade inteira arredonda para cima: 2 por metro × 2,3 m = 4,6 -> 5
    assert.equal(quantidadeSugerida(abracadeira, 2300).quantidadeMil, 5000);
  });
});

describe("preço lembrado", () => {
  const item = (o: Partial<Parameters<typeof precosParaLembrar>[0][number]>) => ({
    material: "fita isolante",
    descricao: "Fita isolante",
    unidade: "rolo",
    valorUnitarioCentavos: 850,
    lembrarPreco: true,
    ...o,
  });

  it("primeira vez: guarda", () => {
    assert.deepEqual(precosParaLembrar([item({})], {}), [
      { chave: "fita isolante", nome: "Fita isolante", unidade: "rolo", precoCentavos: 850 },
    ]);
  });

  it("mesmo preço do lembrado: não regrava (data não muda)", () => {
    assert.deepEqual(precosParaLembrar([item({})], { "fita isolante": { precoCentavos: 850 } }), []);
  });

  it("preço mudou: atualiza", () => {
    assert.equal(precosParaLembrar([item({ valorUnitarioCentavos: 900 })], { "fita isolante": { precoCentavos: 850 } }).length, 1);
  });

  it("orçamento antigo aberto sem mexer no preço: não sobrescreve", () => {
    assert.deepEqual(precosParaLembrar([item({ lembrarPreco: false, valorUnitarioCentavos: 500 })], { "fita isolante": { precoCentavos: 850 } }), []);
  });

  it("sem preço ou que não é material: ignora", () => {
    assert.deepEqual(precosParaLembrar([item({ valorUnitarioCentavos: null }), item({ material: null })], {}), []);
  });

  it("mesmo material duas vezes: vale o último", () => {
    const r = precosParaLembrar([item({ valorUnitarioCentavos: 800 }), item({ valorUnitarioCentavos: 820 })], {});
    assert.equal(r.length, 1);
    assert.equal(r[0].precoCentavos, 820);
  });
});

describe("montagem em etapas: materiais de vários serviços", () => {
  const tomada = { chaveCatalogo: "troca-de-tomada", nome: "Troca de tomada", unidade: "unidade", quantidadeMil: 3000 };
  const chuveiro = { chaveCatalogo: "instalacao-de-chuveiro", nome: "Instalação de chuveiro", unidade: "unidade", quantidadeMil: 1000 };

  it("só os materiais dos serviços escolhidos", () => {
    const nomes = consolidarMateriais([tomada]).map((m) => m.nome);
    assert.ok(nomes.includes("Tomada 2P+T 10A ou 20A (módulo)"));
    assert.ok(!nomes.includes("Chuveiro elétrico"));
    assert.deepEqual(consolidarMateriais([]), []);
  });

  it("material repetido vira uma linha só, com a quantidade somada", () => {
    const lista = consolidarMateriais([tomada, chuveiro]);
    const fitas = lista.filter((m) => m.nome === "Fita isolante");
    assert.equal(fitas.length, 1);
    assert.equal(fitas[0].quantidadeMil, 4000); // 3 tomadas × 1 + chuveiro 1
    assert.deepEqual(fitas[0].servicos, ["Troca de tomada", "Instalação de chuveiro"]);
    assert.deepEqual(fitas[0].porServico, [
      { servico: "Troca de tomada", quantidadeMil: 3000, dica: null },
      { servico: "Instalação de chuveiro", quantidadeMil: 1000, dica: null },
    ]);
  });

  it("quantidade acompanha a do serviço; texto vira dica", () => {
    const lista = consolidarMateriais([tomada, chuveiro]);
    assert.equal(lista.find((m) => m.nome.startsWith("Tomada 2P+T"))!.quantidadeMil, 3000);
    const cabo = lista.find((m) => m.nome.startsWith("Cabo 6 mm²"))!;
    assert.equal(cabo.quantidadeMil, null);
    assert.deepEqual(cabo.dicas, ["conforme distância"]);
    assert.equal(lista.find((m) => m.nome === "Chuveiro elétrico")!.doCliente, true);
  });

  it("serviço por metro: só o 'por metro' acompanha a metragem", () => {
    const lista = consolidarMateriais([{ chaveCatalogo: "instalacao-de-fita-led", nome: "Fita LED", unidade: "metro", quantidadeMil: 5000 }]);
    assert.equal(lista.find((m) => m.nome.startsWith("Fita LED"))!.quantidadeMil, 5000);
    assert.equal(lista.find((m) => m.nome.startsWith("Fonte"))!.quantidadeMil, 1000);
  });

  it("serviço sem lista (próprio) ou sem material não sugere nada", () => {
    assert.deepEqual(consolidarMateriais([{ chaveCatalogo: null, nome: "Portão", unidade: "unidade", quantidadeMil: 1000 }]), []);
    assert.deepEqual(consolidarMateriais([{ chaveCatalogo: "visita-tecnica", nome: "Visita", unidade: "visita", quantidadeMil: 1000 }]), []);
  });
});
