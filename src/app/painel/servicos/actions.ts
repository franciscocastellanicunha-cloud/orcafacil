"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIAS, completarPrecos, ehFaixa, FAIXAS, type Faixa, type PrecosFaixas } from "@/lib/catalogo/faixas";
import { VALOR_MAX_CENTAVOS } from "@/lib/orcamento/calculos";
import { ehUnidade } from "@/lib/orcamento/unidades";
import { createClient } from "@/lib/supabase/server";

export type Resultado = { ok: true; mensagem?: string } | { ok: false; mensagem: string };

const ehUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const ehValor = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= VALOR_MAX_CENTAVOS;

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function atualizarTelas() {
  revalidatePath("/painel/servicos");
  revalidatePath("/painel/orcamentos", "layout");
}

const COLUNA: Record<Faixa, string> = {
  simples: "preco_simples_centavos",
  medio: "preco_medio_centavos",
  complexo: "preco_complexo_centavos",
};

// Grava os preços do eletricista para um serviço.
// - Serviço de referência: guarda em servico_precos (o preço de referência não muda).
//   Faixa igual à referência = apaga o personalizado (volta a ser "Preço de referência").
// - Serviço próprio: altera o próprio serviço.
async function gravarPrecos(servicoId: string, novos: Partial<PrecosFaixas>): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { data: servico, error: erroBusca } = await supabase
    .from("servicos")
    .select("id, usuario_id, preco_simples_centavos, preco_medio_centavos, preco_complexo_centavos")
    .eq("id", servicoId)
    .maybeSingle();
  if (erroBusca || !servico) return { ok: false, mensagem: "Serviço não encontrado." };

  if (servico.usuario_id === user.id) {
    const mudancas = Object.fromEntries(Object.entries(novos).map(([f, v]) => [COLUNA[f as Faixa], v]));
    const { error } = await supabase.from("servicos").update(mudancas).eq("id", servicoId).eq("usuario_id", user.id);
    if (error) {
      console.error("Erro ao salvar preço do serviço próprio:", error);
      return { ok: false, mensagem: "Não foi possível salvar o preço." };
    }
    return { ok: true };
  }

  const referencia: PrecosFaixas = {
    simples: Number(servico.preco_simples_centavos),
    medio: Number(servico.preco_medio_centavos),
    complexo: Number(servico.preco_complexo_centavos),
  };
  const gravar = [];
  const apagar: Faixa[] = [];
  for (const [f, v] of Object.entries(novos) as [Faixa, number][]) {
    if (v === referencia[f]) apagar.push(f);
    else gravar.push({ usuario_id: user.id, servico_id: servicoId, faixa: f, valor_centavos: v, atualizado_em: new Date().toISOString() });
  }

  if (gravar.length) {
    const { error } = await supabase.from("servico_precos").upsert(gravar);
    if (error) {
      console.error("Erro ao salvar preço personalizado:", error);
      return { ok: false, mensagem: "Não foi possível salvar o preço." };
    }
  }
  if (apagar.length) {
    const { error } = await supabase
      .from("servico_precos")
      .delete()
      .eq("usuario_id", user.id)
      .eq("servico_id", servicoId)
      .in("faixa", apagar);
    if (error) console.error("Erro ao limpar preço personalizado:", error);
  }
  return { ok: true };
}

// "Usar R$ 70 como seu preço Médio daqui pra frente?" -> Sim
export async function salvarPrecoFaixa(servicoId: string, faixa: Faixa, valorCentavos: number): Promise<Resultado> {
  if (!ehUuid(servicoId) || !ehFaixa(faixa) || !ehValor(valorCentavos)) return { ok: false, mensagem: "Dados inválidos." };
  const r = await gravarPrecos(servicoId, { [faixa]: valorCentavos });
  if (r.ok) atualizarTelas();
  return r;
}

// Tela do catálogo: editar as três faixas de um serviço.
export async function salvarPrecosServico(servicoId: string, precos: PrecosFaixas): Promise<Resultado> {
  if (!ehUuid(servicoId) || !FAIXAS.every((f) => ehValor(precos?.[f.valor]))) {
    return { ok: false, mensagem: "Confira os valores." };
  }
  const r = await gravarPrecos(servicoId, {
    simples: precos.simples,
    medio: precos.medio,
    complexo: precos.complexo,
  });
  if (r.ok) atualizarTelas();
  return r.ok ? { ok: true, mensagem: "Preços salvos." } : r;
}

// "Restaurar preço de referência": apaga os preços personalizados do serviço.
export async function restaurarReferencia(servicoId: string): Promise<Resultado> {
  if (!ehUuid(servicoId)) return { ok: false, mensagem: "Serviço inválido." };
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { error } = await supabase.from("servico_precos").delete().eq("usuario_id", user.id).eq("servico_id", servicoId);
  if (error) {
    console.error("Erro ao restaurar preço de referência:", error);
    return { ok: false, mensagem: "Não foi possível restaurar." };
  }
  atualizarTelas();
  return { ok: true, mensagem: "Preço de referência restaurado." };
}

export type NovoServico = {
  nome: string;
  categoria: string;
  unidade: string;
  precos: Partial<Record<Faixa, number | null>>;
  quando: Partial<Record<Faixa, string>>;
};

export async function criarServico(d: NovoServico): Promise<Resultado> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const nome = typeof d?.nome === "string" ? d.nome.trim() : "";
  if (!nome || nome.length > 200) return { ok: false, mensagem: "Informe o nome do serviço." };
  if (!(CATEGORIAS as readonly string[]).includes(d.categoria)) return { ok: false, mensagem: "Escolha a categoria." };
  if (!ehUnidade(d.unidade)) return { ok: false, mensagem: "Escolha a unidade." };
  for (const f of FAIXAS) {
    const v = d.precos?.[f.valor];
    if (v !== null && v !== undefined && !ehValor(v)) return { ok: false, mensagem: "Confira os preços." };
  }
  const precos = completarPrecos(d.precos ?? {});
  if (!precos) return { ok: false, mensagem: "Informe pelo menos um preço." };
  const quando = (f: Faixa) => String(d.quando?.[f] ?? "").trim().slice(0, 300);

  const { error } = await supabase.from("servicos").insert({
    usuario_id: user.id,
    nome,
    categoria: d.categoria,
    unidade: d.unidade,
    preco_simples_centavos: precos.simples,
    preco_medio_centavos: precos.medio,
    preco_complexo_centavos: precos.complexo,
    quando_simples: quando("simples"),
    quando_medio: quando("medio"),
    quando_complexo: quando("complexo"),
  });
  if (error) {
    console.error("Erro ao criar serviço:", error);
    return { ok: false, mensagem: "Não foi possível criar o serviço." };
  }
  atualizarTelas();
  return { ok: true, mensagem: `"${nome}" adicionado ao catálogo.` };
}
