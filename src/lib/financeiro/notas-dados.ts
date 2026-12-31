// Leitura das notas fiscais das despesas (013_notas_fiscais.sql). A segurança (RLS) limita ao usuário logado;
// o filtro por usuario_id aqui é uma segunda trava.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehUnidadeNota, type ExtrasDespesa } from "./notas.ts";

export type DadosNotas = {
  disponivel: boolean; // false = o 013 ainda não rodou (a tela de despesas funciona sem notas)
  porDespesa: Record<string, ExtrasDespesa>;
  lojas: string[]; // lojas já usadas, para sugerir
};

type LinhaItem = { nome: string; unidade: string; quantidade_mil: number | string; valor_unitario_centavos: number | string; ordem: number };
type Linha = { id: string; loja: string | null; nota_arquivo: string | null; despesa_itens: LinhaItem[] | null };

export async function carregarNotas(supabase: SupabaseClient, usuarioId: string): Promise<DadosNotas> {
  const { data, error } = await supabase
    .from("despesas")
    .select("id, loja, nota_arquivo, despesa_itens(nome, unidade, quantidade_mil, valor_unitario_centavos, ordem)")
    .eq("usuario_id", usuarioId)
    .order("data", { ascending: false })
    .limit(1000);
  if (error) return { disponivel: false, porDespesa: {}, lojas: [] };

  const porDespesa: Record<string, ExtrasDespesa> = {};
  const lojas = new Set<string>();
  for (const l of (data ?? []) as Linha[]) {
    const loja = (l.loja ?? "").trim();
    if (loja) lojas.add(loja);
    porDespesa[l.id] = {
      loja,
      notaArquivo: l.nota_arquivo,
      itens: (l.despesa_itens ?? [])
        .slice()
        .sort((a, b) => a.ordem - b.ordem)
        .map((i) => ({
          nome: i.nome,
          unidade: ehUnidadeNota(i.unidade) ? i.unidade : "unidade",
          quantidadeMil: Number(i.quantidade_mil),
          valorUnitarioCentavos: Number(i.valor_unitario_centavos),
        })),
    };
  }
  return { disponivel: true, porDespesa, lojas: [...lojas].sort((a, b) => a.localeCompare(b, "pt-BR")) };
}
