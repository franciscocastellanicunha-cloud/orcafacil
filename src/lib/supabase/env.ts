// Lê as chaves do Supabase do arquivo .env.local (ou das variáveis da Vercel).
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Faltam as chaves do Supabase. Preencha NEXT_PUBLIC_SUPABASE_URL e " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env.local (veja .env.example).",
    );
  }

  return { url, key };
}
