// Documentos legais (Termos, Privacidade, Regras de Cancelamento): ler o texto guardado no banco
// e preencher os dados do fornecedor. Funções puras, para poder testar.
//
// Formato do texto: "## " seção, "### " subtítulo, "- " item de lista, linha em branco
// separa parágrafos, **negrito**. {{campo}} vira o dado do fornecedor (vazio = "ainda não informado").
import { mascararDocumento } from "../formatos.ts";

export type TipoDocumentoLegal = "termos" | "privacidade" | "cancelamento";

export const DOCUMENTOS: Record<TipoDocumentoLegal, { titulo: string; caminho: string }> = {
  termos: { titulo: "Termos de Uso", caminho: "/termos" },
  privacidade: { titulo: "Política de Privacidade", caminho: "/privacidade" },
  cancelamento: { titulo: "Regras de Cancelamento", caminho: "/cancelamento" },
};

export const ehTipoDocumento = (v: unknown): v is TipoDocumentoLegal => v === "termos" || v === "privacidade" || v === "cancelamento";

export type Fornecedor = {
  tipoPessoa: "fisica" | "juridica";
  nomeEmpresarial: string;
  nomeFantasia: string;
  documento: string; // só dígitos (ou letras no CNPJ alfanumérico)
  endereco: string;
  email: string;
  telefone: string;
  responsavel: string;
  encarregado: string;
};

export const FORNECEDOR_VAZIO: Fornecedor = {
  tipoPessoa: "fisica",
  nomeEmpresarial: "",
  nomeFantasia: "OrçaSempre",
  documento: "",
  endereco: "",
  email: "",
  telefone: "",
  responsavel: "",
  encarregado: "",
};

// "CPF 123.456.789-09" / "CNPJ 12.345.678/0001-95" / "" (não informado).
export function documentoDoFornecedor(f: Fornecedor) {
  if (!f.documento) return "";
  const tipo = f.tipoPessoa === "fisica" ? "cpf" : "cnpj";
  return `${tipo.toUpperCase()} ${mascararDocumento(tipo, f.documento)}`;
}

// Valores dos campos {{ }}. Texto vazio = ainda não informado.
export function camposDoDocumento(
  f: Fornecedor,
  extras: { preco: string; limiteGratis: number; toleranciaDias: number; precoAnual?: string; precoAnualMes?: string; descontoAnual?: number },
) {
  return {
    nome_fantasia: f.nomeFantasia || "OrçaSempre",
    fornecedor_nome: f.nomeEmpresarial,
    fornecedor_documento: documentoDoFornecedor(f),
    fornecedor_endereco: f.endereco,
    fornecedor_email: f.email,
    fornecedor_telefone: f.telefone,
    fornecedor_responsavel: f.responsavel,
    encarregado: f.encarregado || f.responsavel,
    preco: extras.preco,
    preco_anual: extras.precoAnual ?? "",
    preco_anual_mes: extras.precoAnualMes ?? "",
    desconto_anual: extras.descontoAnual === undefined ? "" : String(extras.descontoAnual),
    limite_gratis: String(extras.limiteGratis),
    tolerancia_dias: String(extras.toleranciaDias),
  } satisfies Record<string, string>;
}

export type Campos = Record<string, string>;

// Pedaço de uma linha: texto normal, negrito ou um campo que ainda não foi preenchido.
export type Trecho = { tipo: "texto" | "negrito" | "faltando"; texto: string };

export type Bloco =
  | { tipo: "secao"; id: string; trechos: Trecho[] }
  | { tipo: "subtitulo"; trechos: Trecho[] }
  | { tipo: "paragrafo"; trechos: Trecho[] }
  | { tipo: "lista"; itens: Trecho[][] };

export const TEXTO_FALTANDO = "ainda não informado";

// "1. Apresentação" -> "apresentacao" (para o índice com links).
export function ancora(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Uma linha -> trechos (negrito e campos). Campo desconhecido fica como está escrito.
export function lerLinha(linha: string, campos: Campos): Trecho[] {
  const trechos: Trecho[] = [];
  const juntar = (tipo: Trecho["tipo"], texto: string) => {
    if (!texto) return;
    const ultimo = trechos[trechos.length - 1];
    if (ultimo && ultimo.tipo === tipo && tipo !== "faltando") ultimo.texto += texto;
    else trechos.push({ tipo, texto });
  };

  // Separa o negrito primeiro: as partes ímpares estão entre ** **.
  linha.split("**").forEach((parte, i) => {
    const tipoBase: Trecho["tipo"] = i % 2 === 1 ? "negrito" : "texto";
    let resto = parte;
    for (;;) {
      const m = /\{\{\s*([a-z_]+)\s*\}\}/.exec(resto);
      if (!m) break;
      juntar(tipoBase, resto.slice(0, m.index));
      const valor = campos[m[1]];
      if (valor === undefined) juntar(tipoBase, m[0]);
      else if (valor.trim()) juntar(tipoBase, valor.trim());
      else juntar("faltando", TEXTO_FALTANDO);
      resto = resto.slice(m.index + m[0].length);
    }
    juntar(tipoBase, resto);
  });
  return trechos;
}

// Texto completo -> blocos para mostrar na tela.
export function lerDocumento(conteudo: string, campos: Campos): Bloco[] {
  const blocos: Bloco[] = [];
  let paragrafo: string[] = [];
  let lista: string[] = [];
  const ids = new Set<string>();

  const fecharParagrafo = () => {
    if (paragrafo.length) blocos.push({ tipo: "paragrafo", trechos: lerLinha(paragrafo.join(" "), campos) });
    paragrafo = [];
  };
  const fecharLista = () => {
    if (lista.length) blocos.push({ tipo: "lista", itens: lista.map((i) => lerLinha(i, campos)) });
    lista = [];
  };

  for (const bruta of conteudo.replace(/\r\n?/g, "\n").split("\n")) {
    const linha = bruta.trim();
    if (!linha) {
      fecharParagrafo();
      fecharLista();
    } else if (linha.startsWith("### ")) {
      fecharParagrafo();
      fecharLista();
      blocos.push({ tipo: "subtitulo", trechos: lerLinha(linha.slice(4), campos) });
    } else if (linha.startsWith("## ")) {
      fecharParagrafo();
      fecharLista();
      const texto = linha.slice(3);
      let id = ancora(texto) || "secao";
      for (let n = 2; ids.has(id); n++) id = `${ancora(texto) || "secao"}-${n}`;
      ids.add(id);
      blocos.push({ tipo: "secao", id, trechos: lerLinha(texto, campos) });
    } else if (linha.startsWith("- ")) {
      fecharParagrafo();
      lista.push(linha.slice(2));
    } else {
      fecharLista();
      paragrafo.push(linha);
    }
  }
  fecharParagrafo();
  fecharLista();
  return blocos;
}

// Campos {{ }} que o texto usa e que ainda estão vazios (aviso na área administrativa).
export function camposFaltando(conteudo: string, campos: Campos) {
  const faltando = new Set<string>();
  for (const m of conteudo.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) {
    if (campos[m[1]] !== undefined && !campos[m[1]].trim()) faltando.add(m[1]);
  }
  return [...faltando];
}

// Campos {{ }} que o texto usa mas não existem (erro de digitação ao publicar).
export function camposDesconhecidos(conteudo: string, campos: Campos) {
  const desconhecidos = new Set<string>();
  for (const m of conteudo.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)) {
    if (campos[m[1]] === undefined) desconhecidos.add(m[1]);
  }
  return [...desconhecidos];
}
