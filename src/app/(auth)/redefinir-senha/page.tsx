"use client";

import { useActionState } from "react";
import { redefinirSenha, type EstadoForm } from "@/app/auth/actions";
import { Aviso, BotaoEnviar, Campo } from "@/components/ui";

// A pessoa chega aqui pelo link do e-mail de "esqueci a senha" (já com sessão ativa).
export default function RedefinirSenhaPage() {
  const [estado, acao] = useActionState<EstadoForm, FormData>(redefinirSenha, {});

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Criar nova senha</h1>
        <p className="text-sm text-slate-600">Escolha uma senha nova para sua conta.</p>
      </div>

      <form action={acao} className="space-y-4">
        {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
        <Campo
          label="Nova senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          dica="Mínimo de 8 caracteres."
        />
        <Campo
          label="Confirme a nova senha"
          name="confirmar"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <BotaoEnviar carregando="Salvando...">Salvar nova senha</BotaoEnviar>
      </form>
    </div>
  );
}
