// Baixa o compromisso como arquivo de calendário (.ics). Abrindo no celular, ele vai
// para o Google Agenda / calendário do iPhone já com o alarme do lembrete.
import type { NextRequest } from "next/server";
import { buscarCompromisso } from "@/lib/agenda/dados";
import { arquivoCalendario } from "@/lib/lembretes/calendario";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, ctx: RouteContext<"/painel/agenda/[id]/calendario">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Entre no OrçaSempre para baixar.", { status: 401 });

  const c = await buscarCompromisso(supabase, user.id, id);
  if (!c) return new Response("Compromisso não encontrado.", { status: 404 });

  const ics = arquivoCalendario({ ...c, cancelado: c.status === "cancelado" });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="compromisso-${c.data}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
