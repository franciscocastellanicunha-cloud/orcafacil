// =====================================================================
// Medição do site (preparada, ainda sem ferramenta ligada).
//
// Eventos:
//   "clique_cadastro"    clique em qualquer botão que leva ao cadastro (com o lugar do botão)
//   "uso_demonstracao"   primeira vez que o visitante mexe na demonstração
//   "cadastro_concluido" conta criada pelo formulário de cadastro
//
// Hoje cada evento só vai para window.dataLayer (padrão do Google Tag Manager) e
// para o gtag/Vercel Analytics, SE algum deles for instalado depois. Sem ferramenta,
// nada é enviado para lugar nenhum. Nunca mande dados pessoais (nome, e-mail, telefone).
// =====================================================================

export type EventoSite = "clique_cadastro" | "uso_demonstracao" | "cadastro_concluido";

type Janela = Window & {
  dataLayer?: Record<string, unknown>[];
  gtag?: (...args: unknown[]) => void;
  va?: (...args: unknown[]) => void;
};

export function medir(evento: EventoSite, detalhes: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  const w = window as Janela;
  try {
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event: evento, ...detalhes });
    w.gtag?.("event", evento, detalhes);
    w.va?.("event", { name: evento, data: detalhes });
  } catch {
    // A medição nunca pode atrapalhar o visitante.
  }
}
