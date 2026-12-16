// Regras dos materiais sugeridos e do "preço lembrado" (sem banco, sem tela).
import { MATERIAIS_SUGERIDOS, type MaterialSugerido, type ServicoComMateriais } from "./materiais-sugeridos.ts";
import { unidade as infoUnidade, type ValorUnidade } from "../orcamento/unidades.ts";

// Identificador do material para o preço lembrado: o nome sem diferença de
// maiúsculas/minúsculas, acentos e espaços extras. "  Fita  Isolante " = "fita isolante".
// O mesmo material em serviços diferentes (ex.: fita isolante) compartilha o preço.
export function chaveMaterial(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

// Unidade do arquivo de dados -> unidade do orçamento.
const MAPA_UNIDADE: Record<MaterialSugerido["unidade"], ValorUnidade> = {
  un: "unidade",
  metro: "metro",
  rolo: "rolo",
  cartela: "cartela",
  "—": "unidade",
};
export const unidadeDoMaterial = (m: Pick<MaterialSugerido, "unidade">): ValorUnidade => MAPA_UNIDADE[m.unidade] ?? "unidade";

// "Geralmente fornecida pelo cliente", "comprado pelo cliente"...
export function ehDoCliente(m: Pick<MaterialSugerido, "observacao">) {
  return /\b(fornecid|comprad)[oa]s?\s+pelo\s+cliente/i.test(m.observacao ?? "");
}

const PORCHAVE = new Map(MATERIAIS_SUGERIDOS.map((s) => [s.chaveCatalogo, s]));

// Sugestões do serviço do catálogo (pela chave). undefined = serviço sem lista (ex.: serviço próprio).
export function sugestoesDoServico(chaveCatalogo: string | null | undefined): ServicoComMateriais | undefined {
  return chaveCatalogo ? PORCHAVE.get(chaveCatalogo) : undefined;
}

export type QuantidadeSugerida = { quantidadeMil: number | null; dica: string | null };

// Quantidade sugerida, em milésimos. Texto ("conforme distância") vira só dica.
// Material "por metro" é multiplicado pela metragem do serviço (se o serviço for cobrado por metro).
export function quantidadeSugerida(m: MaterialSugerido, metragemMil: number | null): QuantidadeSugerida {
  if (typeof m.quantidade !== "number") return { quantidadeMil: null, dica: m.quantidade };
  let mil = Math.round(m.quantidade * 1000);
  if (m.porMetro && metragemMil && metragemMil > 0) mil = Math.round((mil * metragemMil) / 1000);
  // Unidade, rolo e cartela não aceitam número quebrado: arredonda para cima.
  if (!infoUnidade(unidadeDoMaterial(m)).aceitaDecimal) mil = Math.ceil(mil / 1000) * 1000;
  return { quantidadeMil: Math.max(mil, 1), dica: null };
}

// ---------- Preço lembrado ----------

export type PrecoLembrado = { chave: string; nome: string; unidade: string; precoCentavos: number; atualizadoEm: string };

export type ItemMaterialSalvo = {
  material: string | null; // chave do material (null = não é material)
  descricao: string;
  unidade: string;
  valorUnitarioCentavos: number | null;
  lembrarPreco: boolean; // preço digitado/alterado nesta edição
};

// Quais preços lembrados devem ser gravados ao salvar o orçamento:
// só material com preço, que foi digitado/alterado agora, e cujo valor é diferente do lembrado.
// Se o mesmo material aparece duas vezes, vale o último.
export function precosParaLembrar(itens: ItemMaterialSalvo[], lembrados: Record<string, { precoCentavos: number }>) {
  const porChave = new Map<string, { chave: string; nome: string; unidade: string; precoCentavos: number }>();
  for (const i of itens) {
    if (!i.material || !i.lembrarPreco || i.valorUnitarioCentavos === null) continue;
    porChave.set(i.material, { chave: i.material, nome: i.descricao.trim(), unidade: i.unidade, precoCentavos: i.valorUnitarioCentavos });
  }
  return [...porChave.values()].filter((p) => lembrados[p.chave]?.precoCentavos !== p.precoCentavos);
}

// Conferência: serviços do catálogo sem lista, e listas sem serviço no catálogo.
export function conferirCorrespondencia(chavesCatalogo: string[]) {
  const doCatalogo = new Set(chavesCatalogo);
  return {
    semLista: chavesCatalogo.filter((c) => !PORCHAVE.has(c)),
    semServico: MATERIAIS_SUGERIDOS.filter((s) => !doCatalogo.has(s.chaveCatalogo)).map((s) => s.servico),
  };
}

// "2026-12-10T13:00:00Z" -> "10/12/2026" (horário de Brasília)
export function dataDoPreco(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}
