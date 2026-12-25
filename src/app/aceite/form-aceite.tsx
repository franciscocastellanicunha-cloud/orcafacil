"use client";

import { useActionState } from "react";
import { Aviso, BotaoEnviar, CaixaAceite, LinkDocumento } from "@/components/ui";
import { aceitarDocumentos, type EstadoAceite } from "./actions";

export function FormAceite() {
  const [estado, acao] = useActionState<EstadoAceite, FormData>(aceitarDocumentos, {});
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <fieldset className="space-y-1 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
        <legend className="sr-only">Documentos</legend>
        <CaixaAceite name="aceite_termos">
          Li e aceito os <LinkDocumento href="/termos">Termos de Uso</LinkDocumento>.
        </CaixaAceite>
        <CaixaAceite name="aceite_privacidade">
          Li e estou ciente da <LinkDocumento href="/privacidade">Política de Privacidade</LinkDocumento>.
        </CaixaAceite>
      </fieldset>
      <BotaoEnviar carregando="Registrando...">Aceitar e continuar</BotaoEnviar>
    </form>
  );
}
