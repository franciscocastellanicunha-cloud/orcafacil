import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { categoriaDespesa, lucroDaObra } from "@/lib/financeiro/financeiro";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { AvisoSemSql } from "../../componentes";

export const metadata = { title: "Lucro da obra | OrçaSempre" };

export default function ObraPage({ params }: PageProps<"/painel/financeiro/obras/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/painel/financeiro/obras/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const dados = await carregarFinanceiro(supabase, user.id);
  if (!dados) return <AvisoSemSql />;
  const obra = dados.obras.find((o) => o.id === id);
  if (!obra) notFound();

  const pagamentos = dados.cobrancas.filter((c) => c.orcamentoId === id).flatMap((c) => c.pagamentos);
  const despesas = dados.despesas.filter((d) => d.orcamentoId === id);
  const l = lucroDaObra(obra.totalCentavos, pagamentos, despesas);

  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/financeiro/obras" className="text-sm font-medium text-blue-700 hover:underline">
          ← Obras
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{obra.clienteNome || "Cliente sem nome"}</h1>
        <p className="text-sm text-slate-600">Aprovada em {formatarData(obra.aprovadoEm)}</p>
      </div>

      <section className="space-y-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <dl className="space-y-1">
          <div className="flex justify-between">
            <dt className="text-slate-600">Valor cobrado</dt>
            <dd className="font-semibold">{formatarDinheiro(l.cobradoCentavos)}</dd>
          </div>
          {l.porCategoria.map((c) => (
            <div key={c.categoria} className="flex justify-between">
              <dt className="text-slate-600">
                − {categoriaDespesa(c.categoria).icone} {categoriaDespesa(c.categoria).rotulo}
              </dt>
              <dd>{formatarDinheiro(c.valorCentavos)}</dd>
            </div>
          ))}
          {l.taxasCentavos > 0 && (
            <div className="flex justify-between">
              <dt className="text-slate-600">− Taxas da maquininha</dt>
              <dd>{formatarDinheiro(l.taxasCentavos)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold">
            <dt>Lucro da obra</dt>
            <dd className={l.lucroCentavos >= 0 ? "text-green-700" : "text-red-700"}>{formatarDinheiro(l.lucroCentavos)}</dd>
          </div>
        </dl>
        {l.margem !== null && <p className="text-sm text-slate-600">Sobrou {l.margem}% do que você cobrou.</p>}
        <p className="text-sm text-slate-600">Já recebido (sem taxas): {formatarDinheiro(l.recebidoCentavos)}</p>
      </section>

      <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-900">Gastos desta obra</h2>
        {despesas.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">Nenhum gasto lançado. Lance material, combustível e ajudante para saber quanto sobrou.</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-100 text-sm">
            {despesas.map((d) => (
              <li key={d.id} className="flex justify-between gap-2 py-2">
                <span>
                  {categoriaDespesa(d.categoria).icone} {d.descricao || categoriaDespesa(d.categoria).rotulo}
                  <span className="block text-xs text-slate-600">{formatarData(d.data)}</span>
                </span>
                <span className="font-medium">{formatarDinheiro(d.valorCentavos)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href={`/painel/financeiro/despesas?obra=${id}`} className="mt-3 flex min-h-12 items-center justify-center rounded-lg bg-blue-700 font-semibold text-white hover:bg-blue-800">
          + Gasto nesta obra
        </Link>
      </section>
    </div>
  );
}
