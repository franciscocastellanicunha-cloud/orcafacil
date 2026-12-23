import { lerEvento, tokenValido } from "@/lib/assinatura/webhook";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Endereço que o Asaas chama a cada pagamento: https://SEU-SITE/api/asaas/webhook
// É o ÚNICO jeito de liberar o acesso (o retorno do navegador nunca libera nada).
//
// 1) Confere o token secreto (cabeçalho "asaas-access-token"). Errado = 401 e nada acontece.
// 2) Passa o aviso para a função do banco processar_evento_asaas, que numa só transação:
//    grava o id do aviso (repetido = ignora), atualiza a cobrança e recalcula o "pago até".
// 3) Responde 200 para o Asaas não reenviar. Se o banco falhar, responde 500 e o Asaas tenta de novo.
export async function POST(request: Request) {
  if (!tokenValido(request.headers.get("asaas-access-token"), process.env.ASAAS_WEBHOOK_TOKEN)) {
    return Response.json({ erro: "token inválido" }, { status: 401 });
  }

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ erro: "corpo inválido" }, { status: 400 });
  }

  const evento = lerEvento(corpo);
  if (!evento) return Response.json({ erro: "aviso sem id ou sem tipo" }, { status: 400 });

  const { data, error } = await supabaseAdmin().rpc("processar_evento_asaas", {
    p_evento_id: evento.id,
    p_tipo: evento.tipo,
    p_cobranca: evento.cobranca,
    p_assinatura: evento.assinatura,
  });

  if (error) {
    // No log vai só o id e o tipo do aviso (nada de dados de pagamento).
    console.error(`Webhook Asaas ${evento.id} (${evento.tipo}): erro no banco`, error.message);
    return Response.json({ erro: "falha ao processar" }, { status: 500 });
  }

  return Response.json({ ok: true, resultado: data });
}
