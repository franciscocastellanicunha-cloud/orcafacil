"use server";

import { revalidatePath } from "next/cache";
import { ehTipoSolicitacao, type TipoSolicitacao } from "@/lib/legal/solicitacoes";
import { createClient } from "@/lib/supabase/server";

export type ResultadoPedido = { ok: true; mensagem: string } | { ok: false; mensagem: string };

// Abre um pedido (reembolso ou dados pessoais). Se já houver um do mesmo tipo em análise, não duplica.
export async function abrirSolicitacao(tipo: TipoSolicitacao, mensagem: string): Promise<ResultadoPedido> {
  if (!ehTipoSolicitacao(tipo)) return { ok: false, mensagem: "Pedido inválido." };
  if (typeof mensagem !== "string" || mensagem.length > 1000) return { ok: false, mensagem: "Mensagem longa demais (máximo 1.000 letras)." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { data: aberto, error: erroBusca } = await supabase
    .from("solicitacoes")
    .select("id")
    .eq("usuario_id", user.id)
    .eq("tipo", tipo)
    .eq("situacao", "aberta")
    .limit(1);
  if (erroBusca) return { ok: false, mensagem: "Pedidos indisponíveis: rode o SQL 010_legal.sql no Supabase." };
  if (aberto?.length) return { ok: true, mensagem: "Você já tem um pedido desse tipo em análise. Responderemos em breve." };

  // Reembolso só faz sentido para quem já pagou alguma mensalidade.
  if (tipo === "reembolso") {
    const { count } = await supabase
      .from("assinatura_cobrancas")
      .select("asaas_id", { count: "exact", head: true })
      .eq("usuario_id", user.id)
      .eq("situacao", "paga");
    if (!count) return { ok: false, mensagem: "Não encontramos pagamento confirmado para reembolsar." };
  }

  const { error } = await supabase.from("solicitacoes").insert({ usuario_id: user.id, tipo, mensagem: mensagem.trim() });
  if (error) {
    console.error("Erro ao abrir pedido:", error.message);
    return { ok: false, mensagem: "Não foi possível registrar o pedido. Tente de novo em instantes." };
  }
  revalidatePath("/painel/meus-dados");
  revalidatePath("/painel/assinatura", "layout");
  return { ok: true, mensagem: "Pedido registrado! Você acompanha a resposta aqui no app." };
}
