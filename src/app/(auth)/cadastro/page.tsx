"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { cadastrar, entrarComGoogle, type EstadoForm } from "@/app/auth/actions";
import { medir } from "@/lib/medicao";
import { Aviso, BotaoEnviar, BotaoGoogle, CaixaAceite, Campo, Divisor, LinkDocumento } from "@/components/ui";

export default function CadastroPage() {
  const [estado, acao] = useActionState<EstadoForm, FormData>(cadastrar, {});
  const c = estado.campos;

  // Medição: conta criada pelo formulário (sem nenhum dado pessoal).
  useEffect(() => {
    if (estado.sucesso) medir("cadastro_concluido", { forma: "email" });
  }, [estado.sucesso]);

  if (estado.sucesso) {
    return (
      <div className="space-y-5">
        <h1 className="text-xl font-bold text-slate-900">Confira seu e-mail</h1>
        <Aviso tipo="sucesso">{estado.sucesso}</Aviso>
        <p className="text-sm text-slate-600">
          Não chegou? Olhe a caixa de spam ou{" "}
          {/* <a> comum para recarregar a página e limpar o formulário */}
          <a href="/cadastro" className="font-medium text-blue-700 hover:underline">
            tente de novo
          </a>
          .
        </p>
        <Link
          href="/login"
          className="block w-full rounded-lg bg-blue-700 px-4 py-3 text-center font-semibold text-white hover:bg-blue-800"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Criar conta</h1>
        <p className="text-sm text-slate-600">Comece grátis. Leva menos de 1 minuto.</p>
      </div>

      <BotaoGoogle acao={entrarComGoogle} />
      <p className="-mt-2 text-xs text-slate-600">Entrando com o Google, você lê e aceita os Termos de Uso no primeiro acesso.</p>
      <Divisor />

      <form action={acao} className="space-y-4">
        {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}

        <Campo label="Seu nome" name="nome" autoComplete="name" required defaultValue={c?.nome} />
        <Campo
          label="Telefone / WhatsApp"
          name="telefone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(61) 99999-9999"
          required
          defaultValue={c?.telefone}
        />
        <Campo
          label="Nome da empresa (opcional)"
          name="empresa"
          autoComplete="organization"
          dica="Aparece no topo dos seus orçamentos."
          defaultValue={c?.empresa}
        />
        <Campo
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={c?.email}
        />
        <Campo
          label="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          dica="Mínimo de 8 caracteres."
        />
        <Campo
          label="Confirme a senha"
          name="confirmar"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />

        <fieldset className="space-y-1 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
          <legend className="sr-only">Documentos</legend>
          <CaixaAceite name="aceite_termos">
            Li e aceito os <LinkDocumento href="/termos">Termos de Uso</LinkDocumento>.
          </CaixaAceite>
          <CaixaAceite name="aceite_privacidade">
            Li e estou ciente da <LinkDocumento href="/privacidade">Política de Privacidade</LinkDocumento>.
          </CaixaAceite>
        </fieldset>

        <BotaoEnviar carregando="Criando conta...">Criar conta</BotaoEnviar>
      </form>

      <p className="text-center text-sm text-slate-600">
        Já tem conta?{" "}
        <Link href="/login" className="font-semibold text-blue-700 hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
