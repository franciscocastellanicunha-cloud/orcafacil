import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { lucroDaObra } from "@/lib/financeiro/financeiro";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { AbasFinanceiro, AvisoSemSql } from "../componentes";

export const metadata = { title: "Lucro por obra | OrçaSempre" };

export default function ObrasPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
      <AbasFinanceiro />
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Lista />
      </Suspense>
    </div>
  );
}

async function Lista() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const dados = await carregarFinanceiro(supabase, user.id);
  if (!dados) return <AvisoSemSql />;

  const obras = dados.obras.map((o) => ({
    o,
    l: lucroDaObra(
      o.totalCentavos,
      dados.cobrancas.filter((c) => c.orcamentoId === o.id).flatMap((c) => c.pagamentos),
      dados.despesas.filter((d) => d.orcamentoId === o.id),
    ),
  }));
  const comCusto = obras.filter((x) => x.l.custosCentavos > 0);
  const lucroTotal = comCusto.reduce((s, x) => s + x.l.lucroCentavos, 0);
  const cobradoTotal = comCusto.reduce((s, x) => s + x.l.cobradoCentavos, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Lucro da obra = valor cobrado − materiais − combustível − ajudante − outras despesas ligadas a ela − taxas da maquininha.
        Ao lançar uma despesa, escolha a obra.
      </p>

      {comCusto.length > 0 && cobradoTotal > 0 && (
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm text-slate-600">Nas obras com gastos lançados, sobrou em média</p>
          <p className="text-3xl font-bold text-green-700">{Math.round((lucroTotal / cobradoTotal) * 100)}%</p>
          <p className="text-sm text-slate-600">{formatarDinheiro(lucroTotal)} de lucro em {formatarDinheiro(cobradoTotal)} cobrados.</p>
        </div>
      )}

      {obras.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">
          Nenhuma obra ainda. Um orçamento vira obra quando o cliente aprova.
        </p>
      ) : (
        <ul className="space-y-2">
          {obras.map(({ o, l }) => (
            <li key={o.id}>
              <Link href={`/painel/financeiro/obras/${o.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-900">{o.clienteNome || "Cliente sem nome"}</span>
                  <span className="block text-sm text-slate-600">
                    Aprovada em {formatarData(o.aprovadoEm)} · cobrado {formatarDinheiro(l.cobradoCentavos)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {l.custosCentavos > 0 ? (
                    <>
                      <span className={`block text-lg font-bold ${l.lucroCentavos >= 0 ? "text-green-700" : "text-red-700"}`}>{formatarDinheiro(l.lucroCentavos)}</span>
                      <span className="block text-xs text-slate-600">margem {l.margem}%</span>
                    </>
                  ) : (
                    <span className="block text-xs text-slate-600">Sem gastos lançados</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
