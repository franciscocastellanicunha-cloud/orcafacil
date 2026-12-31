import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buscarConfiguracoes, linksApresentacao } from "@/lib/negocio/configuracoes";
import { createClient } from "@/lib/supabase/server";
import { ConfiguracoesForm } from "./configuracoes-form";

export const metadata = { title: "Pagamento e PDF | OrçaSempre" };

// Configurações do meu negócio: dados de pagamento e padrões do orçamento/PDF.
export default function PagamentoPdfPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/negocio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Meu negócio
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Pagamento e PDF</h1>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const config = await buscarConfiguracoes(supabase, user.id);
  const paginas = await linksApresentacao(supabase, config.apresentacaoArquivos);
  return <ConfiguracoesForm config={config} paginas={paginas} />;
}
