// =====================================================================
// Lembretes de compromissos — módulo isolado da Agenda.
//
// A Agenda só diz QUANDO lembrar. QUEM entrega o aviso é um "canal de envio".
// Fase 1 (agora): canal "navegador" (aviso no aparelho com o app aberto) +
//                 arquivo de calendário (.ics) que o próprio celular usa para avisar.
// Fase 2 (depois, NÃO implementado): canal "whatsapp", rodando no servidor por um
//   agendador (ex.: pg_cron do Supabase chamando uma função a cada minuto), que usa
//   as mesmas funções daqui: lembretesPendentes() + um CanalLembrete novo.
// O compromisso guarda lembrete_enviado_em/lembrete_canal para nunca enviar duas vezes.
// =====================================================================
import { horaFalada, instante, rotuloDoDia } from "../agenda/datas.ts";
import { lembrete as infoLembrete, statusAtivo } from "../agenda/tipos.ts";

export type CompromissoParaLembrete = {
  id: string;
  titulo: string;
  data: string;
  hora: string;
  clienteNome: string;
  endereco: string;
  status: string;
  lembrete: string;
  lembreteEnviadoEm: string | null;
};

export type AvisoLembrete = {
  compromissoId: string;
  titulo: string; // "Em 1h: Instalação de chuveiro"
  corpo: string; // "Hoje 14h · João · Asa Sul"
  link: string;
};

// O "canal de envio". Para WhatsApp depois: implementar esta interface no servidor.
export interface CanalLembrete {
  nome: "navegador" | "whatsapp" | (string & {});
  disponivel(): boolean | Promise<boolean>;
  enviar(aviso: AvisoLembrete): Promise<boolean>;
}

// Quando o lembrete deve sair (ms), ou null se não tem lembrete.
export function momentoDoLembrete(c: Pick<CompromissoParaLembrete, "data" | "hora" | "lembrete">) {
  const minutos = infoLembrete(c.lembrete).minutos;
  if (minutos === null) return null;
  return instante(c.data, c.hora) - minutos * 60_000;
}

// Lembretes que já devem sair: horário do lembrete chegou, o compromisso ainda não começou,
// está ativo e ainda não foi enviado.
export function lembretesPendentes<T extends CompromissoParaLembrete>(lista: T[], agoraMs: number): T[] {
  return lista.filter((c) => {
    if (!statusAtivo(c.status) || c.lembreteEnviadoEm) return false;
    const momento = momentoDoLembrete(c);
    return momento !== null && momento <= agoraMs && agoraMs < instante(c.data, c.hora);
  });
}

function faltam(minutos: number) {
  if (minutos < 60) return `Em ${Math.max(1, minutos)} min`;
  const h = Math.round(minutos / 60);
  return h < 24 ? `Em ${h}h` : h < 48 ? "Amanhã" : `Em ${Math.round(h / 24)} dias`;
}

export function montarAviso(c: CompromissoParaLembrete, agoraMs: number, hoje: string): AvisoLembrete {
  const minutos = Math.round((instante(c.data, c.hora) - agoraMs) / 60_000);
  const partes = [`${rotuloDoDia(c.data, hoje)} ${horaFalada(c.hora)}`, c.clienteNome, c.endereco].filter((p) => p.trim());
  return {
    compromissoId: c.id,
    titulo: `${faltam(minutos)}: ${c.titulo}`,
    corpo: partes.join(" · "),
    link: `/painel/agenda/${c.id}`,
  };
}
