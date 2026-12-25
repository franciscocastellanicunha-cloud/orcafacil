"use server";

import { redirect } from "next/navigation";
import { origemDoPedido } from "@/lib/legal/origem-pedido";
import { createClient } from "@/lib/supabase/server";

export type EstadoAceite = { erro?: string };

// Registra o aceite das versões atuais dos Termos e da Privacidade (data, hora, IP e navegador).
export async function aceitarDocumentos(_: EstadoAceite, formData: FormData): Promise<EstadoAceite> {
  if (formData.get("aceite_termos") !== "on" || formData.get("aceite_privacidade") !== "on") {
    return { erro: "Marque as duas caixas para continuar." };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Já aceitou alguma versão antes? Então é uma versão nova.
  const { count } = await supabase.from("aceites").select("id", { count: "exact", head: true }).eq("usuario_id", user.id);
  const { ip, navegador } = await origemDoPedido();
  const { error } = await supabase.rpc("registrar_aceite", {
    p_ip: ip,
    p_navegador: navegador,
    p_origem: count ? "nova_versao" : "primeiro_acesso",
  });
  if (error) {
    console.error("Erro ao registrar aceite:", error.message);
    return { erro: "Não foi possível registrar agora. Tente de novo em instantes." };
  }
  redirect("/painel");
}
