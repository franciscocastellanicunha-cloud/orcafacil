"use server";

import { revalidatePath } from "next/cache";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import {
  ErroAsaas,
  buscarAssinaturaAsaas,
  criarAssinaturaAsaas,
  criarClienteAsaas,
  removerAssinaturaAsaas,
  type FormaAsaas,
} from "@/lib/assinatura/asaas";
import { esconderDocumento } from "@/lib/assinatura/historico";
import { conferirPagador, type DadosPagador, type ErrosPagador } from "@/lib/assinatura/pagador";
import { ACEITA_CARTAO, PERIODOS, ehPeriodo, situacaoDoPlano, type LinhaAssinatura, type Periodo } from "@/lib/assinatura/plano";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type LinhaCompleta = LinhaAssinatura & { asaas_cliente_id: string | null };

async function usuarioEAssinatura() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("assinaturas")
    .select("gratis_usados, forma, pago_ate, cancelada_em, asaas_assinatura_id, asaas_cliente_id")
    .eq("usuario_id", user.id)
    .maybeSingle();
  if (error) return { user, linha: null, semSql: true as const };
  return { user, linha: (data as LinhaCompleta | null) ?? null, semSql: false as const };
}

export type ResultadoAssinar =
  | { ok: true; destino: "/painel/assinatura/aguardando" | "/painel/assinatura" }
  | { ok: false; mensagem: string; erros?: ErrosPagador };

// Período atual da assinatura (011_plano_anual.sql). Sem o 011, todo mundo é mensal.
async function periodoAtual(usuarioId: string): Promise<{ periodo: Periodo; tem011: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assinaturas").select("periodo").eq("usuario_id", usuarioId).maybeSingle();
  if (error) return { periodo: "mensal", tem011: false };
  return { periodo: ehPeriodo(data?.periodo) ? data.periodo : "mensal", tem011: true };
}

// Assinar: cria (ou reaproveita) o cliente e a assinatura (mensal ou anual) no Asaas.
// O VALOR é definido aqui no servidor (R$ 39,99 por mês ou R$ 431,89 por ano); o navegador só escolhe
// o período e cartão ou Pix.
// O acesso NÃO é liberado aqui: só quando o aviso de pagamento do Asaas chegar (webhook).
export async function assinar(d: DadosPagador & { forma: "cartao" | "pix"; periodo: Periodo }): Promise<ResultadoAssinar> {
  if (d.forma !== "cartao" && d.forma !== "pix") return { ok: false, mensagem: "Escolha cartão ou Pix." };
  // Enquanto o cartão estiver desligado (ACEITA_CARTAO em plano.ts), o servidor recusa mesmo que alguém force pelo navegador.
  if (d.forma === "cartao" && !ACEITA_CARTAO) return { ok: false, mensagem: "No momento, a assinatura é paga só por Pix." };
  if (!ehPeriodo(d.periodo)) return { ok: false, mensagem: "Escolha o plano mensal ou anual." };
  const { erros, documentoLimpo } = conferirPagador(d);
  if (Object.keys(erros).length) return { ok: false, mensagem: "Confira os campos destacados.", erros };

  const ctx = await usuarioEAssinatura();
  if (!ctx) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  if (ctx.semSql) return { ok: false, mensagem: "Assinatura indisponível: rode o SQL 009_assinatura.sql no Supabase." };
  const { user, linha } = ctx;

  const atualPeriodo = await periodoAtual(user.id);
  if (d.periodo === "anual" && !atualPeriodo.tem011) {
    return { ok: false, mensagem: "Plano anual indisponível: rode o SQL 011_plano_anual.sql no Supabase." };
  }

  const hoje = hojeEmBrasilia();
  const plano = situacaoDoPlano(linha, hoje);
  const formaAsaas: FormaAsaas = d.forma === "cartao" ? "CREDIT_CARD" : "PIX";

  try {
    // Já tem assinatura que renova: não cria outra.
    if (linha?.asaas_assinatura_id && !linha.cancelada_em) {
      const atual = await buscarAssinaturaAsaas(linha.asaas_assinatura_id).catch(() => null);
      const ativa = atual && !atual.deleted && atual.status === "ACTIVE";
      const mesmoPeriodo = atualPeriodo.periodo === d.periodo;
      if (ativa && atual.billingType === formaAsaas && mesmoPeriodo) {
        // Mesma forma: reaproveita (em dia = vai para Minha assinatura; senão, para pagar a cobrança aberta).
        return { ok: true, destino: plano.emDia ? "/painel/assinatura" : "/painel/assinatura/aguardando" };
      }
      if (ativa && plano.emDia && mesmoPeriodo) {
        return { ok: false, mensagem: "Você já é assinante. Para trocar a forma de pagamento, cancele e assine de novo no fim do período." };
      }
      // Troca de período (mensal ↔ anual) ou forma diferente sem nada pago em aberto:
      // a antiga é removida no Asaas (o que já foi pago continua valendo) e a nova
      // só cobra quando o período pago acabar (veja primeiroVencimento abaixo).
      if (ativa) await removerAssinaturaAsaas(linha.asaas_assinatura_id);
    }

    const clienteId =
      linha?.asaas_cliente_id ??
      (await criarClienteAsaas({ nome: d.nome.trim(), cpfCnpj: documentoLimpo, email: d.email.trim(), usuarioId: user.id }));

    // Cancelou mas ainda tem dias pagos: a nova assinatura só cobra quando o período pago acabar.
    const primeiroVencimento = linha?.pago_ate && linha.pago_ate > hoje ? linha.pago_ate : hoje;

    const assinaturaId = await criarAssinaturaAsaas({
      clienteId,
      forma: formaAsaas,
      valorCentavos: PERIODOS[d.periodo].centavos,
      primeiroVencimento,
      usuarioId: user.id,
      periodo: d.periodo,
    });

    const { error } = await supabaseAdmin().rpc("registrar_assinatura_asaas", {
      p_usuario: user.id,
      p_cliente_id: clienteId,
      p_assinatura_id: assinaturaId,
      p_forma: d.forma,
      ...(atualPeriodo.tem011 ? { p_periodo: d.periodo } : {}),
    });
    if (error) {
      console.error("Erro ao registrar assinatura:", error.message);
      return { ok: false, mensagem: "O pagamento foi criado, mas não consegui salvar no app. Tente de novo em instantes." };
    }

    // Quem pagou, para o comprovante: o documento já vai com parte escondida (o completo fica só no Asaas).
    const pagador = await supabaseAdmin().rpc("registrar_pagador", {
      p_usuario: user.id,
      p_nome: d.nome.trim(),
      p_documento: esconderDocumento(documentoLimpo),
    });
    if (pagador.error) console.error("Erro ao gravar pagador (rode o 010_legal.sql):", pagador.error.message);

    revalidatePath("/painel", "layout");
    return { ok: true, destino: primeiroVencimento === hoje ? "/painel/assinatura/aguardando" : "/painel/assinatura" };
  } catch (e) {
    if (e instanceof ErroAsaas) {
      // As mensagens do Asaas vêm em português (ex.: "O CPF/CNPJ informado é inválido.").
      return { ok: false, mensagem: e.status === 0 || e.status === 401 ? "Pagamento indisponível no momento (configuração do Asaas)." : e.message };
    }
    console.error("Erro ao assinar:", e instanceof Error ? e.message : e);
    return { ok: false, mensagem: "Não foi possível falar com o Asaas. Tente de novo em instantes." };
  }
}

export type ResultadoCancelar = { ok: boolean; mensagem: string; registradoEm?: string; acessoAte?: string | null };

// Guarda o pedido de cancelamento (data, hora e resultado). Só o servidor grava; se o 010 não rodou, segue sem.
async function registrarCancelamento(usuarioId: string, resultado: "cancelada" | "falhou" | "ja_cancelada", detalhe: string, acessoAte: string | null, assinaturaId: string | null) {
  try {
    const { data, error } = await supabaseAdmin()
      .from("cancelamentos")
      .insert({ usuario_id: usuarioId, resultado, detalhe: detalhe.slice(0, 300), acesso_ate: acessoAte, asaas_assinatura_id: assinaturaId })
      .select("solicitado_em")
      .single();
    if (error) throw new Error(error.message);
    return data.solicitado_em as string;
  } catch (e) {
    console.error("Erro ao registrar cancelamento:", e instanceof Error ? e.message : e);
    return new Date().toISOString();
  }
}

// Cancelar: o Asaas para as próximas cobranças (e apaga as mensalidades ainda não pagas);
// o acesso continua até o fim do período pago. Cada pedido fica registrado.
export async function cancelarAssinatura(): Promise<ResultadoCancelar> {
  const ctx = await usuarioEAssinatura();
  if (!ctx) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const { user, linha } = ctx;
  const hoje = hojeEmBrasilia();
  const acessoAte = linha?.pago_ate && linha.pago_ate >= hoje ? linha.pago_ate : null;

  if (!linha?.asaas_assinatura_id || linha.cancelada_em) {
    const registradoEm = await registrarCancelamento(user.id, "ja_cancelada", "Não havia assinatura ativa.", acessoAte, linha?.asaas_assinatura_id ?? null);
    return { ok: false, mensagem: "Não há assinatura ativa para cancelar.", registradoEm };
  }

  try {
    await removerAssinaturaAsaas(linha.asaas_assinatura_id);
  } catch (e) {
    // 404 = já não existe no Asaas: segue e marca como cancelada aqui.
    if (!(e instanceof ErroAsaas && e.status === 404)) {
      const registradoEm = await registrarCancelamento(
        user.id,
        "falhou",
        e instanceof ErroAsaas ? `Asaas respondeu ${e.status}` : "Sem resposta do Asaas",
        acessoAte,
        linha.asaas_assinatura_id,
      );
      return { ok: false, mensagem: "Não foi possível cancelar agora. Nada foi alterado. Tente de novo em instantes.", registradoEm };
    }
  }

  const { error } = await supabaseAdmin().rpc("marcar_assinatura_cancelada", { p_usuario: user.id });
  if (error) console.error("Erro ao marcar cancelamento:", error.message); // o aviso do Asaas marca depois

  const registradoEm = await registrarCancelamento(user.id, "cancelada", "Renovação automática desligada no Asaas.", acessoAte, linha.asaas_assinatura_id);
  revalidatePath("/painel", "layout");
  return { ok: true, mensagem: "Assinatura cancelada. Nenhuma nova cobrança será feita.", registradoEm, acessoAte };
}
