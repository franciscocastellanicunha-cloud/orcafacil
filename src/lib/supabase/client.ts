import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

// Cliente do Supabase para usar em componentes que rodam no navegador ("use client").
export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient(url, key);
}
