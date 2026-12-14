import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CabecalhoEmpresa } from "@/components/cabecalho-empresa";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { mascararTelefone } from "@/lib/formatos";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { buscarOrcamento, formatarData } from "@/lib/orcamento/dados";
import { visaoCliente } from "@/lib/orcamento/visao-cliente";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Prévia do orçamento | OrçaFácil" };

export default function PreviaPage({ params }: PageProps<"/painel/orcamentos/[id]/previa">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Carregando prévia...</p>}>
      <Previa params={params} />
    </Suspense>
  );
}

async function Previa({ params }: Pick<PageProps<"/painel/orcamentos/[id]/previa">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [orcamento, empresa] = await Promise.all([
    buscarOrcamento(supabase, user.id, id),
    buscarDadosEmpresa(supabase, user.id),
  ]);
  if (!orcamento) notFound();

  // Daqui para baixo só se usa "visao": no modo valor fechado ela não tem preço de item.
  const visao = visaoCliente(orcamento);
  const detalhado = visao.modo === "detalhado";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/painel/orcamentos/${orcamento.id}`} className="text-sm font-medium text-blue-700 hover:underline">
          ← Voltar e editar
        </Link>
        <p className="text-sm text-slate-500">
          Prévia: é assim que o cliente vê{orcamento.status === "rascunho" && " (ainda é um rascunho)"}.
        </p>
      </div>

      <article className="space-y-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-8">
        {empresa && <CabecalhoEmpresa dados={empresa} />}

        <div className="flex flex-wrap justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Orçamento</h1>
            {orcamento.clienteNome && <p className="text-slate-700">Cliente: {orcamento.clienteNome}</p>}
            {orcamento.clienteTelefone && (
              <p className="text-sm text-slate-500">{mascararTelefone(orcamento.clienteTelefone)}</p>
            )}
          </div>
          <p className="text-sm text-slate-600">Data: {formatarData(orcamento.data)}</p>
        </div>

        {visao.linhas.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum item.</p>
        ) : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {visao.linhas.map((l, i) => (
              <li key={i} className="flex gap-3 py-3">
                <span aria-hidden>{l.icone}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{l.descricao}</p>
                  <p className="text-sm text-slate-500">
                    {l.quantidade}
                    {detalhado && l.valorUnitarioCentavos != null && ` × ${formatarDinheiro(l.valorUnitarioCentavos)}`}
                  </p>
                </div>
                {detalhado && (
                  <p className="shrink-0 font-medium text-slate-900">
                    {l.subtotalCentavos != null ? formatarDinheiro(l.subtotalCentavos) : "—"}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-baseline justify-between">
          <p className="font-semibold uppercase text-slate-600">{detalhado ? "Total" : "Valor total do serviço"}</p>
          <p className="text-2xl font-bold text-slate-900">{formatarDinheiro(visao.totalCentavos)}</p>
        </div>
      </article>
    </div>
  );
}
