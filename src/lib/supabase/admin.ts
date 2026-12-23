import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente do Supabase com a CHAVE SECRETA: passa por cima das regras de segurança (RLS).
// Só para o servidor, e só para o que o próprio usuário não pode fazer:
// registrar a assinatura e processar os avisos de pagamento do Asaas.
// "server-only" faz o build falhar se alguém importar este arquivo numa tela do navegador.
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) {
    throw new Error("Falta SUPABASE_SECRET_KEY no .env.local (Supabase > Project Settings > API Keys > Secret keys).");
  }
  if (chave.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY está com a chave PÚBLICA. Use a chave secreta (sb_secret_...).");
  }
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
