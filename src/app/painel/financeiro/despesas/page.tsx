import { Suspense } from "react";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { createClient } from "@/lib/supabase/server";
import { AbasFinanceiro, AvisoSemSql } from "../componentes";
import { Despesas } from "./despesas";

export const metadata = { title: "Despesas | OrçaFácil" };

export default function DespesasPage({ searchParams }: PageProps<"/painel/financeiro/despesas">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
      <AbasFinanceiro />
      <Suspense fallback={<p className="text-slate-500">Carregando...</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/painel/financeiro/despesas">, "searchParams">) {
  const { nova, obra } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const dados = await carregarFinanceiro(supabase, user.id);
  if (!dados) return <AvisoSemSql />;

  const obraInicial = typeof obra === "string" && dados.obras.some((o) => o.id === obra) ? obra : null;
  return <Despesas despesas={dados.despesas} obras={dados.obras} hoje={hojeEmBrasilia()} abrirNova={nova === "1"} obraInicial={obraInicial} />;
}
