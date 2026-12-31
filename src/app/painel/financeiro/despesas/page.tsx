import { Suspense } from "react";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { carregarNotas } from "@/lib/financeiro/notas-dados";
import { ehUnidadeNota, type UnidadeNota } from "@/lib/financeiro/notas";
import { listarPrecosMateriais } from "@/lib/materiais/dados";
import { chaveMaterial, unidadeDoMaterial } from "@/lib/materiais/materiais";
import { MATERIAIS_SUGERIDOS } from "@/lib/materiais/materiais-sugeridos";
import { createClient } from "@/lib/supabase/server";
import { AbasFinanceiro, AvisoSemSql } from "../componentes";
import { Despesas } from "./despesas";

export const metadata = { title: "Despesas | OrçaSempre" };

export default function DespesasPage({ searchParams }: PageProps<"/painel/financeiro/despesas">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
      <AbasFinanceiro />
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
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

  const [dados, notas, precos] = await Promise.all([
    carregarFinanceiro(supabase, user.id),
    carregarNotas(supabase, user.id),
    listarPrecosMateriais(supabase, user.id),
  ]);
  if (!dados) return <AvisoSemSql />;

  // Sugestões de material ao anotar a nota: os seus preços salvos e os materiais do catálogo.
  const sugestoes = new Map<string, { nome: string; unidade: UnidadeNota }>();
  for (const p of precos ?? []) sugestoes.set(chaveMaterial(p.nome), { nome: p.nome, unidade: ehUnidadeNota(p.unidade) ? p.unidade : "unidade" });
  for (const s of MATERIAIS_SUGERIDOS)
    for (const m of s.materiais) {
      const chave = chaveMaterial(m.nome);
      const u = unidadeDoMaterial(m);
      if (!sugestoes.has(chave)) sugestoes.set(chave, { nome: m.nome, unidade: ehUnidadeNota(u) ? u : "unidade" });
    }
  const sugestoesMateriais = [...sugestoes.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const obraInicial = typeof obra === "string" && dados.obras.some((o) => o.id === obra) ? obra : null;
  return <Despesas despesas={dados.despesas} obras={dados.obras} hoje={hojeEmBrasilia()} abrirNova={nova === "1"} obraInicial={obraInicial} notas={notas} sugestoesMateriais={sugestoesMateriais} />;
}
