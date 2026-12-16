// Leitura dos preços lembrados de materiais. A segurança (RLS) limita ao usuário logado;
// o filtro por usuario_id aqui é uma segunda trava.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrecoLembrado } from "./materiais.ts";

type Linha = { material: string; nome: string; unidade: string; preco_centavos: number | string; atualizado_em: string };

// null = não deu para ler (ex.: SQL 006 ainda não rodou). O orçamento segue funcionando sem os preços.
export async function listarPrecosMateriais(supabase: SupabaseClient, usuarioId: string): Promise<PrecoLembrado[] | null> {
  const { data, error } = await supabase
    .from("precos_materiais")
    .select("material, nome, unidade, preco_centavos, atualizado_em")
    .eq("usuario_id", usuarioId)
    .order("nome")
    .limit(2000);
  if (error) {
    console.error("Erro ao ler preços de materiais:", error);
    return null;
  }
  return (data as Linha[]).map((l) => ({
    chave: l.material,
    nome: l.nome,
    unidade: l.unidade,
    precoCentavos: Number(l.preco_centavos),
    atualizadoEm: l.atualizado_em,
  }));
}

export function porChave(lista: PrecoLembrado[]) {
  return Object.fromEntries(lista.map((p) => [p.chave, p])) as Record<string, PrecoLembrado>;
}
