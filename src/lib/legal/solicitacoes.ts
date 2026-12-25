// Pedidos do usuário: reembolso e direitos sobre os dados pessoais (LGPD).
export const TIPOS_SOLICITACAO = {
  reembolso: { rotulo: "Reembolso", icone: "💸" },
  exclusao_dados: { rotulo: "Excluir minha conta e meus dados", icone: "🗑️" },
  acesso_dados: { rotulo: "Receber uma cópia dos meus dados", icone: "📦" },
  correcao_dados: { rotulo: "Corrigir dados", icone: "✏️" },
} as const;

export type TipoSolicitacao = keyof typeof TIPOS_SOLICITACAO;
export const ehTipoSolicitacao = (v: unknown): v is TipoSolicitacao => typeof v === "string" && v in TIPOS_SOLICITACAO;

export const ROTULO_SITUACAO_PEDIDO = {
  aberta: { texto: "Em análise", cor: "bg-amber-100 text-amber-900" },
  concluida: { texto: "Concluído", cor: "bg-green-100 text-green-800" },
  recusada: { texto: "Não atendido", cor: "bg-slate-200 text-slate-800" },
} as const;

export type SituacaoPedido = keyof typeof ROTULO_SITUACAO_PEDIDO;
export const ehSituacaoPedido = (v: unknown): v is SituacaoPedido => v === "aberta" || v === "concluida" || v === "recusada";
