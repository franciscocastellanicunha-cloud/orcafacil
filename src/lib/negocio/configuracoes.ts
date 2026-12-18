// Configurações do negócio: dados de pagamento e padrões do orçamento/PDF.
// Preenchidas uma vez (em "Meu negócio" ou na etapa "Finalizar") e usadas em todos os orçamentos.
import type { SupabaseClient } from "@supabase/supabase-js";
import { documentoValido, emailValido, soDigitos } from "../formatos.ts";

export type TipoChavePix = "cpf" | "cnpj" | "celular" | "email" | "aleatoria";
export type TipoConta = "corrente" | "poupanca";
export type PosicaoApresentacao = "antes" | "depois";

export const TIPOS_CHAVE_PIX: { valor: TipoChavePix; rotulo: string }[] = [
  { valor: "celular", rotulo: "Celular" },
  { valor: "cpf", rotulo: "CPF" },
  { valor: "cnpj", rotulo: "CNPJ" },
  { valor: "email", rotulo: "E-mail" },
  { valor: "aleatoria", rotulo: "Chave aleatória" },
];

export const CORES_DESTAQUE = ["#1d4ed8", "#0f766e", "#15803d", "#b45309", "#b91c1c", "#7e22ce", "#334155"];
export const COR_PADRAO = "#1d4ed8";
export const MAX_PAGINAS_APRESENTACAO = 5;

export type DadosPagamento = {
  favorecido: string;
  pixTipo: TipoChavePix | null;
  pixChave: string; // celular/CPF/CNPJ: só números
  banco: string;
  agencia: string;
  conta: string;
  contaTipo: TipoConta | null;
  observacao: string;
};

export type OpcoesPdf = {
  incluirManual: boolean;
  incluirApresentacao: boolean;
  posicaoApresentacao: PosicaoApresentacao;
  incluirAssinatura: boolean;
  corDestaque: string;
};

export type Configuracoes = {
  pagamento: DadosPagamento;
  validadeDias: number;
  incluirDadosPagamento: boolean;
  pdf: OpcoesPdf;
  apresentacaoArquivos: string[]; // caminhos no Storage "apresentacoes"
  salvas: boolean; // false = ainda não existe linha no banco (tudo no padrão)
  disponivel: boolean; // false = SQL 007 ainda não rodou
};

export const PAGAMENTO_VAZIO: DadosPagamento = {
  favorecido: "",
  pixTipo: null,
  pixChave: "",
  banco: "",
  agencia: "",
  conta: "",
  contaTipo: null,
  observacao: "",
};

export const CONFIGURACOES_PADRAO: Configuracoes = {
  pagamento: PAGAMENTO_VAZIO,
  validadeDias: 15,
  incluirDadosPagamento: true,
  pdf: {
    incluirManual: false,
    incluirApresentacao: false,
    posicaoApresentacao: "depois",
    incluirAssinatura: true,
    corDestaque: COR_PADRAO,
  },
  apresentacaoArquivos: [],
  salvas: false,
  disponivel: true,
};

export const ehCor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
export const ehTipoChavePix = (v: unknown): v is TipoChavePix => TIPOS_CHAVE_PIX.some((t) => t.valor === v);

// Tem o mínimo para o cliente conseguir pagar? (Pix completo ou conta bancária completa)
export function temDadosPagamento(p: DadosPagamento) {
  const pix = p.pixTipo !== null && p.pixChave.trim() !== "";
  const banco = p.banco.trim() !== "" && p.agencia.trim() !== "" && p.conta.trim() !== "";
  return pix || banco;
}

// Chave como o cliente vê: (61) 99999-1234, 123.456.789-00, ...
export function formatarChavePix(tipo: TipoChavePix | null, chave: string) {
  const d = soDigitos(chave);
  if (tipo === "cpf" && d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (tipo === "cnpj" && d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  if (tipo === "celular" && (d.length === 10 || d.length === 11)) {
    return d.length === 11 ? d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3") : d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  }
  return chave;
}

// Resumo curto, sem mostrar a chave inteira: "Pix celular •••• 1234 — João Silva"
export function resumoPagamento(p: DadosPagamento) {
  const partes: string[] = [];
  if (p.pixTipo && p.pixChave) {
    const rotulo = TIPOS_CHAVE_PIX.find((t) => t.valor === p.pixTipo)?.rotulo.toLowerCase() ?? "";
    const chave = p.pixTipo === "email" ? p.pixChave : soDigitos(p.pixChave) || p.pixChave;
    partes.push(`Pix ${rotulo} •••• ${chave.slice(-4)}`);
  } else if (p.banco && p.conta) {
    partes.push(`${p.banco} · conta •••• ${p.conta.slice(-4)}`);
  }
  if (p.favorecido) partes.push(p.favorecido);
  return partes.join(" — ");
}

export type ErrosPagamento = Partial<Record<keyof DadosPagamento, string>>;

// Confere e limpa os dados de pagamento. Usado no formulário e no servidor.
export function validarDadosPagamento(p: DadosPagamento): { dados: DadosPagamento; erros: ErrosPagamento } {
  const erros: ErrosPagamento = {};
  const dados: DadosPagamento = {
    favorecido: String(p.favorecido ?? "").trim().slice(0, 120),
    pixTipo: ehTipoChavePix(p.pixTipo) ? p.pixTipo : null,
    pixChave: String(p.pixChave ?? "").trim(),
    banco: String(p.banco ?? "").trim().slice(0, 80),
    agencia: String(p.agencia ?? "").trim().slice(0, 20),
    conta: String(p.conta ?? "").trim().slice(0, 30),
    contaTipo: p.contaTipo === "corrente" || p.contaTipo === "poupanca" ? p.contaTipo : null,
    observacao: String(p.observacao ?? "").trim().slice(0, 500),
  };

  if (dados.pixTipo === "cpf" || dados.pixTipo === "cnpj" || dados.pixTipo === "celular") {
    dados.pixChave = soDigitos(dados.pixChave);
  }
  if (dados.pixTipo && dados.pixChave) {
    const k = dados.pixChave;
    if (dados.pixTipo === "cpf" && !documentoValido("cpf", k)) erros.pixChave = "CPF inválido.";
    if (dados.pixTipo === "cnpj" && !documentoValido("cnpj", k)) erros.pixChave = "CNPJ inválido.";
    if (dados.pixTipo === "celular" && !(k.length === 10 || k.length === 11)) erros.pixChave = "Celular com DDD, ex.: (61) 99999-1234.";
    if (dados.pixTipo === "email" && !emailValido(k.toLowerCase())) erros.pixChave = "E-mail inválido.";
    if (dados.pixTipo === "email") dados.pixChave = k.toLowerCase();
    if (dados.pixTipo === "aleatoria" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) {
      erros.pixChave = "A chave aleatória tem 32 letras e números, com tracinhos.";
    }
  }
  if (dados.pixChave && !dados.pixTipo) erros.pixTipo = "Escolha o tipo da chave.";
  if (dados.pixTipo && !dados.pixChave) erros.pixChave = "Informe a chave Pix.";
  if (dados.pixChave.length > 120) erros.pixChave = "Chave longa demais.";
  if (!temDadosPagamento(dados)) {
    erros.pixChave ??= "Informe a chave Pix (ou banco, agência e conta).";
  }
  if (!dados.favorecido) erros.favorecido = "Informe o nome de quem recebe.";
  return { dados, erros };
}

// ---------- Banco ----------

type LinhaConfig = {
  pix_favorecido: string;
  pix_tipo: string | null;
  pix_chave: string;
  banco: string;
  agencia: string;
  conta: string;
  conta_tipo: string | null;
  observacao_pagamento: string;
  validade_dias: number;
  cor_destaque: string;
  incluir_dados_pagamento: boolean;
  incluir_manual: boolean;
  incluir_apresentacao: boolean;
  apresentacao_posicao: string;
  incluir_assinatura: boolean;
  apresentacao_arquivos: string[] | null;
};

export const COLUNAS_CONFIG =
  "pix_favorecido, pix_tipo, pix_chave, banco, agencia, conta, conta_tipo, observacao_pagamento, validade_dias, cor_destaque, " +
  "incluir_dados_pagamento, incluir_manual, incluir_apresentacao, apresentacao_posicao, incluir_assinatura, apresentacao_arquivos";

export function converterConfig(l: LinhaConfig | null): Configuracoes {
  if (!l) return CONFIGURACOES_PADRAO;
  return {
    pagamento: {
      favorecido: l.pix_favorecido ?? "",
      pixTipo: ehTipoChavePix(l.pix_tipo) ? l.pix_tipo : null,
      pixChave: l.pix_chave ?? "",
      banco: l.banco ?? "",
      agencia: l.agencia ?? "",
      conta: l.conta ?? "",
      contaTipo: l.conta_tipo === "corrente" || l.conta_tipo === "poupanca" ? l.conta_tipo : null,
      observacao: l.observacao_pagamento ?? "",
    },
    validadeDias: l.validade_dias ?? 15,
    incluirDadosPagamento: l.incluir_dados_pagamento ?? true,
    pdf: {
      incluirManual: !!l.incluir_manual,
      incluirApresentacao: !!l.incluir_apresentacao,
      posicaoApresentacao: l.apresentacao_posicao === "antes" ? "antes" : "depois",
      incluirAssinatura: l.incluir_assinatura ?? true,
      corDestaque: ehCor(l.cor_destaque) ? l.cor_destaque : COR_PADRAO,
    },
    apresentacaoArquivos: l.apresentacao_arquivos ?? [],
    salvas: true,
    disponivel: true,
  };
}

export async function buscarConfiguracoes(supabase: SupabaseClient, usuarioId: string): Promise<Configuracoes> {
  const { data, error } = await supabase.from("configuracoes_negocio").select(COLUNAS_CONFIG).eq("usuario_id", usuarioId).maybeSingle();
  if (error) {
    console.error("Erro ao buscar configurações:", error);
    return { ...CONFIGURACOES_PADRAO, disponivel: false };
  }
  return converterConfig(data as LinhaConfig | null);
}

export const BUCKET_APRESENTACOES = "apresentacoes";

// Links temporários (1 hora) para mostrar as páginas da apresentação, que ficam numa pasta privada.
export async function linksApresentacao(
  supabase: SupabaseClient,
  caminhos: string[],
): Promise<{ caminho: string; url: string }[]> {
  if (!caminhos.length) return [];
  const { data, error } = await supabase.storage.from(BUCKET_APRESENTACOES).createSignedUrls(caminhos, 3600);
  if (error || !data) {
    console.error("Erro ao gerar links da apresentação:", error);
    return [];
  }
  return data
    .map((d, i) => ({ caminho: caminhos[i], url: d.signedUrl ?? "" }))
    .filter((d) => d.url);
}
