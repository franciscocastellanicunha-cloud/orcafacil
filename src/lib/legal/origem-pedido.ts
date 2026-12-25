import "server-only";
import { headers } from "next/headers";

// IP e navegador de quem fez o pedido, para o registro do aceite.
// Na Vercel o IP real vem no primeiro item de "x-forwarded-for".
export async function origemDoPedido() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64) || null;
  const navegador = (h.get("user-agent") ?? "").slice(0, 300) || null;
  return { ip, navegador };
}
