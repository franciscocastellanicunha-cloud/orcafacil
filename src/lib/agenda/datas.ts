// Datas da Agenda no horário de Brasília. Datas como texto "aaaa-mm-dd", horas como "HH:MM".
// O Brasil não tem horário de verão desde 2019, então Brasília é sempre UTC-3.
export const FUSO = "America/Sao_Paulo";
const OFFSET = "-03:00";

// "Hoje" em Brasília, mesmo que o servidor esteja em outro fuso.
export function hojeEmBrasilia(agora: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

export function horaEmBrasilia(agora: Date = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(agora);
}

// Data + hora de Brasília -> instante (milissegundos).
export function instante(data: string, hora: string) {
  return Date.parse(`${data}T${hora.slice(0, 5)}:00${OFFSET}`);
}

export function somarDias(data: string, dias: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// 0 = domingo ... 6 = sábado
export function diaDaSemana(data: string) {
  return new Date(`${data}T12:00:00Z`).getUTCDay();
}

// Segunda-feira da semana da data.
export function inicioDaSemana(data: string) {
  const dia = diaDaSemana(data);
  return somarDias(data, dia === 0 ? -6 : 1 - dia);
}

const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const SEMANA_LONGA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export const nomeCurtoDoDia = (data: string) => SEMANA_CURTA[diaDaSemana(data)];
export const nomeDoDia = (data: string) => SEMANA_LONGA[diaDaSemana(data)];

// "17/12"
export function diaMes(data: string) {
  const [, m, d] = data.split("-");
  return `${d}/${m}`;
}

// "17/12/2026"
export function dataBR(data: string) {
  const [a, m, d] = data.split("-");
  return `${d}/${m}/${a}`;
}

// "Hoje", "Amanhã", "Ontem" ou "Qui, 17/12".
export function rotuloDoDia(data: string, hoje: string) {
  if (data === hoje) return "Hoje";
  if (data === somarDias(hoje, 1)) return "Amanhã";
  if (data === somarDias(hoje, -1)) return "Ontem";
  return `${nomeCurtoDoDia(data)}, ${diaMes(data)}`;
}

// "14:00:00" (do banco) -> "14:00"; "14h" na fala: "14h", "14h30"
export const horaCurta = (hora: string) => hora.slice(0, 5);
export function horaFalada(hora: string) {
  const [h, m] = horaCurta(hora).split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}
