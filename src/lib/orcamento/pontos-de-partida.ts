// Cartões da tela "Como você quer cobrar?" ao criar um orçamento.
// Só definem os padrões: nada fica travado depois.
import type { ModoExibicao } from "./calculos.ts";
import type { ValorUnidade } from "./unidades.ts";

export const PONTOS_DE_PARTIDA = [
  {
    id: "ponto",
    titulo: "Por ponto",
    descricao: "Cada tomada, interruptor ou luminária com seu preço.",
    icone: "🔌",
    modo: "detalhado",
    unidadePadrao: "ponto",
  },
  {
    id: "empreita",
    titulo: "Por empreita",
    descricao: "Valor fechado. O cliente vê só o total.",
    icone: "🤝",
    modo: "valor_fechado",
    unidadePadrao: "unidade",
  },
  {
    id: "metro_quadrado",
    titulo: "Por metro de obra",
    descricao: "Preço pelo m² da área.",
    icone: "📐",
    modo: "detalhado",
    unidadePadrao: "metro_quadrado",
  },
] as const satisfies readonly {
  id: string;
  titulo: string;
  descricao: string;
  icone: string;
  modo: ModoExibicao;
  unidadePadrao: ValorUnidade;
}[];

export type PontoDePartida = (typeof PONTOS_DE_PARTIDA)[number];
