import { Suspense } from "react";
import Link from "next/link";
import { Aviso } from "@/components/ui";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { buscarPlano } from "@/lib/assinatura/plano";
import { createClient } from "@/lib/supabase/server";
import { JanelaLimite } from "../../assinatura/janela-limite";
import { PONTOS_DE_PARTIDA } from "@/lib/orcamento/pontos-de-partida";

export const metadata = { title: "Novo orçamento | OrçaSempre" };

export default function NovoOrcamentoPage({ searchParams }: PageProps<"/painel/orcamentos/novo">) {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/orcamentos" className="text-sm font-medium text-blue-700 hover:underline">
          ← Orçamentos
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Como você quer cobrar?</h1>
      </div>

      <Suspense>
        <AvisoErro searchParams={searchParams} />
        <ConferirLimite searchParams={searchParams} />
      </Suspense>

      <div className="grid gap-3 sm:grid-cols-3">
        {/* Escolher a forma de cobrar leva à montagem: 1) serviços  2) materiais. */}
        {PONTOS_DE_PARTIDA.map((p) => (
          <Link
            key={p.id}
            href={`/painel/orcamentos/novo/montar?ponto=${p.id}`}
            className="flex h-full min-h-28 w-full flex-col items-start gap-1 rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-200 transition hover:ring-2 hover:ring-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="text-3xl" aria-hidden>
              {p.icone}
            </span>
            <span className="text-lg font-bold text-slate-900">{p.titulo}</span>
            <span className="text-sm text-slate-600">{p.descricao}</span>
          </Link>
        ))}
      </div>

      <p className="text-center text-sm text-slate-600">Você pode misturar formas de cobrança nos itens depois.</p>

      <div className="text-center">
        <Link href="/painel/orcamentos/novo/montar" className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium text-blue-700 hover:underline">
          Começar sem escolher
        </Link>
      </div>
    </div>
  );
}

async function AvisoErro({ searchParams }: Pick<PageProps<"/painel/orcamentos/novo">, "searchParams">) {
  const { erro } = await searchParams;
  if (!erro) return null;
  return (
    <Aviso tipo="erro">
      Não foi possível criar o orçamento. Se for a primeira vez, rode o SQL 003_orcamentos.sql no Supabase.
    </Aviso>
  );
}

// Já usou os 5 grátis e não tem assinatura em dia: a janela de assinar aparece por cima.
// (A trava de verdade é no banco; isto só avisa antes de o eletricista montar o orçamento.)
async function ConferirLimite({ searchParams }: Pick<PageProps<"/painel/orcamentos/novo">, "searchParams">) {
  const { limite } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const plano = await buscarPlano(supabase, user.id, hojeEmBrasilia());
  if (!limite && (!plano || plano.podeCriar)) return null;
  return <JanelaLimite />;
}
