import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sair } from "@/app/auth/actions";
import { RodapeLegal } from "@/components/rodape-legal";
import { Logo } from "@/components/ui";
import { aceitesPendentes, buscarDocumento, dataBRDeInstante } from "@/lib/legal/dados";
import { createClient } from "@/lib/supabase/server";
import { FormAceite } from "./form-aceite";

export const metadata = { title: "Aceite dos documentos | OrçaSempre" };

// Primeiro acesso (conta pelo Google ou antiga) ou nova versão relevante dos documentos.
export default function AceitePage() {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="mb-6">
        <Logo />
      </div>
      <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
          <Conteudo />
        </Suspense>
      </div>
      <RodapeLegal className="mt-4" />
    </main>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const pendentes = await aceitesPendentes(supabase);
  if (!pendentes || pendentes.length === 0) redirect("/painel");

  const { count } = await supabase.from("aceites").select("id", { count: "exact", head: true }).eq("usuario_id", user.id);
  const novaVersao = !!count;
  const docs = await Promise.all(pendentes.map((t) => buscarDocumento(supabase, t === "termos" ? "termos" : "privacidade")));

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-slate-900">{novaVersao ? "Atualizamos nossos documentos" : "Antes de começar"}</h1>
        <p className="text-sm text-slate-700">
          {novaVersao
            ? "Houve uma mudança importante. Leia e aceite a nova versão para continuar usando o OrçaSempre."
            : "Leia os documentos abaixo e confirme para usar o OrçaSempre."}
        </p>
      </div>

      {novaVersao && (
        <ul className="space-y-2 text-sm">
          {docs.map((d) =>
            d ? (
              <li key={d.id} className="rounded-lg bg-blue-50 px-3 py-2 text-blue-950 ring-1 ring-blue-100">
                <strong>
                  {d.titulo}, versão {d.versao}
                </strong>{" "}
                ({dataBRDeInstante(d.publicadoEm)})
                {d.resumoMudancas && <span className="block">O que mudou: {d.resumoMudancas}</span>}
              </li>
            ) : null,
          )}
        </ul>
      )}

      <FormAceite />

      <form action={sair} className="text-center">
        <button className="min-h-11 text-sm font-medium text-slate-600 hover:underline">Não concordo, sair</button>
      </form>
      <p className="text-center text-xs text-slate-600">
        Se não concordar, você pode{" "}
        <Link href="/painel/assinatura/cancelar" className="underline">
          cancelar a assinatura
        </Link>{" "}
        e{" "}
        <Link href="/painel/meus-dados" className="underline">
          pedir a exclusão dos seus dados
        </Link>
        .
      </p>
    </>
  );
}
