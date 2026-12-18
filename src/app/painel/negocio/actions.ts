"use server";

import { revalidatePath } from "next/cache";
import {
  BUCKET_APRESENTACOES,
  MAX_PAGINAS_APRESENTACAO,
  buscarConfiguracoes,
  ehCor,
  linksApresentacao,
  validarDadosPagamento,
  type DadosPagamento,
  type ErrosPagamento,
  type OpcoesPdf,
} from "@/lib/negocio/configuracoes";
import { createClient } from "@/lib/supabase/server";

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const SEM_SQL = "Rode o arquivo 007_finalizar_orcamento.sql no Supabase para liberar esta parte.";

function atualizarTelas() {
  revalidatePath("/painel/negocio", "layout");
  revalidatePath("/painel/orcamentos", "layout");
}

// ---------- Dados de pagamento ----------

export async function salvarDadosPagamento(
  entrada: DadosPagamento,
): Promise<{ ok: true; dados: DadosPagamento } | { ok: false; mensagem: string; erros?: ErrosPagamento }> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (typeof entrada !== "object" || entrada === null) return { ok: false, mensagem: "Dados inválidos." };

  const { dados, erros } = validarDadosPagamento(entrada);
  if (Object.keys(erros).length) return { ok: false, mensagem: "Confira os campos destacados.", erros };

  const { error } = await supabase.from("configuracoes_negocio").upsert(
    {
      usuario_id: user.id,
      pix_favorecido: dados.favorecido,
      pix_tipo: dados.pixTipo,
      pix_chave: dados.pixChave,
      banco: dados.banco,
      agencia: dados.agencia,
      conta: dados.conta,
      conta_tipo: dados.contaTipo,
      observacao_pagamento: dados.observacao,
    },
    { onConflict: "usuario_id" },
  );
  if (error) {
    console.error("Erro ao salvar dados de pagamento:", error);
    return { ok: false, mensagem: error.code === "42P01" ? SEM_SQL : "Não foi possível salvar. Tente novamente." };
  }
  atualizarTelas();
  return { ok: true, dados };
}

// ---------- Padrões do orçamento e do PDF ----------

export type Padroes = { validadeDias: number; incluirDadosPagamento: boolean; pdf: OpcoesPdf };

export async function salvarPadroes(p: Padroes): Promise<{ ok: boolean; mensagem: string }> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const ok =
    typeof p === "object" && p !== null &&
    Number.isInteger(p.validadeDias) && p.validadeDias >= 1 && p.validadeDias <= 365 &&
    typeof p.incluirDadosPagamento === "boolean" &&
    typeof p.pdf === "object" && p.pdf !== null &&
    typeof p.pdf.incluirManual === "boolean" &&
    typeof p.pdf.incluirApresentacao === "boolean" &&
    typeof p.pdf.incluirAssinatura === "boolean" &&
    (p.pdf.posicaoApresentacao === "antes" || p.pdf.posicaoApresentacao === "depois") &&
    ehCor(p.pdf.corDestaque);
  if (!ok) return { ok: false, mensagem: "Dados inválidos." };

  const { error } = await supabase.from("configuracoes_negocio").upsert(
    {
      usuario_id: user.id,
      validade_dias: p.validadeDias,
      incluir_dados_pagamento: p.incluirDadosPagamento,
      incluir_manual: p.pdf.incluirManual,
      incluir_apresentacao: p.pdf.incluirApresentacao,
      apresentacao_posicao: p.pdf.posicaoApresentacao,
      incluir_assinatura: p.pdf.incluirAssinatura,
      cor_destaque: p.pdf.corDestaque.toLowerCase(),
    },
    { onConflict: "usuario_id" },
  );
  if (error) {
    console.error("Erro ao salvar padrões:", error);
    return { ok: false, mensagem: error.code === "42P01" ? SEM_SQL : "Não foi possível salvar. Tente novamente." };
  }
  atualizarTelas();
  return { ok: true, mensagem: "Padrões salvos." };
}

// ---------- Apresentação da empresa (imagens, até 5 páginas) ----------

const TIPOS_IMAGEM: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg" };
const TAMANHO_MAX = 5 * 1024 * 1024; // 5 MB

export type ResultadoApresentacao =
  | { ok: true; paginas: { caminho: string; url: string }[] }
  | { ok: false; mensagem: string };

export async function enviarApresentacao(formData: FormData): Promise<ResultadoApresentacao> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { ok: false, mensagem: "Escolha uma imagem." };
  if (!TIPOS_IMAGEM[arquivo.type]) {
    return { ok: false, mensagem: "Por enquanto a apresentação precisa ser imagem (PNG ou JPG). Envie cada página como uma imagem." };
  }
  if (arquivo.size > TAMANHO_MAX) return { ok: false, mensagem: "Cada imagem pode ter no máximo 5 MB." };

  const config = await buscarConfiguracoes(supabase, user.id);
  if (!config.disponivel) return { ok: false, mensagem: SEM_SQL };
  if (config.apresentacaoArquivos.length >= MAX_PAGINAS_APRESENTACAO) {
    return { ok: false, mensagem: `A apresentação pode ter até ${MAX_PAGINAS_APRESENTACAO} páginas. Apague uma para enviar outra.` };
  }

  const caminho = `${user.id}/pagina-${Date.now()}.${TIPOS_IMAGEM[arquivo.type]}`;
  const envio = await supabase.storage
    .from(BUCKET_APRESENTACOES)
    .upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
  if (envio.error) {
    console.error("Erro ao enviar apresentação:", envio.error);
    return { ok: false, mensagem: "Não foi possível enviar a imagem. Tente de novo." };
  }

  const arquivos = [...config.apresentacaoArquivos, caminho];
  const { error } = await supabase
    .from("configuracoes_negocio")
    .upsert({ usuario_id: user.id, apresentacao_arquivos: arquivos }, { onConflict: "usuario_id" });
  if (error) {
    console.error("Erro ao guardar apresentação:", error);
    await supabase.storage.from(BUCKET_APRESENTACOES).remove([caminho]);
    return { ok: false, mensagem: "Não foi possível guardar a imagem. Tente de novo." };
  }
  atualizarTelas();
  return { ok: true, paginas: await linksApresentacao(supabase, arquivos) };
}

export async function removerApresentacao(caminho: string): Promise<ResultadoApresentacao> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const config = await buscarConfiguracoes(supabase, user.id);
  if (typeof caminho !== "string" || !config.apresentacaoArquivos.includes(caminho)) {
    return { ok: false, mensagem: "Página não encontrada." };
  }
  const arquivos = config.apresentacaoArquivos.filter((c) => c !== caminho);
  const { error } = await supabase
    .from("configuracoes_negocio")
    .update({ apresentacao_arquivos: arquivos })
    .eq("usuario_id", user.id);
  if (error) {
    console.error("Erro ao remover página da apresentação:", error);
    return { ok: false, mensagem: "Não foi possível apagar. Tente de novo." };
  }
  const remocao = await supabase.storage.from(BUCKET_APRESENTACOES).remove([caminho]);
  if (remocao.error) console.error("Erro ao apagar arquivo da apresentação:", remocao.error);
  atualizarTelas();
  return { ok: true, paginas: await linksApresentacao(supabase, arquivos) };
}
