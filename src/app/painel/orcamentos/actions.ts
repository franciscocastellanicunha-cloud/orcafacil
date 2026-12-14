"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { soDigitos } from "@/lib/formatos";
import { QUANTIDADE_MAX_MIL, VALOR_MAX_CENTAVOS, type ModoExibicao } from "@/lib/orcamento/calculos";
import { PONTOS_DE_PARTIDA } from "@/lib/orcamento/pontos-de-partida";
import { semErros, validarOrcamento, type ResultadoValidacao, type StatusOrcamento } from "@/lib/orcamento/regras";
import { ehUnidade, type ValorUnidade } from "@/lib/orcamento/unidades";
import { createClient } from "@/lib/supabase/server";

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// ---------- Criar (a partir da tela de ponto de partida) ----------

export async function criarOrcamento(formData: FormData) {
  const { supabase, user } = await usuarioLogado();
  if (!user) redirect("/login");

  const escolha = PONTOS_DE_PARTIDA.find((p) => p.id === formData.get("ponto"));
  const { data, error } = await supabase
    .from("orcamentos")
    .insert({
      usuario_id: user.id,
      modo_exibicao: escolha?.modo ?? "detalhado",
      unidade_padrao: escolha?.unidadePadrao ?? "unidade",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("Erro ao criar orçamento:", error);
    redirect("/painel/orcamentos/novo?erro=1");
  }

  revalidatePath("/painel/orcamentos");
  redirect(`/painel/orcamentos/${data.id}`);
}

// ---------- Salvar (editor) ----------

export type DadosParaSalvar = {
  clienteNome: string;
  clienteTelefone: string;
  data: string;
  status: StatusOrcamento;
  modo: ModoExibicao;
  valorFechadoCentavos: number | null;
  unidadePadrao: ValorUnidade | null;
  itens: { descricao: string; quantidadeMil: number; unidade: string; valorUnitarioCentavos: number | null }[];
};

export type ResultadoSalvar =
  | { ok: true; mensagem: string }
  | { ok: false; mensagem: string; validacao?: ResultadoValidacao };

const inteiroEntre = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

// Os dados vêm do navegador: confere tipo e limite de tudo antes de usar.
function conferir(d: DadosParaSalvar): string | null {
  if (typeof d !== "object" || d === null || !Array.isArray(d.itens)) return "Dados inválidos.";
  if (typeof d.clienteNome !== "string" || d.clienteNome.length > 200) return "Nome do cliente inválido.";
  if (typeof d.clienteTelefone !== "string" || soDigitos(d.clienteTelefone).length > 13) return "Telefone inválido.";
  if (typeof d.data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.data) || isNaN(Date.parse(d.data))) return "Data inválida.";
  if (d.status !== "rascunho" && d.status !== "final") return "Situação inválida.";
  if (d.modo !== "detalhado" && d.modo !== "valor_fechado") return "Modo de exibição inválido.";
  if (d.valorFechadoCentavos !== null && !inteiroEntre(d.valorFechadoCentavos, 1, VALOR_MAX_CENTAVOS)) {
    return "Valor fechado inválido.";
  }
  if (d.unidadePadrao !== null && !ehUnidade(d.unidadePadrao)) return "Unidade padrão inválida.";
  if (d.itens.length > 300) return "Itens demais neste orçamento.";
  for (const i of d.itens) {
    if (typeof i !== "object" || i === null) return "Item inválido.";
    if (typeof i.descricao !== "string" || i.descricao.length > 500) return "Descrição de item inválida.";
    if (!inteiroEntre(i.quantidadeMil, 1, QUANTIDADE_MAX_MIL)) return "Quantidade de item inválida.";
    if (i.valorUnitarioCentavos !== null && !inteiroEntre(i.valorUnitarioCentavos, 0, VALOR_MAX_CENTAVOS)) {
      return "Valor de item inválido.";
    }
  }
  return null;
}

export async function salvarOrcamento(id: string, d: DadosParaSalvar): Promise<ResultadoSalvar> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo para salvar." };

  const problema = conferir(d);
  if (problema) return { ok: false, mensagem: problema };

  const validacao = validarOrcamento({
    clienteNome: d.clienteNome,
    status: d.status,
    modo: d.modo,
    valorFechadoCentavos: d.valorFechadoCentavos,
    itens: d.itens,
  });
  if (!semErros(validacao)) {
    return { ok: false, mensagem: "Confira os pontos destacados.", validacao };
  }

  const { error } = await supabase.rpc("salvar_orcamento", {
    p_id: id,
    p_orcamento: {
      cliente_nome: d.clienteNome.trim(),
      cliente_telefone: soDigitos(d.clienteTelefone),
      data: d.data,
      status: d.status,
      modo_exibicao: d.modo,
      valor_fechado_centavos: d.valorFechadoCentavos,
      unidade_padrao: d.unidadePadrao,
    },
    p_itens: d.itens.map((i, ordem) => ({
      ordem,
      descricao: i.descricao.trim(),
      quantidade: (i.quantidadeMil / 1000).toFixed(3), // texto exato, sem float no banco
      unidade: i.unidade,
      valor_unitario_centavos: i.valorUnitarioCentavos,
    })),
  });

  if (error) {
    console.error("Erro ao salvar orçamento:", error);
    if (error.message.includes("orcamento_nao_encontrado")) {
      return { ok: false, mensagem: "Orçamento não encontrado." };
    }
    return { ok: false, mensagem: "Não foi possível salvar. Tente novamente em instantes." };
  }

  revalidatePath("/painel/orcamentos", "layout");
  return {
    ok: true,
    mensagem: d.status === "final" ? "Orçamento finalizado e salvo!" : "Rascunho salvo.",
  };
}
