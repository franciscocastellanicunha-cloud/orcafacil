import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buscarDadosEmpresa, type DadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";
import { CabecalhoEmpresa } from "@/components/cabecalho-empresa";
import { EmpresaForm } from "./empresa-form";

export const metadata = { title: "Dados da Empresa | OrçaSempre" };

export default function DadosEmpresaPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/negocio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Meu negócio
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Dados da Empresa</h1>
        <p className="text-sm text-slate-600">
          Cadastre seus dados profissionais para que sejam preenchidos automaticamente em todos os seus
          orçamentos.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
          <Conteudo />
        </Suspense>
      </section>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Conta sem perfil (criada antes da tabela existir): começa vazio; salvar cria o perfil.
  const dados: DadosEmpresa = (await buscarDadosEmpresa(supabase, user.id)) ?? {
    logoUrl: null,
    nomeEmpresa: "",
    documentoTipo: "cnpj",
    documento: "",
    instagram: "",
    responsavel: "",
    telefone: "",
    emailComercial: user.email ?? "",
  };

  return (
    <>
      {dados.nomeEmpresa && (
        <div className="mb-6 border-b border-slate-100 pb-6">
          <p className="mb-3 text-sm font-medium text-slate-700">É assim que aparece no topo de cada orçamento:</p>
          <CabecalhoEmpresa dados={dados} />
        </div>
      )}
      <EmpresaForm dados={dados} />
    </>
  );
}
