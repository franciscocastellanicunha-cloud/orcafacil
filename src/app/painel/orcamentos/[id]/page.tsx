import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { listarCatalogo } from "@/lib/catalogo/dados";
import { listarPrecosMateriais, porChave } from "@/lib/materiais/dados";
import { buscarOrcamento } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { EditorOrcamento } from "./editor-orcamento";

export const metadata = { title: "Orçamento | OrçaSempre" };

export default function OrcamentoPage({ params }: PageProps<"/painel/orcamentos/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando orçamento...</p>}>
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

  const [orcamento, catalogo, precosMateriais] = await Promise.all([
    buscarOrcamento(supabase, user.id, id),
    listarCatalogo(supabase, user.id),
    listarPrecosMateriais(supabase, user.id),
  ]);
  // Orçamento de outro usuário (ou inexistente) cai aqui: a segurança do banco não devolve nada.
  if (!orcamento) notFound();

  // Sem catálogo (ex.: SQL 004 ainda não rodou), o orçamento continua funcionando sem o botão do catálogo.
  return <EditorOrcamento orcamento={orcamento} catalogo={catalogo ?? []} precosMateriais={porChave(precosMateriais ?? [])} />;
}
