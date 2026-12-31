"use server";

import { revalidatePath } from "next/cache";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { VALOR_MAX_CENTAVOS } from "@/lib/orcamento/calculos";
import { PERCENTUAL_MAX } from "@/lib/orcamento/pagamento";
import { ehCategoriaDespesa, ehFormaRecebimento, taxaDaMaquininha, type CategoriaDespesa, type FormaRecebimento } from "@/lib/financeiro/financeiro";
import {
  BUCKET_NOTAS,
  TAMANHO_MAX_NOTA,
  TIPOS_NOTA,
  caminhoNotaDoUsuario,
  conferirItensNota,
  itensParaBanco,
  precosDaNota,
  type ItemNota,
} from "@/lib/financeiro/notas";
import { createClient } from "@/lib/supabase/server";

export type Resultado = { ok: true; mensagem?: string; id?: string } | { ok: false; mensagem: string };

const SEM_SQL = "Rode o arquivo 008_financeiro.sql no Supabase para liberar o financeiro.";
const SEM_SQL_NOTAS = "Rode o arquivo 013_notas_fiscais.sql no Supabase para liberar as notas fiscais.";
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
  // Notas fiscais (013). Sem isso, a despesa é salva como antes.
  nota?: { loja: string; itens: ItemNota[]; atualizarPrecos: boolean };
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
  if (d.nota !== undefined) {
    if (typeof d.nota !== "object" || d.nota === null || typeof d.nota.atualizarPrecos !== "boolean") return { ok: false, mensagem: "Dados inválidos." };
    if (typeof d.nota.loja !== "string" || d.nota.loja.length > 120) return { ok: false, mensagem: "Nome da loja longo demais." };
    const problema = conferirItensNota(d.nota.itens);
    if (problema) return { ok: false, mensagem: problema };
  }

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
  const salvo = d.id
    ? await supabase.from("despesas").update(linha).eq("id", d.id).eq("usuario_id", user.id).select("id").single()
    : await supabase.from("despesas").insert(linha).select("id").single();
  if (salvo.error || !salvo.data) return falha(salvo.error ?? { message: "sem retorno" }, "Não foi possível salvar a despesa.");
  const id: string = salvo.data.id;

  let aviso: string | undefined;
  if (d.nota) aviso = await salvarDadosDaNota(supabase, user.id, id, d.categoria, d.nota);
  atualizar();
  return { ok: true, id, mensagem: aviso ?? (d.id ? "Despesa atualizada." : "Despesa registrada!") };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Loja, itens da nota e preços de material. A despesa já está salva: um problema aqui vira só um aviso.
async function salvarDadosDaNota(
  supabase: Supabase,
  usuarioId: string,
  despesaId: string,
  categoria: CategoriaDespesa,
  nota: NonNullable<DespesaEntrada["nota"]>,
): Promise<string | undefined> {
  const ehMaterial = categoria === "material";
  const itens = ehMaterial ? nota.itens : [];

  const loja = await supabase.from("despesas").update({ loja: ehMaterial ? nota.loja.trim() : "" }).eq("id", despesaId).eq("usuario_id", usuarioId);
  if (loja.error) {
    console.error("Erro ao salvar a loja:", loja.error.message);
    return nota.loja.trim() || nota.itens.length ? `Despesa salva, mas sem loja e itens. ${SEM_SQL_NOTAS}` : undefined;
  }

  const r = await supabase.rpc("salvar_itens_despesa", { p_despesa: despesaId, p_itens: itensParaBanco(itens) });
  if (r.error) {
    console.error("Erro ao salvar os itens da nota:", r.error.message);
    return "Despesa salva, mas os itens da nota não foram salvos. Tente de novo.";
  }

  if (ehMaterial && nota.atualizarPrecos) {
    const precos = precosDaNota(itens);
    if (precos.length) {
      const agora = new Date().toISOString();
      const p = await supabase.from("precos_materiais").upsert(
        precos.map((x) => ({ usuario_id: usuarioId, material: x.chave, nome: x.nome, unidade: x.unidade, preco_centavos: x.precoCentavos, atualizado_em: agora })),
        { onConflict: "usuario_id,material" },
      );
      if (p.error) {
        console.error("Erro ao atualizar preços de material:", p.error.message);
        return "Despesa salva, mas os seus preços de material não foram atualizados.";
      }
      revalidatePath("/painel/precos");
      return `Despesa salva! ${precos.length} ${precos.length === 1 ? "preço de material atualizado" : "preços de material atualizados"}.`;
    }
  }
  return undefined;
}

// ---------- Nota fiscal (foto ou PDF) ----------

export async function enviarNotaDespesa(formData: FormData): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const id = formData.get("id");
  const arquivo = formData.get("arquivo");
  if (!ehId(id)) return { ok: false, mensagem: "Despesa inválida." };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { ok: false, mensagem: "Escolha a foto ou o PDF da nota." };
  const ext = TIPOS_NOTA[arquivo.type];
  if (!ext) return { ok: false, mensagem: "A nota precisa ser foto (JPG, PNG ou WEBP) ou PDF." };
  if (arquivo.size > TAMANHO_MAX_NOTA) return { ok: false, mensagem: "A nota pode ter no máximo 5 MB." };

  const atual = await supabase.from("despesas").select("nota_arquivo").eq("id", id).eq("usuario_id", user.id).maybeSingle();
  if (atual.error) return falhaNota(atual.error, "Não foi possível enviar a nota.");
  if (!atual.data) return { ok: false, mensagem: "Despesa não encontrada." };

  const caminho = `${user.id}/${id}-${Date.now()}.${ext}`;
  const envio = await supabase.storage.from(BUCKET_NOTAS).upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
  if (envio.error) {
    console.error("Erro ao enviar nota:", envio.error.message);
    return { ok: false, mensagem: "Não foi possível enviar a nota. Tente de novo." };
  }
  const { error } = await supabase.from("despesas").update({ nota_arquivo: caminho }).eq("id", id).eq("usuario_id", user.id);
  if (error) {
    await supabase.storage.from(BUCKET_NOTAS).remove([caminho]);
    return falhaNota(error, "Não foi possível guardar a nota.");
  }
  const antiga: unknown = atual.data.nota_arquivo;
  if (caminhoNotaDoUsuario(antiga, user.id)) await supabase.storage.from(BUCKET_NOTAS).remove([antiga]);
  atualizar();
  return { ok: true, mensagem: "Nota anexada!" };
}

export async function removerNotaDespesa(id: string): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Despesa inválida." };
  const atual = await supabase.from("despesas").select("nota_arquivo").eq("id", id).eq("usuario_id", user.id).maybeSingle();
  if (atual.error) return falhaNota(atual.error, "Não foi possível remover a nota.");
  const { error } = await supabase.from("despesas").update({ nota_arquivo: null }).eq("id", id).eq("usuario_id", user.id);
  if (error) return falhaNota(error, "Não foi possível remover a nota.");
  const antiga: unknown = atual.data?.nota_arquivo;
  if (caminhoNotaDoUsuario(antiga, user.id)) await supabase.storage.from(BUCKET_NOTAS).remove([antiga]);
  atualizar();
  return { ok: true };
}

// Link temporário (10 minutos) para abrir a nota, que fica numa pasta privada.
export async function linkNotaDespesa(id: string): Promise<{ ok: true; url: string } | { ok: false; mensagem: string }> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (!ehId(id)) return { ok: false, mensagem: "Despesa inválida." };
  const { data } = await supabase.from("despesas").select("nota_arquivo").eq("id", id).eq("usuario_id", user.id).maybeSingle();
  const caminho: unknown = data?.nota_arquivo;
  if (!caminhoNotaDoUsuario(caminho, user.id)) return { ok: false, mensagem: "Esta despesa não tem nota anexada." };
  const link = await supabase.storage.from(BUCKET_NOTAS).createSignedUrl(caminho, 600);
  if (link.error || !link.data) {
    console.error("Erro ao gerar link da nota:", link.error?.message);
    return { ok: false, mensagem: "Não foi possível abrir a nota. Tente de novo." };
  }
  return { ok: true, url: link.data.signedUrl };
}

function falhaNota(error: { code?: string; message: string }, padrao: string): Resultado {
  console.error(padrao, error.message);
  if (error.code === "42703" || error.code === "PGRST204") return { ok: false, mensagem: SEM_SQL_NOTAS };
  return { ok: false, mensagem: padrao };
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
  // Arquivo da nota (se o 013 já rodou): apaga junto com a despesa.
  const nota = await supabase.from("despesas").select("nota_arquivo").eq("id", id).eq("usuario_id", user.id).maybeSingle();
  const { error } = await supabase.from("despesas").delete().eq("id", id).eq("usuario_id", user.id);
  if (error) return falha(error, "Não foi possível apagar.");
  const arquivo: unknown = nota.error ? null : nota.data?.nota_arquivo;
  if (caminhoNotaDoUsuario(arquivo, user.id)) await supabase.storage.from(BUCKET_NOTAS).remove([arquivo]);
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
