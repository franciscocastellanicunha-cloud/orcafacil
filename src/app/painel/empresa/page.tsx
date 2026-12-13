import { Suspense } from "react";
import { redirect } from "next/navigation";
import { buscarDadosEmpresa, type DadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";
import { EmpresaForm } from "./empresa-form";

export const metadata = { title: "Dados da Empresa | OrçaFácil" };

export default function DadosEmpresaPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dados da Empresa</h1>
        <p className="text-sm text-slate-600">
          Cadastre seus dados profissionais para que sejam preenchidos automaticamente em todos os seus
          orçamentos.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <Suspense fallback={<p className="text-slate-500">Carregando...</p>}>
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

  return <EmpresaForm dados={dados} />;
}
