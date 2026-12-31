import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { listarCatalogo } from "@/lib/catalogo/dados";
import { listarPrecosMateriais, porChave } from "@/lib/materiais/dados";
import { PONTOS_DE_PARTIDA } from "@/lib/orcamento/pontos-de-partida";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { buscarPlano } from "@/lib/assinatura/plano";
import { createClient } from "@/lib/supabase/server";
import { MontarOrcamento } from "./montar-orcamento";

export const metadata = { title: "Novo orçamento | OrçaSempre" };

// /painel/orcamentos/novo/montar?ponto=ponto|empreita|metro_quadrado
export default function MontarOrcamentoPage({ searchParams }: PageProps<"/painel/orcamentos/novo/montar">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando serviços...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/painel/orcamentos/novo/montar">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { ponto } = await searchParams;
  const pontoValido = PONTOS_DE_PARTIDA.find((p) => p.id === ponto)?.id ?? null;

  const [catalogo, precos, plano] = await Promise.all([
    listarCatalogo(supabase, user.id),
    listarPrecosMateriais(supabase, user.id),
    buscarPlano(supabase, user.id, hojeEmBrasilia()),
  ]);
  if (!catalogo) {
    return (
      <div className="space-y-3">
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          Não foi possível carregar a lista de serviços. Se for a primeira vez, rode o SQL 004_catalogo.sql no Supabase.
        </p>
        <Link href="/painel/orcamentos/novo" className="text-sm font-medium text-blue-700 hover:underline">
          ← Voltar
        </Link>
      </div>
    );
  }

  return (
    <MontarOrcamento ponto={pontoValido} catalogo={catalogo} precos={porChave(precos ?? [])} semLimite={plano ? !plano.podeCriar : false} />
  );
}
