"use server";

import { revalidatePath } from "next/cache";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { VALOR_MAX_CENTAVOS } from "@/lib/orcamento/calculos";
import { PERCENTUAL_MAX } from "@/lib/orcamento/pagamento";
import { ehCategoriaDespesa, ehFormaRecebimento, taxaDaMaquininha, type CategoriaDespesa, type FormaRecebimento } from "@/lib/financeiro/financeiro";
import { createClient } from "@/lib/supabase/server";

export type Resultado = { ok: true; mensagem?: string; id?: string } | { ok: false; mensagem: string };

const SEM_SQL = "Rode o arquivo 008_financeiro.sql no Supabase para liberar o financeiro.";
const ehId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const ehData = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const inteiroEntre = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function atualizar() {
  revalidatePath("/painel/financeiro", "layout");
  revalidatePath("/painel/orcamentos", "layout");
  revalidatePath("/painel");
}

function falha(error: { code?: string; message: string }, padrao: string): Resultado {
  console.error(padrao, error);
  if (error.code === "42P01" || error.code === "PGRST202" || error.code === "PGRST200" || error.code === "42703") return { ok: false, mensagem: SEM_SQL };
  return { ok: false, mensagem: padrao };
}

// ---------- Aprovação: orçamento vira cobrança ----------

export async function aprovarOrcamento(id: string): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Orçamento inválido." };
  const { error } = await supabase.rpc("aprovar_orcamento", { p_id: id, p_hoje: hojeEmBrasilia() });
  if (error) {
    if (error.message.includes("nao_pode_aprovar")) {
      return { ok: false, mensagem: "Só dá para aprovar um orçamento finalizado (botão \"Gerar e enviar\") e ainda não aprovado." };
    }
    return falha(error, "Não foi possível aprovar. Tente novamente.");
  }
  atualizar();
  return { ok: true, mensagem: "Aprovado! As cobranças já estão em Financeiro." };
}

export async function desfazerAprovacao(id: string): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Orçamento inválido." };
  const { error } = await supabase.rpc("desfazer_aprovacao", { p_id: id });
  if (error) {
    if (error.message.includes("tem_pagamentos")) {
      return { ok: false, mensagem: "Este orçamento já tem pagamento registrado. Apague os pagamentos antes de desfazer a aprovação." };
    }
    return falha(error, "Não foi possível desfazer. Tente novamente.");
  }
  atualizar();
  return { ok: true };
}

// ---------- Pagamentos recebidos ----------

export async function registrarPagamento(entrada: {
  recebimentoId: string;
  data: string;
  valorCentavos: number;
  forma: FormaRecebimento;
  observacao: string;
}): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const e = entrada;
  if (typeof e !== "object" || e === null || !ehId(e.recebimentoId)) return { ok: false, mensagem: "Cobrança inválida." };
  if (!ehData(e.data)) return { ok: false, mensagem: "Data inválida." };
  if (!inteiroEntre(e.valorCentavos, 1, VALOR_MAX_CENTAVOS)) return { ok: false, mensagem: "Valor inválido." };
  if (!ehFormaRecebimento(e.forma)) return { ok: false, mensagem: "Forma de pagamento inválida." };
  if (typeof e.observacao !== "string" || e.observacao.length > 300) return { ok: false, mensagem: "Observação longa demais." };

  // A taxa é calculada aqui, com as taxas salvas nos ajustes (o navegador não decide).
  const { data: conf } = await supabase.from("configuracoes_negocio").select("taxa_credito, taxa_debito").eq("usuario_id", user.id).maybeSingle();
  const taxa = taxaDaMaquininha(e.valorCentavos, e.forma, {
    creditoCentesimos: conf?.taxa_credito ?? 0,
    debitoCentesimos: conf?.taxa_debito ?? 0,
  });

  const { data, error } = await supabase
    .from("pagamentos")
    .insert({
      usuario_id: user.id,
      recebimento_id: e.recebimentoId,
      data: e.data,
      valor_centavos: e.valorCentavos,
      taxa_centavos: taxa,
      forma: e.forma,
      observacao: e.observacao.trim(),
    })
    .select("id")
    .single();
  if (error || !data) return falha(error ?? { message: "sem retorno" }, "Não foi possível registrar o pagamento.");
  atualizar();
  return { ok: true, id: data.id, mensagem: "Pagamento registrado!" };
}

export async function excluirPagamento(id: string): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Pagamento inválido." };
  const { error, count } = await supabase.from("pagamentos").delete({ count: "exact" }).eq("id", id).eq("usuario_id", user.id);
  if (error || !count) return falha(error ?? { message: "não encontrado" }, "Não foi possível apagar o pagamento.");
  atualizar();
  return { ok: true };
}

export async function mudarVencimento(recebimentoId: string, vencimento: string | null): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(recebimentoId) || (vencimento !== null && !ehData(vencimento))) return { ok: false, mensagem: "Data inválida." };
  const { error } = await supabase.from("orcamento_recebimentos").update({ vencimento }).eq("id", recebimentoId).eq("usuario_id", user.id);
  if (error) return falha(error, "Não foi possível mudar o vencimento.");
  atualizar();
  return { ok: true };
}

// ---------- Despesas ----------

export type DespesaEntrada = {
  id: string | null; // null = nova
  data: string;
  descricao: string;
  categoria: CategoriaDespesa;
  valorCentavos: number;
  orcamentoId: string | null;
  ajudante: string;
  pago: boolean;
  vencimento: string | null;
  doBolso: boolean;
  reembolsado: boolean;
};

export async function salvarDespesa(d: DespesaEntrada): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (typeof d !== "object" || d === null) return { ok: false, mensagem: "Dados inválidos." };
  if (d.id !== null && !ehId(d.id)) return { ok: false, mensagem: "Despesa inválida." };
  if (!ehData(d.data)) return { ok: false, mensagem: "Data inválida." };
  if (!ehCategoriaDespesa(d.categoria)) return { ok: false, mensagem: "Escolha a categoria." };
  if (!inteiroEntre(d.valorCentavos, 1, VALOR_MAX_CENTAVOS)) return { ok: false, mensagem: "Informe o valor." };
  if (typeof d.descricao !== "string" || d.descricao.length > 200) return { ok: false, mensagem: "Descrição longa demais." };
  if (typeof d.ajudante !== "string" || d.ajudante.length > 80) return { ok: false, mensagem: "Nome do ajudante longo demais." };
  if (d.orcamentoId !== null && !ehId(d.orcamentoId)) return { ok: false, mensagem: "Obra inválida." };
  if (typeof d.pago !== "boolean" || typeof d.doBolso !== "boolean" || typeof d.reembolsado !== "boolean") return { ok: false, mensagem: "Dados inválidos." };
  if (d.vencimento !== null && !ehData(d.vencimento)) return { ok: false, mensagem: "Vencimento inválido." };
  if (d.categoria === "ajudante" && !d.ajudante.trim()) return { ok: false, mensagem: "Informe o nome do ajudante." };

  const linha = {
    usuario_id: user.id,
    data: d.data,
    descricao: d.descricao.trim(),
    categoria: d.categoria,
    valor_centavos: d.valorCentavos,
    orcamento_id: d.categoria === "retirada" ? null : d.orcamentoId,
    ajudante: d.categoria === "ajudante" ? d.ajudante.trim() : "",
    pago: d.pago,
    vencimento: d.pago ? null : d.vencimento,
    do_bolso: d.categoria === "material" ? d.doBolso : false,
    reembolsado: d.categoria === "material" && d.doBolso ? d.reembolsado : false,
  };
  const { error } = d.id
    ? await supabase.from("despesas").update(linha).eq("id", d.id).eq("usuario_id", user.id)
    : await supabase.from("despesas").insert(linha);
  if (error) return falha(error, "Não foi possível salvar a despesa.");
  atualizar();
  return { ok: true, mensagem: d.id ? "Despesa atualizada." : "Despesa registrada!" };
}

export async function marcarDespesa(id: string, campo: "pago" | "reembolsado"): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id) || (campo !== "pago" && campo !== "reembolsado")) return { ok: false, mensagem: "Despesa inválida." };
  // Pagar uma conta a pagar: o dinheiro sai hoje.
  const mudanca = campo === "pago" ? { pago: true, vencimento: null, data: hojeEmBrasilia() } : { reembolsado: true };
  const { error } = await supabase.from("despesas").update(mudanca).eq("id", id).eq("usuario_id", user.id);
  if (error) return falha(error, "Não foi possível atualizar.");
  atualizar();
  return { ok: true };
}

export async function excluirDespesa(id: string): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Despesa inválida." };
  const { error } = await supabase.from("despesas").delete().eq("id", id).eq("usuario_id", user.id);
  if (error) return falha(error, "Não foi possível apagar.");
  atualizar();
  return { ok: true };
}

// ---------- Ajustes ----------

export async function salvarAjustes(a: {
  taxaCreditoCentesimos: number;
  taxaDebitoCentesimos: number;
  reservaCentesimos: number;
  metaMensalCentavos: number | null;
  limiteMeiCentavos: number;
}): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const ok =
    typeof a === "object" && a !== null &&
    inteiroEntre(a.taxaCreditoCentesimos, 0, PERCENTUAL_MAX) &&
    inteiroEntre(a.taxaDebitoCentesimos, 0, PERCENTUAL_MAX) &&
    inteiroEntre(a.reservaCentesimos, 0, PERCENTUAL_MAX) &&
    (a.metaMensalCentavos === null || inteiroEntre(a.metaMensalCentavos, 1, VALOR_MAX_CENTAVOS)) &&
    inteiroEntre(a.limiteMeiCentavos, 1, VALOR_MAX_CENTAVOS * 10);
  if (!ok) return { ok: false, mensagem: "Confira os valores." };
  const { error } = await supabase.from("configuracoes_negocio").upsert(
    {
      usuario_id: user.id,
      taxa_credito: a.taxaCreditoCentesimos,
      taxa_debito: a.taxaDebitoCentesimos,
      reserva_percentual: a.reservaCentesimos,
      meta_mensal_centavos: a.metaMensalCentavos,
      limite_mei_centavos: a.limiteMeiCentavos,
    },
    { onConflict: "usuario_id" },
  );
  if (error) return falha(error, "Não foi possível salvar.");
  atualizar();
  return { ok: true, mensagem: "Ajustes salvos." };
}
