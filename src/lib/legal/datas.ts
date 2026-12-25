// Datas de instantes (timestamptz) mostradas sempre no horário de Brasília.

// Data e hora em Brasília: "25/12/2026 às 14:30".
export function dataHoraBR(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return `${p("day")}/${p("month")}/${p("year")} às ${p("hour")}:${p("minute")}`;
}

// Só a data em Brasília: "25/12/2026".
export const dataBRDeInstante = (iso: string) => dataHoraBR(iso).split(" às ")[0];
