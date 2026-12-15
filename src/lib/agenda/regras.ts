// Regras da Agenda (sem banco): validação, conflito de horário e agrupamento por dia.
import { instante, rotuloDoDia } from "./datas.ts";
import { DURACAO_PADRAO_CONFLITO, ehLembrete, ehTipo, statusAtivo } from "./tipos.ts";

export type CompromissoBase = {
  id: string;
  titulo: string;
  data: string; // aaaa-mm-dd
  hora: string; // HH:MM
  duracaoMinutos: number | null;
  status: string;
};

// ---------- Validação ----------

export type DadosCompromisso = {
  titulo: string;
  tipo: string;
  data: string;
  hora: string;
  duracaoMinutos: number | null;
  clienteNome: string;
  clienteTelefone: string; // só números
  endereco: string;
  orcamentoId: string | null;
  observacoes: string;
  lembrete: string;
};

export type ErrosCompromisso = Partial<Record<"titulo" | "data" | "hora" | "duracao" | "telefone" | "geral", string>>;

export function validarCompromisso(d: DadosCompromisso): ErrosCompromisso {
  const e: ErrosCompromisso = {};
  if (!d.titulo.trim()) e.titulo = "Informe o título.";
  else if (d.titulo.length > 200) e.titulo = "Título longo demais.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data) || isNaN(Date.parse(d.data))) e.data = "Escolha a data.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) e.hora = "Escolha a hora.";
  if (d.duracaoMinutos !== null && !(Number.isInteger(d.duracaoMinutos) && d.duracaoMinutos > 0 && d.duracaoMinutos <= 1440)) {
    e.duracao = "Duração inválida.";
  }
  if (d.clienteTelefone && !/^\d{10,11}$/.test(d.clienteTelefone)) e.telefone = "Telefone com DDD, ex.: (61) 99999-8888.";
  if (!ehTipo(d.tipo) || !ehLembrete(d.lembrete)) e.geral = "Dados inválidos.";
  return e;
}

// ---------- Conflito de horário ----------

function intervalo(c: Pick<CompromissoBase, "data" | "hora" | "duracaoMinutos">) {
  const inicio = instante(c.data, c.hora);
  return [inicio, inicio + (c.duracaoMinutos ?? DURACAO_PADRAO_CONFLITO) * 60_000] as const;
}

// Compromissos ativos que se sobrepõem ao novo horário (considerando a duração).
// Encostar (um termina 14h, outro começa 14h) não é conflito.
export function conflitos<T extends CompromissoBase>(
  novo: Pick<CompromissoBase, "data" | "hora" | "duracaoMinutos"> & { id?: string | null },
  existentes: T[],
): T[] {
  const [ini, fim] = intervalo(novo);
  return existentes.filter((c) => {
    if (c.id === novo.id || !statusAtivo(c.status)) return false;
    const [i, f] = intervalo(c);
    return ini < f && i < fim;
  });
}

// ---------- Agrupamento por dia ----------

export function ordenar<T extends CompromissoBase>(lista: T[]) {
  return [...lista].sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));
}

export function agruparPorDia<T extends CompromissoBase>(lista: T[], hoje: string) {
  const grupos: { data: string; rotulo: string; itens: T[] }[] = [];
  for (const c of ordenar(lista)) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.data === c.data) ultimo.itens.push(c);
    else grupos.push({ data: c.data, rotulo: rotuloDoDia(c.data, hoje), itens: [c] });
  }
  return grupos;
}

// "Quadra 3 Casa 10, Asa Sul, Brasília" -> "Asa Sul" (bairro), ou o começo do endereço.
export function enderecoCurto(endereco: string) {
  const partes = endereco.split(/[,–-]/).map((p) => p.trim()).filter(Boolean);
  if (partes.length >= 3) return partes[partes.length - 2];
  return endereco.length > 32 ? `${endereco.slice(0, 30)}…` : endereco;
}
