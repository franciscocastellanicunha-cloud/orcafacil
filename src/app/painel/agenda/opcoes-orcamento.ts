import type { SupabaseClient } from "@supabase/supabase-js";
import { formatarData, listarOrcamentos } from "@/lib/orcamento/dados";
import type { OpcaoOrcamento } from "./form-compromisso";

// Lista curta de orçamentos para o campo "Orçamento ligado".
export async function opcoesDeOrcamento(supabase: SupabaseClient, usuarioId: string): Promise<OpcaoOrcamento[]> {
  const lista = (await listarOrcamentos(supabase, usuarioId)) ?? [];
  return lista.map((o) => ({ id: o.id, rotulo: `${o.clienteNome.trim() || "Sem nome"} · ${formatarData(o.data)}` }));
}
