"use server";

import { revalidatePath } from "next/cache";
import { COLUNAS_COMPROMISSO, converterCompromisso, listarCompromissos } from "@/lib/agenda/dados";
import { hojeEmBrasilia, horaFalada, somarDias } from "@/lib/agenda/datas";
import { conflitos, validarCompromisso, type DadosCompromisso, type ErrosCompromisso } from "@/lib/agenda/regras";
import { soDigitos } from "@/lib/formatos";
import { lembretesPendentes, montarAviso, type AvisoLembrete } from "@/lib/lembretes/lembretes";
import { createClient } from "@/lib/supabase/server";

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const ehUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

function atualizarTelas() {
  revalidatePath("/painel/agenda", "layout");
  revalidatePath("/painel");
}

// ---------- Conflito de horário (aviso amarelo; não impede salvar) ----------

export async function verificarConflitos(d: {
  id: string | null;
  data: string;
  hora: string;
  duracaoMinutos: number | null;
}): Promise<string[]> {
  const { supabase, user } = await usuarioLogado();
  if (!user || !/^\d{4}-\d{2}-\d{2}$/.test(d?.data ?? "") || !/^\d{2}:\d{2}$/.test(d?.hora ?? "")) return [];
  // Olha o dia anterior também: um "dia inteiro" de ontem pode avançar a madrugada.
  const doDia = await listarCompromissos(supabase, user.id, { de: somarDias(d.data, -1), ate: d.data, ativos: true });
  return conflitos(d, doDia ?? []).map((c) => `Você já tem "${c.titulo}" às ${horaFalada(c.hora)}`);
}

// ---------- Criar / editar / remarcar ----------

export type ResultadoSalvar = { ok: true; id: string } | { ok: false; erros: ErrosCompromisso };

export async function salvarCompromisso(
  id: string | null,
  d: DadosCompromisso,
  opcoes: { remarcar?: boolean } = {},
): Promise<ResultadoSalvar> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, erros: { geral: "Sua sessão expirou. Entre de novo." } };
  if (id !== null && !ehUuid(id)) return { ok: false, erros: { geral: "Compromisso inválido." } };
  if (typeof d !== "object" || d === null) return { ok: false, erros: { geral: "Dados inválidos." } };

  const dados: DadosCompromisso = {
    titulo: String(d.titulo ?? "").trim(),
    tipo: String(d.tipo ?? ""),
    data: String(d.data ?? ""),
    hora: String(d.hora ?? ""),
    duracaoMinutos: d.duracaoMinutos ?? null,
    clienteNome: String(d.clienteNome ?? "").trim().slice(0, 200),
    clienteTelefone: soDigitos(String(d.clienteTelefone ?? "")),
    endereco: String(d.endereco ?? "").trim().slice(0, 300),
    orcamentoId: ehUuid(d.orcamentoId) ? d.orcamentoId : null,
    observacoes: String(d.observacoes ?? "").trim().slice(0, 2000),
    lembrete: String(d.lembrete ?? ""),
  };
  const erros = validarCompromisso(dados);
  if (Object.keys(erros).length) return { ok: false, erros };

  const linha = {
    titulo: dados.titulo,
    tipo: dados.tipo,
    data: dados.data,
    hora: dados.hora,
    duracao_minutos: dados.duracaoMinutos,
    cliente_nome: dados.clienteNome,
    cliente_telefone: dados.clienteTelefone,
    endereco: dados.endereco,
    orcamento_id: dados.orcamentoId,
    observacoes: dados.observacoes,
    lembrete: dados.lembrete,
    ...(opcoes.remarcar ? { status: "remarcado" } : {}),
  };

  const r = id
    ? await supabase.from("compromissos").update(linha).eq("id", id).eq("usuario_id", user.id).select("id").single()
    : await supabase.from("compromissos").insert({ ...linha, usuario_id: user.id }).select("id").single();

  if (r.error || !r.data) {
    console.error("Erro ao salvar compromisso:", r.error);
    return { ok: false, erros: { geral: "Não foi possível salvar. Tente novamente em instantes." } };
  }
  atualizarTelas();
  return { ok: true, id: r.data.id };
}

// ---------- Concluir / cancelar ----------

export async function mudarStatus(id: string, novo: "concluido" | "cancelado" | "agendado") {
  if (!ehUuid(id) || !["concluido", "cancelado", "agendado"].includes(novo)) return { ok: false };
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false };
  const { error } = await supabase.from("compromissos").update({ status: novo }).eq("id", id).eq("usuario_id", user.id);
  if (error) {
    console.error("Erro ao mudar status:", error);
    return { ok: false };
  }
  atualizarTelas();
  return { ok: true };
}

// ---------- Lembretes (canal "navegador") ----------

// Lembretes que já devem aparecer. Cada um é "reservado" no banco antes de ser mostrado
// (lembrete_enviado_em), então nunca aparece duas vezes, nem em duas abas/aparelhos.
export async function buscarLembretesParaMostrar(): Promise<AvisoLembrete[]> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return [];
  const agora = new Date();
  const hoje = hojeEmBrasilia(agora);
  const { data, error } = await supabase
    .from("compromissos")
    .select(COLUNAS_COMPROMISSO)
    .eq("usuario_id", user.id)
    .gte("data", hoje)
    .lte("data", somarDias(hoje, 2)) // o maior lembrete é 1 dia antes
    .in("status", ["agendado", "remarcado"])
    .is("lembrete_enviado_em", null);
  if (error || !data) return [];

  const pendentes = lembretesPendentes(data.map((l) => converterCompromisso(l as never)), agora.getTime());
  const avisos: AvisoLembrete[] = [];
  for (const c of pendentes) {
    const { data: reservado } = await supabase
      .from("compromissos")
      .update({ lembrete_enviado_em: agora.toISOString(), lembrete_canal: "navegador" })
      .eq("id", c.id)
      .eq("usuario_id", user.id)
      .is("lembrete_enviado_em", null)
      .select("id");
    if (reservado?.length) avisos.push(montarAviso(c, agora.getTime(), hoje));
  }
  return avisos;
}
