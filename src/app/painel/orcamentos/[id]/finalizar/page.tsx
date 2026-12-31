import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { buscarConfiguracoes, linksApresentacao } from "@/lib/negocio/configuracoes";
import { totalCliente } from "@/lib/orcamento/calculos";
import { buscarOrcamento } from "@/lib/orcamento/dados";
import { buscarFinalizacao, finalizacaoInicial } from "@/lib/orcamento/finalizacao";
import { createClient } from "@/lib/supabase/server";
import { FinalizarOrcamento } from "./finalizar-orcamento";

export const metadata = { title: "Finalizar orçamento | OrçaSempre" };

export default function FinalizarPage({ params }: PageProps<"/painel/orcamentos/[id]/finalizar">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/painel/orcamentos/[id]/finalizar">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [orcamento, linha, config] = await Promise.all([
    buscarOrcamento(supabase, user.id, id),
    buscarFinalizacao(supabase, user.id, id),
    buscarConfiguracoes(supabase, user.id),
  ]);
  if (!orcamento) notFound();

  const hoje = hojeEmBrasilia();
  const paginas = await linksApresentacao(supabase, config.apresentacaoArquivos);

  return (
    <FinalizarOrcamento
      id={orcamento.id}
      cliente={{ nome: orcamento.clienteNome, telefone: orcamento.clienteTelefone }}
      baseCentavos={totalCliente(orcamento.modo, orcamento.valorFechadoCentavos, orcamento.itens)}
      valorFechado={orcamento.modo === "valor_fechado" && orcamento.valorFechadoCentavos !== null}
      inicial={finalizacaoInicial(linha, config, hoje)}
      pagamento={config.pagamento}
      paginas={paginas}
      hoje={hoje}
      configDisponivel={config.disponivel && linha !== null}
    />
  );
}
