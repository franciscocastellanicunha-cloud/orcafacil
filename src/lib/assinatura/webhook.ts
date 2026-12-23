// Partes do aviso (webhook) do Asaas que não dependem do banco, para poder testar.
import { timingSafeEqual } from "node:crypto";

// Confere o token que o Asaas manda no cabeçalho "asaas-access-token".
// timingSafeEqual compara sem "vazar" pelo tempo de resposta quantas letras acertou.
export function tokenValido(recebido: string | null, esperado: string | undefined) {
  if (!recebido || !esperado || esperado.length < 32) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type EventoAsaas = {
  id: string;
  tipo: string;
  cobranca: Record<string, unknown> | null;
  assinatura: Record<string, unknown> | null;
};

// Lê o corpo do aviso. Campos desconhecidos são ignorados (o Asaas pode acrescentar novos).
export function lerEvento(corpo: unknown): EventoAsaas | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  if (typeof c.id !== "string" || !c.id || typeof c.event !== "string" || !c.event) return null;
  const objeto = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  return { id: c.id, tipo: c.event, cobranca: objeto(c.payment), assinatura: objeto(c.subscription) };
}
