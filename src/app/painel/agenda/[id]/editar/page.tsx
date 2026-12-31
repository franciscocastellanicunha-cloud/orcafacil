import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { buscarCompromisso } from "@/lib/agenda/dados";
import { createClient } from "@/lib/supabase/server";
import { FormCompromisso } from "../../form-compromisso";
import { opcoesDeOrcamento } from "../../opcoes-orcamento";

export const metadata = { title: "Editar compromisso | OrçaSempre" };

// /painel/agenda/ID/editar            -> editar
// /painel/agenda/ID/editar?remarcar=1 -> remarcar (status vira "Remarcado")
export default function EditarCompromissoPage({ params, searchParams }: PageProps<"/painel/agenda/[id]/editar">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ params, searchParams }: Pick<PageProps<"/painel/agenda/[id]/editar">, "params" | "searchParams">) {
  const { id } = await params;
  const { remarcar } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [c, orcamentos] = await Promise.all([buscarCompromisso(supabase, user.id, id), opcoesDeOrcamento(supabase, user.id)]);
  if (!c) notFound();

  return (
    <FormCompromisso
      id={c.id}
      modo={remarcar ? "remarcar" : "editar"}
      orcamentos={orcamentos}
      inicial={{
        titulo: c.titulo,
        tipo: c.tipo,
        data: c.data,
        hora: c.hora,
        duracaoMinutos: c.duracaoMinutos,
        clienteNome: c.clienteNome,
        clienteTelefone: c.clienteTelefone,
        endereco: c.endereco,
        orcamentoId: c.orcamentoId,
        observacoes: c.observacoes,
        lembrete: c.lembrete,
      }}
    />
  );
}
