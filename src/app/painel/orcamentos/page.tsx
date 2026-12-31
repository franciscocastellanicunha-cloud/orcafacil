import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { GRATIS_LIMITE, buscarPlano } from "@/lib/assinatura/plano";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { totaisFinais } from "@/lib/orcamento/finalizacao";
import { formatarData, listarOrcamentos } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { BotaoExcluirOrcamento } from "./botao-excluir";
import { SeloStatus } from "./selo-status";

export const metadata = { title: "Orçamentos | OrçaSempre" };

export default function OrcamentosPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Orçamentos</h1>
        <Link
          href="/painel/orcamentos/novo"
          className="flex min-h-11 items-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
        >
          + Novo orçamento
        </Link>
      </div>
      <Suspense>
        <FaixaPlano />
      </Suspense>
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

  const orcamentos = await listarOrcamentos(supabase, user.id);

  if (orcamentos === null) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
        Não foi possível carregar os orçamentos. Se for a primeira vez, rode o SQL 003_orcamentos.sql no Supabase.
      </p>
    );
  }

  const totais = await totaisFinais(supabase, user.id, orcamentos);

  if (orcamentos.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
        <p className="text-4xl">📝</p>
        <p className="mt-2 font-semibold text-slate-900">Nenhum orçamento ainda</p>
        <p className="mb-4 text-sm text-slate-600">Crie o primeiro em menos de um minuto.</p>
        <Link
          href="/painel/orcamentos/novo"
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-5 font-semibold text-white hover:bg-blue-800"
        >
          Criar orçamento
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {orcamentos.map((o) => (
        <li key={o.id} className="flex items-center gap-1 rounded-xl bg-white pr-1 shadow-sm ring-1 ring-slate-200 transition hover:ring-blue-300">
          <Link
            href={`/painel/orcamentos/${o.id}`}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{o.clienteNome || "Cliente sem nome"}</p>
              <p className="text-sm text-slate-600">
                {formatarData(o.data)} · {o.itens.length} {o.itens.length === 1 ? "item" : "itens"}
                {o.modo === "valor_fechado" && " · valor fechado"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold text-slate-900">
                {formatarDinheiro(totais.get(o.id) ?? 0)}
              </p>
              <SeloStatus status={o.status} />
            </div>
          </Link>
          <BotaoExcluirOrcamento id={o.id} nome={o.clienteNome || "Cliente sem nome"} />
        </li>
      ))}
    </ul>
  );
}

// "Você usou X de 5 orçamentos grátis" (só para quem não tem assinatura em dia).
async function FaixaPlano() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const plano = await buscarPlano(supabase, user.id, hojeEmBrasilia());
  if (!plano || plano.emDia) return null;

  const acabou = plano.gratisRestantes === 0;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 ring-1 ${
        acabou ? "bg-amber-50 ring-amber-200" : "bg-white ring-slate-200"
      }`}
    >
      <div className="min-w-0">
        <p className={`font-semibold ${acabou ? "text-amber-900" : "text-slate-900"}`}>
          Você usou {Math.min(plano.gratisUsados, GRATIS_LIMITE)} de {GRATIS_LIMITE} orçamentos grátis
        </p>
        {/* Barrinha: quanto do plano grátis já foi usado */}
        <div className="mt-1.5 h-2 w-40 overflow-hidden rounded-full bg-slate-200" aria-hidden>
          <div
            className={`h-full rounded-full ${acabou ? "bg-amber-500" : "bg-blue-600"}`}
            style={{ width: `${(Math.min(plano.gratisUsados, GRATIS_LIMITE) / GRATIS_LIMITE) * 100}%` }}
          />
        </div>
      </div>
      <Link href="/painel/assinatura/assinar" className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        {acabou ? "Assinar por R$ 39,99/mês →" : "Ver plano ilimitado →"}
      </Link>
    </div>
  );
}
