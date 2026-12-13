import type { SupabaseClient } from "@supabase/supabase-js";
import type { TipoDocumento } from "@/lib/formatos";

// Dados comerciais do usuário, cadastrados uma vez na aba "Dados da Empresa"
// (/painel/empresa) e usados automaticamente em todos os orçamentos e PDFs.
export type DadosEmpresa = {
  logoUrl: string | null;
  nomeEmpresa: string;
  documentoTipo: TipoDocumento;
  documento: string; // só números/letras, sem máscara
  instagram: string; // "@perfil"
  responsavel: string;
  telefone: string; // só números
  emailComercial: string;
};

export const BUCKET_LOGOS = "logos";

const COLUNAS = "nome, telefone, empresa, logo_url, documento_tipo, documento, instagram, email_comercial";

// Busca os dados da empresa do usuário logado. A segurança (RLS) garante que
// ninguém lê os dados de outra pessoa. Use esta função no orçamento e no PDF.
export async function buscarDadosEmpresa(
  supabase: SupabaseClient,
  userId: string,
): Promise<DadosEmpresa | null> {
  const { data, error } = await supabase.from("perfis").select(COLUNAS).eq("id", userId).maybeSingle();

  if (error) {
    console.error("Erro ao buscar dados da empresa:", error);
    return null;
  }
  if (!data) return null;

  return {
    logoUrl: data.logo_url ?? null,
    nomeEmpresa: data.empresa ?? "",
    documentoTipo: data.documento_tipo === "cpf" ? "cpf" : "cnpj",
    documento: data.documento ?? "",
    instagram: data.instagram ?? "",
    responsavel: data.nome ?? "",
    telefone: data.telefone ?? "",
    emailComercial: data.email_comercial ?? "",
  };
}

// Caminho do arquivo dentro do Storage a partir da URL pública salva no perfil.
export function caminhoDaLogo(url: string | null) {
  if (!url) return null;
  const marcador = `/object/public/${BUCKET_LOGOS}/`;
  const i = url.indexOf(marcador);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marcador.length).split("?")[0]);
}
