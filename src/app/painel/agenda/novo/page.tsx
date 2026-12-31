import { Suspense } from "react";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import type { DadosCompromisso } from "@/lib/agenda/regras";
import { LEMBRETE_PADRAO } from "@/lib/agenda/tipos";
import { buscarOrcamento } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { FormCompromisso } from "../form-compromisso";
import { opcoesDeOrcamento } from "../opcoes-orcamento";

export const metadata = { title: "Novo compromisso | OrçaSempre" };

export default function NovoCompromissoPage({ searchParams }: PageProps<"/painel/agenda/novo">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/painel/agenda/novo">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const idOrcamento = typeof params.orcamento === "string" ? params.orcamento : null;
  const dataPedida = typeof params.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.data) ? params.data : null;

  const [orcamento, orcamentos] = await Promise.all([
    idOrcamento ? buscarOrcamento(supabase, user.id, idOrcamento) : null,
    opcoesDeOrcamento(supabase, user.id),
  ]);

  // Vindo de "Agendar serviço" no orçamento: já traz o cliente e o vínculo.
  const inicial: DadosCompromisso = {
    titulo: orcamento?.itens[0]?.descricao ?? "",
    tipo: orcamento ? "servico" : "visita_tecnica",
    data: dataPedida ?? hojeEmBrasilia(),
    hora: "",
    duracaoMinutos: null,
    clienteNome: orcamento?.clienteNome ?? "",
    clienteTelefone: orcamento?.clienteTelefone ?? "",
    endereco: "",
    orcamentoId: orcamento?.id ?? null,
    observacoes: "",
    lembrete: LEMBRETE_PADRAO,
  };

  return <FormCompromisso id={null} inicial={inicial} modo="novo" orcamentos={orcamentos} />;
}
