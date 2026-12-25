import "server-only";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Só passa quem está na tabela "administradores" (conferido no banco a cada pedido).
// Quem não é admin vê "página não encontrada": nem fica sabendo que a área existe.
export async function exigirAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("eh_admin");
  if (error || data !== true) notFound();
  return { supabase, user };
}

// Mesma conferência para as ações (botões): devolve null em vez de mudar de página.
export async function adminOuNulo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.rpc("eh_admin");
  if (error || data !== true) return null;
  return { supabase, user };
}

// Nome de cada usuário (pelo perfil), para as listas da área administrativa.
export async function nomesDosUsuarios(supabase: Awaited<ReturnType<typeof createClient>>, ids: (string | null)[]) {
  const unicos = [...new Set(ids.filter((i): i is string => !!i))];
  if (!unicos.length) return new Map<string, string>();
  const { data } = await supabase.from("perfis").select("id, nome, empresa").in("id", unicos.slice(0, 500));
  return new Map((data ?? []).map((p) => [p.id as string, [p.nome, p.empresa].filter(Boolean).join(" · ") || "Sem nome"]));
}
