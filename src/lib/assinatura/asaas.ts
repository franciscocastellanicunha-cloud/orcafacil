import "server-only";

// Conversa com a API do Asaas (https://docs.asaas.com). Só no servidor: a chave nunca vai para o navegador.
// O app nunca vê dados de cartão: o pagamento acontece na página do próprio Asaas (invoiceUrl).

const URL_SANDBOX = "https://api-sandbox.asaas.com/v3";
const URL_PRODUCAO = "https://api.asaas.com/v3";

// Produção só se ASAAS_AMBIENTE=producao estiver escrito de propósito. Qualquer outra coisa = sandbox (teste).
export function ambienteAsaas(): "sandbox" | "producao" {
  return process.env.ASAAS_AMBIENTE === "producao" ? "producao" : "sandbox";
}

export class ErroAsaas extends Error {
  constructor(
    public status: number,
    public codigos: string[],
    mensagem: string,
  ) {
    super(mensagem);
  }
}

async function chamar<T>(caminho: string, metodo: "GET" | "POST" | "DELETE", corpo?: unknown): Promise<T> {
  const chave = process.env.ASAAS_API_KEY;
  if (!chave) throw new ErroAsaas(0, ["sem_chave"], "Falta ASAAS_API_KEY no .env.local.");

  const base = ambienteAsaas() === "producao" ? URL_PRODUCAO : URL_SANDBOX;
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers: {
      access_token: chave,
      "Content-Type": "application/json",
      "User-Agent": "OrcaSempre",
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: "no-store",
  });

  const texto = await resposta.text();
  const json = texto ? JSON.parse(texto) : {};
  if (!resposta.ok) {
    // O Asaas devolve { errors: [{ code, description }] }. No log vai só o status e os códigos.
    const erros: { code?: string; description?: string }[] = Array.isArray(json?.errors) ? json.errors : [];
    console.error(`Asaas ${metodo} ${caminho.split("/")[1]}: HTTP ${resposta.status}`, erros.map((e) => e.code));
    throw new ErroAsaas(
      resposta.status,
      erros.map((e) => e.code ?? ""),
      erros.map((e) => e.description).filter(Boolean).join(" ") || `Erro ${resposta.status} no Asaas.`,
    );
  }
  return json as T;
}

// ---------- Clientes ----------
export async function criarClienteAsaas(d: { nome: string; cpfCnpj: string; email: string; usuarioId: string }) {
  const r = await chamar<{ id: string }>("/customers", "POST", {
    name: d.nome,
    cpfCnpj: d.cpfCnpj,
    email: d.email,
    externalReference: d.usuarioId, // id do usuário no app: liga o cliente do Asaas à conta
    notificationDisabled: false,
  });
  return r.id;
}

// ---------- Assinaturas ----------
export type FormaAsaas = "CREDIT_CARD" | "PIX";

export async function criarAssinaturaAsaas(d: {
  clienteId: string;
  forma: FormaAsaas;
  valorCentavos: number;
  primeiroVencimento: string; // "AAAA-MM-DD"
  usuarioId: string;
  periodo: "mensal" | "anual";
}) {
  const r = await chamar<{ id: string }>("/subscriptions", "POST", {
    customer: d.clienteId,
    billingType: d.forma,
    value: d.valorCentavos / 100,
    nextDueDate: d.primeiroVencimento,
    cycle: d.periodo === "anual" ? "YEARLY" : "MONTHLY",
    description: d.periodo === "anual" ? "OrçaSempre ilimitado (assinatura anual)" : "OrçaSempre ilimitado (assinatura mensal)",
    externalReference: d.usuarioId,
  });
  return r.id;
}

export type CobrancaAsaas = {
  id: string;
  status: string; // PENDING, OVERDUE, CONFIRMED, RECEIVED, REFUNDED...
  dueDate: string;
  value: number;
  billingType: string;
  invoiceUrl?: string;
};

export async function cobrancasDaAssinatura(assinaturaId: string) {
  const r = await chamar<{ data?: CobrancaAsaas[] }>(`/subscriptions/${encodeURIComponent(assinaturaId)}/payments`, "GET");
  return r.data ?? [];
}

export async function buscarAssinaturaAsaas(assinaturaId: string) {
  return chamar<{ id: string; status: string; billingType: string; nextDueDate: string; deleted?: boolean }>(
    `/subscriptions/${encodeURIComponent(assinaturaId)}`,
    "GET",
  );
}

// Cancela: o Asaas para de gerar cobranças e apaga as pendentes. As já pagas continuam valendo.
export async function removerAssinaturaAsaas(assinaturaId: string) {
  await chamar(`/subscriptions/${encodeURIComponent(assinaturaId)}`, "DELETE");
}

// Cobrança ainda em aberto (a pagar), a mais antiga primeiro.
export function cobrancaEmAberto(lista: CobrancaAsaas[]) {
  return (
    lista
      .filter((c) => (c.status === "PENDING" || c.status === "OVERDUE") && c.invoiceUrl)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null
  );
}
