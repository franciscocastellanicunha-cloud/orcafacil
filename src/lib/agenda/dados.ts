// Leitura dos compromissos no banco. A segurança (RLS) limita ao usuário logado;
// o filtro por usuario_id aqui é uma segunda trava.
import type { SupabaseClient } from "@supabase/supabase-js";
import { horaCurta } from "./datas.ts";

export type Compromisso = {
  id: string;
  titulo: string;
  tipo: string;
  data: string; // aaaa-mm-dd
  hora: string; // HH:MM
  duracaoMinutos: number | null;
  clienteNome: string;
  clienteTelefone: string;
  endereco: string;
  orcamentoId: string | null;
  observacoes: string;
  status: string;
  lembrete: string;
  lembreteEnviadoEm: string | null;
};

type Linha = {
  id: string;
  titulo: string;
  tipo: string;
  data: string;
  hora: string;
  duracao_minutos: number | null;
  cliente_nome: string;
  cliente_telefone: string;
  endereco: string;
  orcamento_id: string | null;
  observacoes: string;
  status: string;
  lembrete: string;
  lembrete_enviado_em: string | null;
};

export const COLUNAS_COMPROMISSO =
  "id, titulo, tipo, data, hora, duracao_minutos, cliente_nome, cliente_telefone, endereco, orcamento_id, observacoes, status, lembrete, lembrete_enviado_em";

export function converterCompromisso(l: Linha): Compromisso {
  return {
    id: l.id,
    titulo: l.titulo,
    tipo: l.tipo,
    data: l.data,
    hora: horaCurta(l.hora),
    duracaoMinutos: l.duracao_minutos,
    clienteNome: l.cliente_nome,
    clienteTelefone: l.cliente_telefone,
    endereco: l.endereco,
    orcamentoId: l.orcamento_id,
    observacoes: l.observacoes,
    status: l.status,
    lembrete: l.lembrete,
    lembreteEnviadoEm: l.lembrete_enviado_em,
  };
}

const ehUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

// Compromissos entre duas datas (inclusive), em ordem cronológica.
export async function listarCompromissos(
  supabase: SupabaseClient,
  usuarioId: string,
  { de, ate, ativos = false }: { de: string; ate?: string; ativos?: boolean },
): Promise<Compromisso[] | null> {
  let q = supabase
    .from("compromissos")
    .select(COLUNAS_COMPROMISSO)
    .eq("usuario_id", usuarioId)
    .gte("data", de)
    .order("data")
    .order("hora")
    .limit(300);
  if (ate) q = q.lte("data", ate);
  if (ativos) q = q.in("status", ["agendado", "remarcado"]);
  const { data, error } = await q;
  if (error) {
    console.error("Erro ao listar compromissos:", error);
    return null;
  }
  return (data as Linha[]).map(converterCompromisso);
}

export async function buscarCompromisso(supabase: SupabaseClient, usuarioId: string, id: string) {
  if (!ehUuid(id)) return null;
  const { data, error } = await supabase
    .from("compromissos")
    .select(COLUNAS_COMPROMISSO)
    .eq("id", id)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) {
    console.error("Erro ao buscar compromisso:", error);
    return null;
  }
  return data ? converterCompromisso(data as Linha) : null;
}

// Compromissos ligados a um orçamento (tela do orçamento).
export async function compromissosDoOrcamento(supabase: SupabaseClient, usuarioId: string, orcamentoId: string) {
  if (!ehUuid(orcamentoId)) return [];
  const { data } = await supabase
    .from("compromissos")
    .select(COLUNAS_COMPROMISSO)
    .eq("usuario_id", usuarioId)
    .eq("orcamento_id", orcamentoId)
    .order("data")
    .order("hora");
  return ((data as Linha[] | null) ?? []).map(converterCompromisso);
}
