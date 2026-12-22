// Listas fixas da Agenda (tipos, status, lembretes, atalhos de duração).
// Para renomear um rótulo ou trocar uma cor, mexa só aqui.

export const TIPOS = [
  { valor: "visita_tecnica", rotulo: "Visita técnica", icone: "🔎" },
  { valor: "servico", rotulo: "Serviço", icone: "🛠️" },
  { valor: "orcamento", rotulo: "Orçamento (ir avaliar)", icone: "📝" },
  { valor: "retorno", rotulo: "Retorno/garantia", icone: "🔁" },
  { valor: "outro", rotulo: "Outro", icone: "📌" },
] as const;
export type TipoCompromisso = (typeof TIPOS)[number]["valor"];

// Cores por status: barra lateral do cartão + selo.
export const STATUS = [
  { valor: "agendado", rotulo: "Agendado", barra: "bg-blue-600", selo: "bg-blue-100 text-blue-800" },
  { valor: "remarcado", rotulo: "Remarcado", barra: "bg-amber-500", selo: "bg-amber-100 text-amber-800" },
  { valor: "concluido", rotulo: "Concluído", barra: "bg-green-600", selo: "bg-green-100 text-green-800" },
  { valor: "cancelado", rotulo: "Cancelado", barra: "bg-slate-300", selo: "bg-slate-100 text-slate-600" },
] as const;
export type StatusCompromisso = (typeof STATUS)[number]["valor"];

export const LEMBRETES = [
  { valor: "nenhum", rotulo: "Nenhum", minutos: null },
  { valor: "30min", rotulo: "30 min antes", minutos: 30 },
  { valor: "1h", rotulo: "1h antes", minutos: 60 },
  { valor: "1dia", rotulo: "1 dia antes", minutos: 24 * 60 },
] as const;
export type Lembrete = (typeof LEMBRETES)[number]["valor"];
export const LEMBRETE_PADRAO: Lembrete = "1h";

export const DURACOES = [
  { minutos: 30, rotulo: "30 min" },
  { minutos: 60, rotulo: "1h" },
  { minutos: 120, rotulo: "2h" },
  { minutos: 240, rotulo: "Meio período" },
  { minutos: 480, rotulo: "Dia inteiro" },
] as const;

// Sem duração informada, considera 1h para o aviso de conflito.
export const DURACAO_PADRAO_CONFLITO = 60;

export const ehTipo = (v: unknown): v is TipoCompromisso => TIPOS.some((t) => t.valor === v);
export const ehStatus = (v: unknown): v is StatusCompromisso => STATUS.some((s) => s.valor === v);
export const ehLembrete = (v: unknown): v is Lembrete => LEMBRETES.some((l) => l.valor === v);

export const tipo = (v: string) => TIPOS.find((t) => t.valor === v) ?? TIPOS[TIPOS.length - 1];
export const status = (v: string) => STATUS.find((s) => s.valor === v) ?? STATUS[0];
export const lembrete = (v: string) => LEMBRETES.find((l) => l.valor === v) ?? LEMBRETES[0];

export function rotuloDuracao(minutos: number | null) {
  if (minutos === null) return null;
  const atalho = DURACOES.find((d) => d.minutos === minutos);
  if (atalho) return atalho.rotulo;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? (m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`) : `${m} min`;
}

// Ativo = ainda vai acontecer (conta para conflito e lembrete).
export const statusAtivo = (s: string) => s === "agendado" || s === "remarcado";
