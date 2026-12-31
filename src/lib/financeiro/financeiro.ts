// Financeiro do OrçaSempre: contas a receber, despesas, painel do mês e lucro por obra.
// Dinheiro sempre em CENTAVOS inteiros; percentuais em CENTÉSIMOS de ponto (2,99% = 299).
import { formatarDinheiro } from "../orcamento/calculos.ts";
import { percentualDe, somarDias } from "../orcamento/pagamento.ts";

// ---------- Formas de pagamento recebidas ----------

export const FORMAS_RECEBIMENTO = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "credito", rotulo: "Cartão de crédito" },
  { valor: "debito", rotulo: "Cartão de débito" },
  { valor: "transferencia", rotulo: "Transferência" },
  { valor: "boleto", rotulo: "Boleto" },
] as const;

export type FormaRecebimento = (typeof FORMAS_RECEBIMENTO)[number]["valor"];
export const ehFormaRecebimento = (v: unknown): v is FormaRecebimento => FORMAS_RECEBIMENTO.some((f) => f.valor === v);
export const rotuloFormaRecebimento = (v: string) => FORMAS_RECEBIMENTO.find((f) => f.valor === v)?.rotulo ?? v;

export type Taxas = { creditoCentesimos: number; debitoCentesimos: number };

// Taxa da maquininha (só no cartão). O valor que entrou de fato = valor - taxa.
export function taxaDaMaquininha(valorCentavos: number, forma: FormaRecebimento, taxas: Taxas) {
  if (forma === "credito") return percentualDe(valorCentavos, taxas.creditoCentesimos);
  if (forma === "debito") return percentualDe(valorCentavos, taxas.debitoCentesimos);
  return 0;
}

// ---------- Contas a receber ----------

export type Pagamento = {
  id: string;
  data: string; // aaaa-mm-dd
  valorCentavos: number; // valor pago pelo cliente
  taxaCentavos: number; // taxa da maquininha
  forma: string;
};

export type StatusCobranca = "pago" | "parcial" | "pendente" | "atrasado";

export const ROTULO_STATUS: Record<StatusCobranca, string> = {
  pago: "Pago",
  parcial: "Pago em parte",
  pendente: "Pendente",
  atrasado: "Atrasado",
};

export const pagoDe = (pagamentos: Pagamento[]) => pagamentos.reduce((s, p) => s + p.valorCentavos, 0);
export const liquidoDe = (pagamentos: Pagamento[]) => pagamentos.reduce((s, p) => s + p.valorCentavos - p.taxaCentavos, 0);

// Pago > atrasado (venceu e falta algo) > pago em parte > pendente.
export function statusCobranca(valorCentavos: number, pagoCentavos: number, vencimento: string | null, hoje: string): StatusCobranca {
  if (pagoCentavos >= valorCentavos) return "pago";
  if (vencimento && vencimento < hoje) return "atrasado";
  if (pagoCentavos > 0) return "parcial";
  return "pendente";
}

// "Sinal", "Restante", "À vista", "2ª parcela de 3"
export function rotuloCobranca(tipo: string, numero: number, totalParcelas: number) {
  if (tipo === "sinal") return "Sinal (entrada)";
  if (tipo === "restante") return "Restante";
  if (tipo === "parcela") return `${numero}ª parcela de ${totalParcelas}`;
  return "À vista";
}

// ---------- Despesas ----------

export const CATEGORIAS_DESPESA = [
  { valor: "material", rotulo: "Material", icone: "🧰" },
  { valor: "combustivel", rotulo: "Combustível", icone: "⛽" },
  { valor: "ferramentas", rotulo: "Ferramentas", icone: "🔧" },
  { valor: "ajudante", rotulo: "Ajudante / diarista", icone: "👷" },
  { valor: "das_mei", rotulo: "DAS do MEI", icone: "🧾" },
  { valor: "celular_internet", rotulo: "Celular / internet", icone: "📱" },
  { valor: "alimentacao", rotulo: "Alimentação", icone: "🍽️" },
  { valor: "outros", rotulo: "Outros", icone: "📦" },
  // Não é despesa do negócio: é o dinheiro que você tira para você (pró-labore).
  { valor: "retirada", rotulo: "Retirada para mim", icone: "🙋" },
] as const;

export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number]["valor"];
export const ehCategoriaDespesa = (v: unknown): v is CategoriaDespesa => CATEGORIAS_DESPESA.some((c) => c.valor === v);
export const categoriaDespesa = (v: string) => CATEGORIAS_DESPESA.find((c) => c.valor === v) ?? CATEGORIAS_DESPESA[7];

export type Despesa = {
  id: string;
  data: string; // dia da compra / do gasto
  descricao: string;
  categoria: CategoriaDespesa;
  valorCentavos: number;
  orcamentoId: string | null; // obra a que pertence
  ajudante: string; // nome do ajudante (categoria ajudante)
  pago: boolean; // false = conta a pagar
  vencimento: string | null; // para contas a pagar
  doBolso: boolean; // material pago com dinheiro próprio, o cliente vai reembolsar
  reembolsado: boolean;
};

// Dia em que o dinheiro saiu de fato (conta a pagar ainda não saiu).
const saiuNoMes = (d: Despesa, mes: string) => d.pago && d.data.startsWith(mes);

// ---------- Painel do mês ----------

// "2026-12-20" -> "2026-12"; mês anterior de "2026-01" -> "2025-12"
export const mesDe = (iso: string) => iso.slice(0, 7);
export function mesAnterior(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

export type CobrancaResumo = { valorCentavos: number; vencimento: string | null; pagamentos: Pagamento[] };

export type ResumoMes = {
  entrouCentavos: number; // recebido no mês, já sem a taxa da maquininha
  gasteiCentavos: number; // despesas do negócio pagas no mês (sem retiradas)
  retiradasCentavos: number; // pró-labore no mês
  lucroCentavos: number; // entrou - gastei
};

export function resumoDoMes(mes: string, cobrancas: CobrancaResumo[], despesas: Despesa[]): ResumoMes {
  const entrouCentavos = cobrancas.reduce(
    (s, c) => s + liquidoDe(c.pagamentos.filter((p) => p.data.startsWith(mes))),
    0,
  );
  const doMes = despesas.filter((d) => saiuNoMes(d, mes));
  const retiradasCentavos = doMes.filter((d) => d.categoria === "retirada").reduce((s, d) => s + d.valorCentavos, 0);
  const gasteiCentavos = doMes.filter((d) => d.categoria !== "retirada").reduce((s, d) => s + d.valorCentavos, 0);
  return { entrouCentavos, gasteiCentavos, retiradasCentavos, lucroCentavos: entrouCentavos - gasteiCentavos };
}

// Quanto ainda falta receber: tudo, os atrasados e o que vence nos próximos N dias.
export function aReceber(cobrancas: CobrancaResumo[], hoje: string, dias = 30) {
  const limite = somarDias(hoje, dias);
  let faltaCentavos = 0;
  let atrasadoCentavos = 0;
  let proximosCentavos = 0;
  for (const c of cobrancas) {
    const falta = Math.max(0, c.valorCentavos - pagoDe(c.pagamentos));
    if (!falta) continue;
    faltaCentavos += falta;
    if (c.vencimento && c.vencimento < hoje) atrasadoCentavos += falta;
    else if (c.vencimento && c.vencimento <= limite) proximosCentavos += falta;
  }
  return { faltaCentavos, atrasadoCentavos, proximosCentavos };
}

// Variação em relação ao mês anterior: +25 (%), -10 (%), ou null quando não dá para comparar.
export function variacao(atual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 100);
}

// Reserva sugerida: X% de cada recebimento (imposto, ferramenta nova, meses fracos).
export const reservaSugerida = (entrouCentavos: number, percentualCentesimos: number) =>
  percentualDe(Math.max(0, entrouCentavos), percentualCentesimos);

// ---------- Lucro por obra ----------

export type LucroObra = {
  cobradoCentavos: number; // total do orçamento
  recebidoCentavos: number; // já entrou (sem taxa)
  taxasCentavos: number;
  custosCentavos: number; // despesas ligadas à obra
  porCategoria: { categoria: CategoriaDespesa; valorCentavos: number }[];
  lucroCentavos: number; // cobrado - taxas - custos
  margem: number | null; // % do cobrado que sobrou (null se cobrado = 0)
};

export function lucroDaObra(cobradoCentavos: number, pagamentos: Pagamento[], despesasDaObra: Despesa[]): LucroObra {
  const taxasCentavos = pagamentos.reduce((s, p) => s + p.taxaCentavos, 0);
  const custos = despesasDaObra.filter((d) => d.categoria !== "retirada");
  const mapa = new Map<CategoriaDespesa, number>();
  for (const d of custos) mapa.set(d.categoria, (mapa.get(d.categoria) ?? 0) + d.valorCentavos);
  const custosCentavos = custos.reduce((s, d) => s + d.valorCentavos, 0);
  const lucroCentavos = cobradoCentavos - taxasCentavos - custosCentavos;
  return {
    cobradoCentavos,
    recebidoCentavos: liquidoDe(pagamentos),
    taxasCentavos,
    custosCentavos,
    porCategoria: [...mapa].map(([categoria, valorCentavos]) => ({ categoria, valorCentavos })).sort((a, b) => b.valorCentavos - a.valorCentavos),
    lucroCentavos,
    margem: cobradoCentavos > 0 ? Math.round((lucroCentavos / cobradoCentavos) * 100) : null,
  };
}

// ---------- Ajudantes ----------

// Quanto devo e quanto já paguei a cada ajudante.
export function resumoAjudantes(despesas: Despesa[]) {
  const mapa = new Map<string, { nome: string; devoCentavos: number; pagoCentavos: number }>();
  for (const d of despesas) {
    if (d.categoria !== "ajudante") continue;
    const nome = d.ajudante.trim() || "Sem nome";
    const chave = nome.toLowerCase();
    const atual = mapa.get(chave) ?? { nome, devoCentavos: 0, pagoCentavos: 0 };
    if (d.pago) atual.pagoCentavos += d.valorCentavos;
    else atual.devoCentavos += d.valorCentavos;
    mapa.set(chave, atual);
  }
  return [...mapa.values()].sort((a, b) => b.devoCentavos - a.devoCentavos || a.nome.localeCompare(b.nome));
}

// ---------- MEI ----------

export const LIMITE_MEI_PADRAO_CENTAVOS = 81_000_00; // R$ 81 mil por ano (confira o valor vigente)

// Faturamento do ano (o que o cliente pagou, antes da taxa) e quanto do limite já foi usado.
export function faturamentoDoAno(ano: string, cobrancas: CobrancaResumo[], limiteCentavos: number) {
  const faturadoCentavos = cobrancas.reduce(
    (s, c) => s + pagoDe(c.pagamentos.filter((p) => p.data.startsWith(ano))),
    0,
  );
  const usado = limiteCentavos > 0 ? Math.round((faturadoCentavos / limiteCentavos) * 100) : 0;
  return { faturadoCentavos, usado, perto: usado >= 80 };
}

// ---------- Pix copia e cola (BR Code) ----------

// CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do código Pix.
export function crc16(texto: string) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(texto)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

// Nome e cidade no Pix: sem acentos, só letras/números/espaço, no tamanho máximo.
const limpar = (t: string, max: number) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().slice(0, max);

// Chave como o Pix espera: celular com +55, CPF/CNPJ só números, e-mail em minúsculas.
export function chavePixParaCodigo(tipo: string, chave: string) {
  const d = chave.replace(/\D/g, "");
  if (tipo === "celular") return `+55${d}`;
  if (tipo === "cpf" || tipo === "cnpj") return d;
  if (tipo === "email") return chave.trim().toLowerCase();
  return chave.trim().toLowerCase();
}

// Código "Pix copia e cola" com o valor já preenchido. O cliente cola no app do banco.
export function pixCopiaECola({ chave, nome, cidade = "BRASIL", valorCentavos }: { chave: string; nome: string; cidade?: string; valorCentavos?: number }) {
  const conta = campo("26", campo("00", "br.gov.bcb.pix") + campo("01", chave));
  const valor = valorCentavos && valorCentavos > 0 ? campo("54", (valorCentavos / 100).toFixed(2)) : "";
  const semCrc =
    campo("00", "01") +
    conta +
    campo("52", "0000") +
    campo("53", "986") +
    valor +
    campo("58", "BR") +
    campo("59", limpar(nome, 25) || "RECEBEDOR") +
    campo("60", limpar(cidade, 15) || "BRASIL") +
    campo("62", campo("05", "***")) +
    "6304";
  return semCrc + crc16(semCrc);
}

// ---------- Cobrança sem constrangimento ----------

const dataBR = (iso: string) => iso.split("-").reverse().join("/");

// Mensagem educada para o WhatsApp, com a chave Pix e o "copia e cola" com o valor.
export function mensagemCobranca(m: {
  clienteNome: string;
  rotulo: string; // "2ª parcela de 3"
  faltaCentavos: number;
  vencimento: string | null;
  hoje: string;
  empresa: string;
  pix: { rotulo: string; chave: string; copiaECola: string } | null;
}) {
  const primeiroNome = m.clienteNome.trim().split(/\s+/)[0];
  const quando = !m.vencimento
    ? ""
    : m.vencimento < m.hoje
      ? `, que venceu em ${dataBR(m.vencimento)}`
      : m.vencimento === m.hoje
        ? ", que vence hoje"
        : `, com vencimento em ${dataBR(m.vencimento)}`;
  const linhas = [
    `Olá${primeiroNome ? `, ${primeiroNome}` : ""}! Tudo bem?`,
    `Passando para lembrar do pagamento (${m.rotulo.toLowerCase()}) do serviço${m.empresa ? ` da ${m.empresa}` : ""}${quando}: ${formatarDinheiro(m.faltaCentavos)}.`,
  ];
  if (m.pix) {
    linhas.push("", `Pix (${m.pix.rotulo}): ${m.pix.chave}`, "", "Ou use o Pix copia e cola (já com o valor):", m.pix.copiaECola);
  }
  linhas.push("", "Se já pagou, por favor desconsidere. Obrigado pela confiança!");
  return linhas.join("\n");
}

// Link do WhatsApp com a mensagem pronta. null se o telefone não tem DDD + número.
export function linkWhatsApp(telefone: string, mensagem: string) {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 10) return null;
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}?text=${encodeURIComponent(mensagem)}`;
}
