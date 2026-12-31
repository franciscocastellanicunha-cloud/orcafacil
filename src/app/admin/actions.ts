"use server";

import { revalidatePath } from "next/cache";
import { ErroAsaas, removerAssinaturaAsaas } from "@/lib/assinatura/asaas";
import { documentoValido, emailValido, limparDocumento } from "@/lib/formatos";
import { FORNECEDOR_VAZIO, camposDesconhecidos, camposDoDocumento, ehTipoDocumento, type Fornecedor, type TipoDocumentoLegal } from "@/lib/legal/documento";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { adminOuNulo } from "./guarda";

export type Resultado = { ok: true; mensagem: string } | { ok: false; mensagem: string };

const SEM_PERMISSAO: Resultado = { ok: false, mensagem: "Sem permissão." };
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// ---------- Fornecedor ----------

export async function salvarFornecedor(f: Fornecedor): Promise<Resultado> {
  const ctx = await adminOuNulo();
  if (!ctx) return SEM_PERMISSAO;
  if (typeof f !== "object" || f === null) return { ok: false, mensagem: "Dados inválidos." };

  const tipoPessoa = f.tipoPessoa === "juridica" ? "juridica" : "fisica";
  const tipoDoc = tipoPessoa === "fisica" ? "cpf" : "cnpj";
  const documento = typeof f.documento === "string" && f.documento.trim() ? limparDocumento(tipoDoc, f.documento) : "";
  if (documento && !documentoValido(tipoDoc, documento)) {
    return { ok: false, mensagem: tipoDoc === "cpf" ? "CPF inválido. Confira os números." : "CNPJ inválido. Confira os números." };
  }
  const email = texto(f.email, 200);
  if (email && !emailValido(email)) return { ok: false, mensagem: "E-mail inválido." };
  const nomeFantasia = texto(f.nomeFantasia, 100) || FORNECEDOR_VAZIO.nomeFantasia;

  const { error } = await ctx.supabase
    .from("fornecedor")
    .update({
      tipo_pessoa: tipoPessoa,
      nome_empresarial: texto(f.nomeEmpresarial, 200),
      nome_fantasia: nomeFantasia,
      documento,
      endereco: texto(f.endereco, 300),
      email,
      telefone: texto(f.telefone, 30),
      responsavel: texto(f.responsavel, 200),
      encarregado: texto(f.encarregado, 200),
    })
    .eq("id", true);
  if (error) {
    console.error("Erro ao salvar fornecedor:", error.message);
    return { ok: false, mensagem: "Não foi possível salvar." };
  }
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Dados do fornecedor salvos. Os documentos já mostram as informações novas." };
}

// ---------- Documentos ----------

export async function publicarDocumento(d: {
  tipo: TipoDocumentoLegal;
  titulo: string;
  conteudo: string;
  resumo: string;
  exigeNovoAceite: boolean;
}): Promise<Resultado> {
  const ctx = await adminOuNulo();
  if (!ctx) return SEM_PERMISSAO;
  if (typeof d !== "object" || d === null || !ehTipoDocumento(d.tipo)) return { ok: false, mensagem: "Documento inválido." };
  const titulo = texto(d.titulo, 120);
  const conteudo = typeof d.conteudo === "string" ? d.conteudo.replace(/\r\n?/g, "\n").trim() : "";
  const resumo = texto(d.resumo, 1000);
  if (!titulo) return { ok: false, mensagem: "Informe o título." };
  if (conteudo.length < 50) return { ok: false, mensagem: "O texto está curto demais." };
  if (conteudo.length > 100000) return { ok: false, mensagem: "O texto passou do limite de 100 mil letras." };
  if (!resumo) return { ok: false, mensagem: "Escreva um resumo do que mudou (aparece para os usuários)." };

  const desconhecidos = camposDesconhecidos(conteudo, camposDoDocumento(FORNECEDOR_VAZIO, { preco: "", limiteGratis: 0, toleranciaDias: 0 }));
  if (desconhecidos.length) return { ok: false, mensagem: `Campo desconhecido no texto: {{${desconhecidos.join("}}, {{")}}}. Confira a escrita.` };

  const { data, error } = await ctx.supabase.rpc("publicar_documento", {
    p_tipo: d.tipo,
    p_titulo: titulo,
    p_conteudo: conteudo,
    p_resumo: resumo,
    p_exige_novo_aceite: d.exigeNovoAceite === true,
  });
  if (error) {
    console.error("Erro ao publicar documento:", error.message);
    return { ok: false, mensagem: "Não foi possível publicar." };
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    mensagem: `Versão ${data} publicada.${d.exigeNovoAceite && d.tipo !== "cancelamento" ? " Todos os usuários vão aceitar de novo no próximo acesso." : ""}`,
  };
}

// ---------- Pedidos ----------

export async function responderPedido(id: string, situacao: "concluida" | "recusada", resposta: string): Promise<Resultado> {
  const ctx = await adminOuNulo();
  if (!ctx) return SEM_PERMISSAO;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensagem: "Pedido inválido." };
  if (situacao !== "concluida" && situacao !== "recusada") return { ok: false, mensagem: "Escolha concluir ou recusar." };
  const r = texto(resposta, 1000);
  if (!r) return { ok: false, mensagem: "Escreva a resposta para o usuário." };

  const { error } = await ctx.supabase.rpc("responder_solicitacao", { p_id: id, p_situacao: situacao, p_resposta: r });
  if (error) {
    console.error("Erro ao responder pedido:", error.message);
    return { ok: false, mensagem: error.message.includes("nao_encontrada") ? "Este pedido já foi respondido." : "Não foi possível responder." };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, mensagem: "Resposta registrada. O usuário vê no app." };
}

// Reembolso do plano anual feito no Asaas: encerra hoje o acesso ilimitado de quem pediu
// (e desliga a renovação no Asaas, se ainda estiver ligada). Fica no registro administrativo.
export async function encerrarAcessoDoPedido(id: string): Promise<Resultado> {
  const ctx = await adminOuNulo();
  if (!ctx) return SEM_PERMISSAO;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensagem: "Pedido inválido." };

  const { data: pedido } = await ctx.supabase.from("solicitacoes").select("usuario_id, tipo, situacao").eq("id", id).maybeSingle();
  if (!pedido || pedido.tipo !== "reembolso" || pedido.situacao !== "aberta" || !pedido.usuario_id) {
    return { ok: false, mensagem: "Este pedido não é um reembolso em aberto." };
  }
  const usuarioId = pedido.usuario_id as string;

  const { data: ass } = await ctx.supabase.from("assinaturas").select("asaas_assinatura_id, cancelada_em").eq("usuario_id", usuarioId).maybeSingle();
  if (ass?.asaas_assinatura_id && !ass.cancelada_em) {
    try {
      await removerAssinaturaAsaas(ass.asaas_assinatura_id);
    } catch (e) {
      if (!(e instanceof ErroAsaas && e.status === 404)) {
        return { ok: false, mensagem: "Não consegui desligar a renovação no Asaas. Nada foi alterado. Tente de novo." };
      }
    }
  }

  const { data: ate, error } = await ctx.supabase.rpc("encerrar_acesso_reembolso", { p_usuario: usuarioId, p_detalhe: `Pedido ${id}` });
  if (error) {
    console.error("Erro ao encerrar acesso:", error.message);
    return { ok: false, mensagem: error.message.includes("sem_assinatura") ? "Este usuário não tem assinatura." : "Não foi possível encerrar (rodou o 011_plano_anual.sql?)." };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, mensagem: `Acesso ilimitado encerrado em ${String(ate).split("-").reverse().join("/")}. Agora conclua o pedido.` };
}

// Excluir a conta de quem pediu (LGPD). Definitivo: apaga login, perfil, orçamentos, agenda,
// financeiro e arquivos. Ficam (sem vínculo) o resumo dos pagamentos, os aceites e o pedido.
export async function excluirContaDoPedido(id: string, confirmacao: string): Promise<Resultado> {
  const ctx = await adminOuNulo();
  if (!ctx) return SEM_PERMISSAO;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensagem: "Pedido inválido." };
  if (confirmacao !== "EXCLUIR") return { ok: false, mensagem: 'Digite EXCLUIR para confirmar.' };

  const { data: pedido } = await ctx.supabase.from("solicitacoes").select("usuario_id, tipo, situacao").eq("id", id).maybeSingle();
  if (!pedido || pedido.tipo !== "exclusao_dados" || pedido.situacao !== "aberta" || !pedido.usuario_id) {
    return { ok: false, mensagem: "Este pedido não é uma exclusão em aberto." };
  }
  const usuarioId = pedido.usuario_id as string;
  if (usuarioId === ctx.user.id) return { ok: false, mensagem: "Você não pode excluir a sua própria conta por aqui." };

  // Assinatura ainda renovando: precisa cancelar no Asaas antes (senão o Asaas continuaria cobrando).
  const { data: ass } = await ctx.supabase.from("assinaturas").select("asaas_assinatura_id, cancelada_em").eq("usuario_id", usuarioId).maybeSingle();
  if (ass?.asaas_assinatura_id && !ass.cancelada_em) {
    return { ok: false, mensagem: "Este usuário tem assinatura ativa. Peça para cancelar em Minha assinatura (ou cancele no painel do Asaas) antes de excluir." };
  }

  let admin;
  try {
    admin = supabaseAdmin();
  } catch (e) {
    return { ok: false, mensagem: e instanceof Error ? e.message : "Falta a chave secreta do Supabase." };
  }

  // Arquivos do usuário (logo, apresentação e notas fiscais), que ficam fora do banco.
  for (const pasta of ["logos", "apresentacoes", "notas"]) {
    for (let volta = 0; volta < 100; volta++) {
      const { data: arquivos } = await admin.storage.from(pasta).list(usuarioId, { limit: 100 });
      const caminhos = (arquivos ?? []).map((a) => `${usuarioId}/${a.name}`);
      if (!caminhos.length) break;
      const { error: erroRemocao } = await admin.storage.from(pasta).remove(caminhos);
      if (erroRemocao) break;
    }
  }

  const { error } = await admin.auth.admin.deleteUser(usuarioId);
  if (error) {
    console.error("Erro ao excluir conta:", error.message);
    return { ok: false, mensagem: "Não foi possível excluir a conta. Nada foi apagado do login." };
  }

  await ctx.supabase.rpc("responder_solicitacao", {
    p_id: id,
    p_situacao: "concluida",
    p_resposta: "Conta e dados excluídos.",
  });
  revalidatePath("/admin", "layout");
  return { ok: true, mensagem: "Conta excluída e pedido concluído." };
}
