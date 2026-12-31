// Arquivo de calendário (.ics): o compromisso vai para o calendário do celular
// (Google Agenda, calendário do iPhone) com o alarme no horário do lembrete.
// Assim o próprio celular avisa, mesmo com o OrçaSempre fechado.
import { instante } from "../agenda/datas.ts";
import { lembrete as infoLembrete } from "../agenda/tipos.ts";

function utc(ms: number) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20261217T170000Z
}

// Texto do .ics: escapa \ ; , e quebra de linha.
function esc(texto: string) {
  return texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function arquivoCalendario(c: {
  id: string;
  titulo: string;
  data: string;
  hora: string;
  duracaoMinutos: number | null;
  endereco: string;
  clienteNome: string;
  clienteTelefone: string;
  observacoes: string;
  lembrete: string;
  cancelado?: boolean;
}, agora: Date = new Date()) {
  const inicio = instante(c.data, c.hora);
  const fim = inicio + (c.duracaoMinutos ?? 60) * 60_000;
  const descricao = [
    c.clienteNome && `Cliente: ${c.clienteNome}`,
    c.clienteTelefone && `Telefone: ${c.clienteTelefone}`,
    c.observacoes,
  ]
    .filter(Boolean)
    .join("\n");
  const minutos = infoLembrete(c.lembrete).minutos;

  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OrcaSempre//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${c.id}@orcafacil`, // mesmo UID: reimportar atualiza o evento em vez de duplicar
    `DTSTAMP:${utc(agora.getTime())}`,
    `DTSTART:${utc(inicio)}`,
    `DTEND:${utc(fim)}`,
    `SUMMARY:${esc(c.titulo)}`,
    c.endereco && `LOCATION:${esc(c.endereco)}`,
    descricao && `DESCRIPTION:${esc(descricao)}`,
    c.cancelado ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    ...(minutos !== null
      ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.titulo)}`, `TRIGGER:-PT${minutos}M`, "END:VALARM"]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return linhas.join("\r\n") + "\r\n";
}
