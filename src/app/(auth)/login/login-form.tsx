"use client";

import Link from "next/link";
import { useActionState } from "react";
import { entrar, entrarComGoogle, type EstadoForm } from "@/app/auth/actions";
import { Aviso, BotaoEnviar, BotaoGoogle, Campo, Divisor } from "@/components/ui";

export function LoginForm({ erroInicial }: { erroInicial?: string }) {
  const [estado, acao] = useActionState<EstadoForm, FormData>(entrar, { erro: erroInicial });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Entrar</h1>
        <p className="text-sm text-slate-600">Acesse seus orçamentos e clientes.</p>
      </div>

      <BotaoGoogle acao={entrarComGoogle} />
      <Divisor />

      <form action={acao} className="space-y-4">
        {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}

        <Campo
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={estado.campos?.email}
        />
        <Campo label="Senha" name="senha" type="password" autoComplete="current-password" required />

        <div className="text-right">
          <Link href="/esqueci-senha" className="text-sm font-medium text-blue-700 hover:underline">
            Esqueci minha senha
          </Link>
        </div>

        <BotaoEnviar carregando="Entrando...">Entrar</BotaoEnviar>
      </form>

      <p className="text-center text-sm text-slate-600">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-blue-700 hover:underline">
          Criar conta grátis
        </Link>
      </p>
    </div>
  );
}
