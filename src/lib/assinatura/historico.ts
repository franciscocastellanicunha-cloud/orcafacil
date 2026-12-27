// Histórico de pagamentos da assinatura, comprovante e regras de reembolso/cancelamento.
// Funções puras (sem banco), para poder testar.
import { limparDocumento, mascararDocumento } from "../formatos.ts";
import { tipoDoDocumento } from "./pagador.ts";

export type SituacaoCobranca = "pendente" | "paga" | "vencida" | "estornada" | "removida";

export const ROTULO_SITUACAO: Record<SituacaoCobranca, { texto: string; cor: string }> = {
  paga: { texto: "Pago", cor: "bg-green-100 text-green-800" },
  pendente: { texto: "Aguardando pagamento", cor: "bg-amber-100 text-amber-900" },
  vencida: { texto: "Vencido", cor: "bg-red-100 text-red-800" },
  estornada: { texto: "Reembolsado / estornado", cor: "bg-slate-200 text-slate-800" },
  removida: { texto: "Cancelado", cor: "bg-slate-100 text-slate-700" },
};

export const ehSituacaoCobranca = (v: unknown): v is SituacaoCobranca =>
  v === "pendente" || v === "paga" || v === "vencida" || v === "estornada" || v === "removida";

// Forma que o Asaas informa no aviso de pagamento ("billingType").
export function rotuloFormaAsaas(forma: string | null) {
  switch (forma) {
    case "PIX":
      return "Pix";
    case "CREDIT_CARD":
      return "Cartão de crédito";
    case "DEBIT_CARD":
      return "Cartão de débito";
    case "BOLETO":
      return "Boleto";
    default:
      return "Não informado";
  }
}

export type CobrancaHistorico = {
  asaasId: string; // identificador da transação no Asaas (ex.: pay_...)
  vencimento: string; // AAAA-MM-DD
  valorCentavos: number;
  situacao: SituacaoCobranca;
  forma: string | null;
  pagoEm: string | null;
  confirmadoEm: string | null;
  estornadoEm: string | null; // data e hora (ISO)
  link: string | null; // página do Asaas para pagar
  comprovanteAsaas: string | null; // recibo emitido pelo próprio Asaas
  meses?: number; // quantos meses a cobrança paga: 1 (mensal) ou 12 (anual). Sem o 011, sempre 1.
};

// Comprovante só para o que o Asaas CONFIRMOU (pago, ou pago e depois estornado).
// Pendente, vencido ou cancelado nunca vira comprovante.
export function temComprovante(c: Pick<CobrancaHistorico, "situacao" | "confirmadoEm">) {
  return (c.situacao === "paga" || c.situacao === "estornada") && c.confirmadoEm !== null;
}

// Mais recente primeiro.
export function ordenarHistorico<T extends Pick<CobrancaHistorico, "vencimento" | "asaasId">>(lista: T[]) {
  return [...lista].sort((a, b) => b.vencimento.localeCompare(a.vencimento) || b.asaasId.localeCompare(a.asaasId));
}

// CPF/CNPJ com parte escondida, como fica guardado: "***.456.789-**" / "**.345.678/0001-**".
export function esconderDocumento(valor: string) {
  const tipo = tipoDoDocumento(valor);
  const limpo = limparDocumento(tipo, valor);
  if (tipo === "cpf" && limpo.length === 11) return `***.${limpo.slice(3, 6)}.${limpo.slice(6, 9)}-**`;
  if (tipo === "cnpj" && limpo.length === 14) return `**.${limpo.slice(2, 5)}.${limpo.slice(5, 8)}/${limpo.slice(8, 12)}-**`;
  return mascararDocumento(tipo, valor).replace(/[0-9A-Z]/g, "*");
}

// Soma dias a "AAAA-MM-DD".
function somarDias(data: string, dias: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const DIAS_ARREPENDIMENTO = 7;

// Direito de arrependimento (art. 49 do CDC): até 7 dias depois da PRIMEIRA contratação paga.
// Conta a partir do primeiro pagamento confirmado (o dia da confirmação é o dia 0).
export function prazoArrependimento(primeiraConfirmacao: string | null, hoje: string) {
  if (!primeiraConfirmacao) return { dentro: false, ate: null as string | null };
  const ate = somarDias(primeiraConfirmacao, DIAS_ARREPENDIMENTO);
  return { dentro: hoje <= ate, ate };
}

// Primeira cobrança confirmada de todas (base do prazo de arrependimento).
export function primeiraConfirmacao(lista: Pick<CobrancaHistorico, "confirmadoEm" | "situacao">[]) {
  const datas = lista
    .filter((c) => (c.situacao === "paga" || c.situacao === "estornada") && c.confirmadoEm)
    .map((c) => c.confirmadoEm!)
    .sort();
  return datas[0] ?? null;
}

// Último dia do período pago: vencimento + N meses - 1 dia (ex.: mensal 20/12 a 19/01; anual 20/12 a 19/12).
export function fimDoPeriodo(vencimento: string, meses = 1) {
  const [a, m, d] = vencimento.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m - 1 + meses, d)); // meses começam em 0
  if (fim.getUTCDate() !== d) fim.setUTCDate(0); // 31/01 -> 28/02
  fim.setUTCDate(fim.getUTCDate() - 1);
  return fim.toISOString().slice(0, 10);
}

