"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { versoesAtuais } from "@/lib/legal/dados";
import { origemDoPedido } from "@/lib/legal/origem-pedido";
import { createClient } from "@/lib/supabase/server";

export type EstadoForm = {
  erro?: string;
  sucesso?: string;
  campos?: Record<string, string>;
};

// Endereço do site (localhost no seu PC, o domínio da Vercel em produção).
async function origem() {
  const h = await headers();
  return h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

// Traduz os erros do Supabase (que vêm em inglês) para mensagens claras.
function traduzirErro(erro: { code?: string; message: string; status?: number }) {
  // 429 = bloqueio temporário por excesso de tentativas (às vezes vem sem código).
  if (erro.status === 429) return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  switch (erro.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Você ainda não confirmou seu e-mail. Abra o link que enviamos para sua caixa de entrada.";
    case "user_already_exists":
    case "email_exists":
      return "Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha.";
    case "weak_password":
      return "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
    case "same_password":
      return "A nova senha precisa ser diferente da anterior.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
    case "email_address_invalid":
      return "Este e-mail não parece válido.";
    default:
      console.error("Erro do Supabase:", erro);
      return "Algo deu errado. Tente novamente em instantes.";
  }
}

export async function entrar(_: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const email = texto(formData, "email");
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha) {
    return { erro: "Preencha e-mail e senha.", campos: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

  if (error) return { erro: traduzirErro(error), campos: { email } };

  redirect("/painel");
}

export async function cadastrar(_: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const nome = texto(formData, "nome");
  const telefone = texto(formData, "telefone");
  const empresa = texto(formData, "empresa");
  const email = texto(formData, "email");
  const senha = String(formData.get("senha") ?? "");
  const confirmar = String(formData.get("confirmar") ?? "");
  const campos = { nome, telefone, empresa, email };

  if (!nome || !telefone || !email || !senha) {
    return { erro: "Preencha nome, telefone, e-mail e senha.", campos };
  }
  if (telefone.replace(/\D/g, "").length < 10) {
    return { erro: "Informe o telefone com DDD.", campos };
  }
  if (senha.length < 8) {
    return { erro: "A senha precisa ter pelo menos 8 caracteres.", campos };
  }
  if (senha !== confirmar) {
    return { erro: "As senhas não são iguais.", campos };
  }
  if (formData.get("aceite_termos") !== "on" || formData.get("aceite_privacidade") !== "on") {
    return { erro: "Para criar a conta, marque que leu e aceita os Termos de Uso e que está ciente da Política de Privacidade.", campos };
  }

  const supabase = await createClient();

  // O aceite vai junto com o cadastro: o banco grava quando a conta nasce (versões atuais,
  // data e hora, IP e navegador). Se os documentos ainda não existirem, o aceite é pedido no primeiro acesso.
  const versoes = await versoesAtuais(supabase);
  const origemPedido = await origemDoPedido();
  const aceite =
    versoes.termos && versoes.privacidade
      ? {
          aceite_termos_versao: String(versoes.termos),
          aceite_privacidade_versao: String(versoes.privacidade),
          aceite_ip: origemPedido.ip ?? "",
          aceite_navegador: origemPedido.navegador ?? "",
        }
      : {};

  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      // Esses dados vão para a tabela "perfis" automaticamente (ver supabase/migrations).
      data: { nome, telefone, empresa, ...aceite },
      emailRedirectTo: `${await origem()}/auth/callback?next=/painel`,
    },
  });

  if (error) return { erro: traduzirErro(error), campos };

  // Quando o e-mail já existe, o Supabase não dá erro (por segurança), mas devolve
  // um usuário sem "identities".
  if (data.user && data.user.identities?.length === 0) {
    return {
      erro: "Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha.",
      campos,
    };
  }

  // Confirmação de e-mail desligada no Supabase: já entra direto.
  if (data.session) redirect("/painel");

  return {
    sucesso: `Conta criada! Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar sua conta.`,
  };
}

export async function esqueciSenha(_: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const email = texto(formData, "email");
  if (!email) return { erro: "Informe seu e-mail." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origem()}/auth/callback?next=/redefinir-senha`,
  });

  if (error) return { erro: traduzirErro(error), campos: { email } };

  // Mesma mensagem exista ou não a conta, para não revelar quem é cadastrado.
  return {
    sucesso: `Se existir uma conta com ${email}, você vai receber um link para criar uma nova senha.`,
  };
}

export async function redefinirSenha(_: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const senha = String(formData.get("senha") ?? "");
  const confirmar = String(formData.get("confirmar") ?? "");

  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (senha !== confirmar) return { erro: "As senhas não são iguais." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: senha });

  if (error) return { erro: traduzirErro(error) };

  redirect("/painel?senha=alterada");
}

export async function entrarComGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origem()}/auth/callback?next=/painel` },
  });

  if (error || !data.url) redirect("/login?erro=google");
  redirect(data.url);
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
