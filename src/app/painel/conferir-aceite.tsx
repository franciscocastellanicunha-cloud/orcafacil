import { aceitesPendentes } from "@/lib/legal/dados";
import { createClient } from "@/lib/supabase/server";
import { LevarAoAceite } from "./levar-ao-aceite";

// Falta aceitar os Termos/Privacidade (primeiro acesso ou versão nova)? Leva para /aceite.
export async function ConferirAceite() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const pendentes = await aceitesPendentes(supabase);
  return <LevarAoAceite pendente={!!pendentes && pendentes.length > 0} />;
}
