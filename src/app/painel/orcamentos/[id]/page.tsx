import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { buscarOrcamento } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { EditorOrcamento } from "./editor-orcamento";

export const metadata = { title: "Orçamento | OrçaFácil" };

export default function OrcamentoPage({ params }: PageProps<"/painel/orcamentos/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Carregando orçamento...</p>}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/painel/orcamentos/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Orçamento de outro usuário (ou inexistente) cai aqui: a segurança do banco não devolve nada.
  const orcamento = await buscarOrcamento(supabase, user.id, id);
  if (!orcamento) notFound();

  return <EditorOrcamento orcamento={orcamento} />;
}
