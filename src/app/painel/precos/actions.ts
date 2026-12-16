"use server";

import { revalidatePath } from "next/cache";
import { VALOR_MAX_CENTAVOS } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true } | { ok: false; mensagem: string };

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const chaveValida = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;

export async function salvarPrecoMaterial(chave: string, precoCentavos: number): Promise<Resultado> {
  if (!chaveValida(chave)) return { ok: false, mensagem: "Material inválido." };
  if (!Number.isSafeInteger(precoCentavos) || precoCentavos < 0 || precoCentavos > VALOR_MAX_CENTAVOS) {
    return { ok: false, mensagem: "Preço inválido." };
  }
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { error, count } = await supabase
    .from("precos_materiais")
    .update({ preco_centavos: precoCentavos, atualizado_em: new Date().toISOString() }, { count: "exact" })
    .eq("usuario_id", user.id)
    .eq("material", chave);
  if (error || count === 0) {
    if (error) console.error("Erro ao salvar preço de material:", error);
    return { ok: false, mensagem: "Não foi possível salvar o preço." };
  }
  revalidatePath("/painel/precos");
  revalidatePath("/painel/orcamentos", "layout");
  return { ok: true };
}

export async function apagarPrecoMaterial(chave: string): Promise<Resultado> {
  if (!chaveValida(chave)) return { ok: false, mensagem: "Material inválido." };
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { error } = await supabase.from("precos_materiais").delete().eq("usuario_id", user.id).eq("material", chave);
  if (error) {
    console.error("Erro ao apagar preço de material:", error);
    return { ok: false, mensagem: "Não foi possível apagar." };
  }
  revalidatePath("/painel/precos");
  revalidatePath("/painel/orcamentos", "layout");
  return { ok: true };
}
