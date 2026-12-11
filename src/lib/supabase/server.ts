import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

// Cliente do Supabase para usar no servidor (páginas, server actions e rotas).
// A sessão do usuário fica guardada em cookies.
export async function createClient() {
  const { url, key } = supabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado de uma página (Server Component): não dá para gravar cookies aqui.
          // Tudo bem, porque o proxy renova a sessão a cada requisição.
        }
      },
    },
  });
}
