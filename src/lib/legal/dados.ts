// Leitura dos documentos legais e dos dados do fornecedor no banco.
// Documentos e fornecedor são públicos (qualquer pessoa lê); só o administrador muda.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ANUAL_POR_MES_CENTAVOS,
  DESCONTO_ANUAL_PERCENTUAL,
  GRATIS_LIMITE,
  PRECO_ANUAL_CENTAVOS,
  PRECO_CENTAVOS,
  TOLERANCIA_DIAS,
} from "../assinatura/plano.ts";
import { formatarDinheiro } from "../orcamento/calculos.ts";
import { FORNECEDOR_VAZIO, camposDoDocumento, type Fornecedor, type TipoDocumentoLegal } from "./documento.ts";

export type VersaoDocumento = {
  id: string;
  tipo: TipoDocumentoLegal;
  versao: number;
  titulo: string;
  conteudo: string;
  resumoMudancas: string;
  exigeNovoAceite: boolean;
  publicadoEm: string; // data e hora (ISO)
};

type LinhaFornecedor = {
  tipo_pessoa: string;
  nome_empresarial: string;
  nome_fantasia: string;
  documento: string;
  endereco: string;
  email: string;
  telefone: string;
  responsavel: string;
  encarregado: string;
};

// null = o SQL 010 ainda não foi rodado.
export async function buscarFornecedor(supabase: SupabaseClient): Promise<Fornecedor | null> {
  const { data, error } = await supabase
    .from("fornecedor")
    .select("tipo_pessoa, nome_empresarial, nome_fantasia, documento, endereco, email, telefone, responsavel, encarregado")
    .maybeSingle();
  if (error) return null;
  const f = data as LinhaFornecedor | null;
  if (!f) return FORNECEDOR_VAZIO;
  return {
    tipoPessoa: f.tipo_pessoa === "juridica" ? "juridica" : "fisica",
    nomeEmpresarial: f.nome_empresarial ?? "",
    nomeFantasia: f.nome_fantasia || "OrçaSempre",
    documento: f.documento ?? "",
    endereco: f.endereco ?? "",
    email: f.email ?? "",
    telefone: f.telefone ?? "",
    responsavel: f.responsavel ?? "",
    encarregado: f.encarregado ?? "",
  };
}

export const camposComPlano = (f: Fornecedor) =>
  camposDoDocumento(f, {
    preco: formatarDinheiro(PRECO_CENTAVOS),
    limiteGratis: GRATIS_LIMITE,
    toleranciaDias: TOLERANCIA_DIAS,
    precoAnual: formatarDinheiro(PRECO_ANUAL_CENTAVOS),
    precoAnualMes: formatarDinheiro(ANUAL_POR_MES_CENTAVOS),
    descontoAnual: DESCONTO_ANUAL_PERCENTUAL,
  });

const COLUNAS = "id, tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite, publicado_em";

type LinhaDocumento = {
  id: string;
  tipo: TipoDocumentoLegal;
  versao: number;
  titulo: string;
  conteudo: string;
  resumo_mudancas: string;
  exige_novo_aceite: boolean;
  publicado_em: string;
};

const converter = (d: LinhaDocumento): VersaoDocumento => ({
  id: d.id,
  tipo: d.tipo,
  versao: d.versao,
  titulo: d.titulo,
  conteudo: d.conteudo,
  resumoMudancas: d.resumo_mudancas ?? "",
  exigeNovoAceite: d.exige_novo_aceite,
  publicadoEm: d.publicado_em,
});

// Versão pedida, ou a mais nova. null = não existe (ou o SQL ainda não rodou).
export async function buscarDocumento(supabase: SupabaseClient, tipo: TipoDocumentoLegal, versao?: number): Promise<VersaoDocumento | null> {
  let consulta = supabase.from("documentos_legais").select(COLUNAS).eq("tipo", tipo);
  consulta = versao ? consulta.eq("versao", versao) : consulta.order("versao", { ascending: false }).limit(1);
  const { data, error } = await consulta.maybeSingle();
  if (error || !data) return null;
  return converter(data as LinhaDocumento);
}

// Todas as versões de um tipo (mais nova primeiro), sem o texto.
export async function listarVersoes(supabase: SupabaseClient, tipo: TipoDocumentoLegal) {
  const { data, error } = await supabase
    .from("documentos_legais")
    .select("id, versao, titulo, resumo_mudancas, exige_novo_aceite, publicado_em")
    .eq("tipo", tipo)
    .order("versao", { ascending: false });
  if (error) return [];
  return (data ?? []).map((d) => ({
    id: d.id as string,
    versao: d.versao as number,
    titulo: d.titulo as string,
    resumoMudancas: (d.resumo_mudancas as string) ?? "",
    exigeNovoAceite: d.exige_novo_aceite as boolean,
    publicadoEm: d.publicado_em as string,
  }));
}

// Versões atuais de Termos e Privacidade (para o aceite no cadastro).
export async function versoesAtuais(supabase: SupabaseClient) {
  const [termos, privacidade] = await Promise.all([buscarDocumento(supabase, "termos"), buscarDocumento(supabase, "privacidade")]);
  return { termos: termos?.versao ?? null, privacidade: privacidade?.versao ?? null };
}

// Quais documentos o usuário logado ainda precisa aceitar. null = SQL 010 não rodou (não bloqueia o app).
export async function aceitesPendentes(supabase: SupabaseClient): Promise<string[] | null> {
  const { data, error } = await supabase.rpc("aceites_pendentes");
  if (error) return null;
  return Array.isArray(data) ? (data as string[]) : [];
}

export { dataHoraBR, dataBRDeInstante } from "./datas.ts";
