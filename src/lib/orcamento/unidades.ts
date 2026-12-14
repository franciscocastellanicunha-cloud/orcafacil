// =====================================================================
// Unidades de cobrança dos itens do orçamento — ARQUIVO ÚNICO.
// Para adicionar ou renomear uma unidade, mexa só aqui: o seletor, a lista,
// a prévia do cliente e a validação leem tudo desta lista.
// (O banco guarda só o "valor"; não renomeie o valor de uma unidade já usada.)
// =====================================================================

export const UNIDADES = [
  // Principais: aparecem primeiro no seletor.
  { valor: "ponto", rotulo: "Ponto", abrev: "pt", singular: "ponto", plural: "pontos", aceitaDecimal: false, icone: "🔌", principal: true },
  { valor: "unidade", rotulo: "Unidade", abrev: "un", singular: "unidade", plural: "unidades", aceitaDecimal: false, icone: "📦", principal: true },
  { valor: "metro", rotulo: "Metro linear", abrev: "m", singular: "m", plural: "m", aceitaDecimal: true, icone: "📏", principal: true },
  { valor: "metro_quadrado", rotulo: "Metro de obra", abrev: "m²", singular: "m²", plural: "m²", aceitaDecimal: true, icone: "📐", principal: true },
  // "Mais opções".
  { valor: "hora", rotulo: "Hora", abrev: "h", singular: "h", plural: "h", aceitaDecimal: true, icone: "⏱️", principal: false },
  { valor: "diaria", rotulo: "Diária", abrev: "diária", singular: "diária", plural: "diárias", aceitaDecimal: true, icone: "📅", principal: false },
  { valor: "servico", rotulo: "Serviço", abrev: "serv.", singular: "serviço", plural: "serviços", aceitaDecimal: false, icone: "🛠️", principal: false },
  { valor: "visita", rotulo: "Visita", abrev: "visita", singular: "visita", plural: "visitas", aceitaDecimal: false, icone: "🚗", principal: false },
  { valor: "chamado", rotulo: "Chamado", abrev: "chamado", singular: "chamado", plural: "chamados", aceitaDecimal: false, icone: "📞", principal: false },
] as const;

export type Unidade = (typeof UNIDADES)[number];
export type ValorUnidade = Unidade["valor"];

export const UNIDADE_PADRAO: ValorUnidade = "unidade";

const PORVALOR = new Map<string, Unidade>(UNIDADES.map((u) => [u.valor, u]));

export function ehUnidade(valor: unknown): valor is ValorUnidade {
  return typeof valor === "string" && PORVALOR.has(valor);
}

// Unidade desconhecida (ex.: removida deste arquivo) cai em "unidade" para não quebrar a tela.
export function unidade(valor: string): Unidade {
  return PORVALOR.get(valor) ?? PORVALOR.get(UNIDADE_PADRAO)!;
}
