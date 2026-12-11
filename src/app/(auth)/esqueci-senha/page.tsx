"use client";

import Link from "next/link";
import { useActionState } from "react";
import { esqueciSenha, type EstadoForm } from "@/app/auth/actions";
import { Aviso, BotaoEnviar, Campo } from "@/components/ui";

export default function EsqueciSenhaPage() {
  const [estado, acao] = useActionState<EstadoForm, FormData>(esqueciSenha, {});

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Esqueci minha senha</h1>
        <p className="text-sm text-slate-600">
          Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
        </p>
      </div>

      {estado.sucesso ? (
        <Aviso tipo="sucesso">{estado.sucesso}</Aviso>
      ) : (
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
          <BotaoEnviar carregando="Enviando...">Enviar link</BotaoEnviar>
        </form>
      )}

      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-semibold text-blue-700 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </div>
  );
}
