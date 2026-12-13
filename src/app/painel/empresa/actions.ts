"use server";

import { revalidatePath } from "next/cache";
import { BUCKET_LOGOS, caminhoDaLogo } from "@/lib/empresa";
import {
  documentoValido,
  emailValido,
  limparDocumento,
  normalizarInstagram,
  soDigitos,
  telefoneValido,
  type TipoDocumento,
} from "@/lib/formatos";
import { createClient } from "@/lib/supabase/server";

export type EstadoEmpresa = {
  erro?: string;
  sucesso?: string;
  erros?: Partial<Record<"logo" | "nomeEmpresa" | "documento" | "instagram" | "responsavel" | "telefone" | "emailComercial", string>>;
  logoUrl?: string | null;
  instagram?: string; // já normalizado ("@perfil"), para o formulário mostrar como foi salvo
};

const TIPOS_LOGO: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg" };
const TAMANHO_MAX_LOGO = 2 * 1024 * 1024; // 2 MB

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

export async function salvarDadosEmpresa(_: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sua sessão expirou. Entre de novo para salvar." };

  const nomeEmpresa = texto(formData, "nomeEmpresa");
  const documentoTipo: TipoDocumento = texto(formData, "documentoTipo") === "cpf" ? "cpf" : "cnpj";
  const documento = limparDocumento(documentoTipo, texto(formData, "documento"));
  const instagram = normalizarInstagram(texto(formData, "instagram"));
  const responsavel = texto(formData, "responsavel");
  const telefone = soDigitos(texto(formData, "telefone"));
  const emailComercial = texto(formData, "emailComercial").toLowerCase();
  const removerLogo = formData.get("removerLogo") === "1";
  const logo = formData.get("logo");
  const novaLogo = logo instanceof File && logo.size > 0 ? logo : null;

  // ---- Validação (os campos vazios opcionais são aceitos) ----
  const erros: EstadoEmpresa["erros"] = {};
  if (!nomeEmpresa) erros.nomeEmpresa = "Informe o nome da empresa.";
  if (documento && !documentoValido(documentoTipo, documento)) {
    erros.documento = `${documentoTipo.toUpperCase()} inválido. Confira os números.`;
  }
  if (instagram === null) erros.instagram = "Use só letras, números, ponto e _ (ex.: @castellanieletrica).";
  if (!responsavel) erros.responsavel = "Informe seu nome.";
  if (!telefoneValido(telefone)) erros.telefone = "Telefone inválido. Use DDD + número, ex.: (11) 99999-8888.";
  if (emailComercial && !emailValido(emailComercial)) erros.emailComercial = "E-mail inválido.";
  if (novaLogo) {
    if (!TIPOS_LOGO[novaLogo.type]) erros.logo = "A logo precisa ser PNG, JPG ou JPEG.";
    else if (novaLogo.size > TAMANHO_MAX_LOGO) erros.logo = "A logo pode ter no máximo 2 MB.";
  }
  if (Object.keys(erros).length > 0) {
    return { erro: "Confira os campos destacados.", erros };
  }

  // Logo atual, para saber o que apagar depois.
  const { data: atual } = await supabase.from("perfis").select("logo_url").eq("id", user.id).maybeSingle();
  const logoAntiga: string | null = atual?.logo_url ?? null;
  let logoUrl = logoAntiga;

  // ---- Logo: envia a nova (nome único, para o navegador não mostrar a antiga do cache) ----
  if (novaLogo) {
    const caminho = `${user.id}/logo-${Date.now()}.${TIPOS_LOGO[novaLogo.type]}`;
    const { error } = await supabase.storage
      .from(BUCKET_LOGOS)
      .upload(caminho, novaLogo, { contentType: novaLogo.type, upsert: false });
    if (error) {
      console.error("Erro ao enviar logo:", error);
      return { erro: "Não foi possível enviar a logo. Tente de novo." };
    }
    logoUrl = supabase.storage.from(BUCKET_LOGOS).getPublicUrl(caminho).data.publicUrl;
  } else if (removerLogo) {
    logoUrl = null;
  }

  // ---- Salva. Upsert cobre contas antigas que ficaram sem linha em "perfis". ----
  const { error } = await supabase.from("perfis").upsert({
    id: user.id,
    empresa: nomeEmpresa,
    documento_tipo: documentoTipo,
    documento,
    instagram: instagram ?? "",
    nome: responsavel,
    telefone,
    email_comercial: emailComercial,
    logo_url: logoUrl,
  });

  if (error) {
    console.error("Erro ao salvar dados da empresa:", error);
    // Não deixa arquivo órfão se o envio da logo funcionou mas o salvamento não.
    const enviada = novaLogo ? caminhoDaLogo(logoUrl) : null;
    if (enviada) await supabase.storage.from(BUCKET_LOGOS).remove([enviada]);
    return { erro: "Não foi possível salvar. Tente novamente em instantes." };
  }

  // Apaga a logo antiga do Storage, se foi trocada ou removida.
  if (logoAntiga && logoAntiga !== logoUrl) {
    const caminhoAntigo = caminhoDaLogo(logoAntiga);
    if (caminhoAntigo) await supabase.storage.from(BUCKET_LOGOS).remove([caminhoAntigo]);
  }

  // Painel e (no futuro) orçamentos passam a usar os dados novos.
  revalidatePath("/painel", "layout");

  return { sucesso: "Dados salvos! Eles já serão usados nos seus próximos orçamentos.", logoUrl, instagram: instagram ?? "" };
}
