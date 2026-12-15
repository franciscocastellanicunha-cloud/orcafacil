import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoEmpresa } from "@/components/cabecalho-empresa";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";
import { CartaoHoje } from "./cartao-hoje";

export const metadata = { title: "Painel | OrçaFácil" };

// Primeira tela depois do login. O dashboard de verdade (Módulo 1) entra aqui depois.
// O topo (logo, abas, sair) fica em layout.tsx.
export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    // Os dados do usuário dependem da sessão, então carregam dentro do Suspense.
    <Suspense fallback={<p className="text-slate-500">Carregando...</p>}>
      <ConteudoPainel searchParams={searchParams} />
    </Suspense>
  );
}

async function ConteudoPainel({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // A política de segurança (RLS) garante que só vêm os dados do próprio usuário.
  const dados = await buscarDadosEmpresa(supabase, user.id);

  const { senha } = await searchParams;
  const nome = dados?.responsavel || user.email;
  const incompleto = !dados || !dados.nomeEmpresa || !dados.documento || !dados.logoUrl;

  return (
    <>
      {senha === "alterada" && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
          Senha alterada com sucesso.
        </p>
      )}

      <h1 className="text-2xl font-bold text-slate-900">Olá, {nome}!</h1>

      <CartaoHoje supabase={supabase} usuarioId={user.id} />

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-slate-900">Sua empresa nos orçamentos</h2>
            <p className="text-sm text-slate-500">É assim que seus dados aparecem no topo de cada orçamento.</p>
          </div>
          <Link
            href="/painel/empresa"
            className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Editar
          </Link>
        </div>

        {dados ? (
          <CabecalhoEmpresa dados={dados} />
        ) : (
          <p className="text-sm text-amber-700">
            Perfil não encontrado. Rode o SQL de supabase/migrations no Supabase.
          </p>
        )}

        {dados && incompleto && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            Complete seus{" "}
            <Link href="/painel/empresa" className="font-semibold underline">
              Dados da Empresa
            </Link>{" "}
            (logo, nome e CPF/CNPJ) para seus orçamentos saírem completos.
          </p>
        )}
      </section>
    </>
  );
}
