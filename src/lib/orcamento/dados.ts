// Leitura dos orçamentos no banco (Supabase). A segurança (RLS) já limita aos
// orçamentos do usuário logado; o filtro por usuario_id aqui é uma segunda trava.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModoExibicao } from "./calculos.ts";
import type { StatusOrcamento } from "./regras.ts";
import { ehFaixaItem, type FaixaItem } from "../catalogo/faixas.ts";
import { ehUnidade, type ValorUnidade } from "./unidades.ts";

export type ItemOrcamento = {
  descricao: string;
  quantidadeMil: number;
  unidade: string;
  valorUnitarioCentavos: number | null;
  // Uso interno (o cliente não vê): serviço do catálogo e faixa usada.
  servicoId: string | null;
  faixa: FaixaItem | null;
  // Material (não serviço): identificador usado para lembrar o preço. null = serviço.
  material: string | null;
};

export type Orcamento = {
  id: string;
  clienteNome: string;
  clienteTelefone: string;
  data: string; // aaaa-mm-dd
  status: StatusOrcamento;
  modo: ModoExibicao;
  valorFechadoCentavos: number | null;
  unidadePadrao: ValorUnidade | null;
  itens: ItemOrcamento[];
};

type LinhaItem = {
  ordem?: number;
  descricao: string;
  quantidade: number | string;
  unidade: string;
  valor_unitario_centavos: number | string | null;
  servico_id: string | null;
  faixa: string | null;
  material?: string | null;
};

type LinhaOrcamento = {
  id: string;
  cliente_nome: string;
  cliente_telefone: string;
  data: string;
  status: string;
  modo_exibicao: string;
  valor_fechado_centavos: number | string | null;
  unidade_padrao: string | null;
  orcamento_itens: LinhaItem[] | null;
};

const COLUNAS =
  "id, cliente_nome, cliente_telefone, data, status, modo_exibicao, valor_fechado_centavos, unidade_padrao, " +
  "orcamento_itens(ordem, descricao, quantidade, unidade, valor_unitario_centavos, servico_id, faixa, material)";

function centavos(v: number | string | null) {
  return v === null ? null : Number(v);
}

function converter(l: LinhaOrcamento): Orcamento {
  const itens = [...(l.orcamento_itens ?? [])]
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .map((i) => ({
      descricao: i.descricao,
      quantidadeMil: Math.round(Number(i.quantidade) * 1000), // numeric(12,3) -> milésimos
      unidade: i.unidade,
      valorUnitarioCentavos: centavos(i.valor_unitario_centavos),
      servicoId: i.servico_id ?? null,
      faixa: ehFaixaItem(i.faixa) ? i.faixa : null,
      material: i.material ?? null,
    }));

  return {
    id: l.id,
    clienteNome: l.cliente_nome,
    clienteTelefone: l.cliente_telefone,
    data: l.data,
    status: l.status === "final" ? "final" : "rascunho",
    modo: l.modo_exibicao === "valor_fechado" ? "valor_fechado" : "detalhado",
    valorFechadoCentavos: centavos(l.valor_fechado_centavos),
    unidadePadrao: ehUnidade(l.unidade_padrao) ? l.unidade_padrao : null,
    itens,
  };
}

export async function buscarOrcamento(supabase: SupabaseClient, usuarioId: string, id: string) {
  // id fora do formato de UUID daria erro no banco; trata como "não encontrado".
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase
    .from("orcamentos")
    .select(COLUNAS)
    .eq("id", id)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) {
    console.error("Erro ao buscar orçamento:", error);
    return null;
  }
  return data ? converter(data as unknown as LinhaOrcamento) : null;
}

export async function listarOrcamentos(supabase: SupabaseClient, usuarioId: string) {
  const { data, error } = await supabase
    .from("orcamentos")
    .select(COLUNAS)
    .eq("usuario_id", usuarioId)
    .order("criado_em", { ascending: false })
    .limit(100);
  if (error) {
    console.error("Erro ao listar orçamentos:", error);
    return null;
  }
  return (data as unknown as LinhaOrcamento[]).map(converter);
}

// "2026-12-14" -> "14/12/2026"
export function formatarData(iso: string) {
  const [a, m, d] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}
