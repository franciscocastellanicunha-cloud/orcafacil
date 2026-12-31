import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { ANUAL_POR_MES_CENTAVOS, DESCONTO_ANUAL_PERCENTUAL, PERIODOS, buscarPlano, ehPeriodo, type Periodo } from "@/lib/assinatura/plano";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";
import { FormAssinar } from "./form-assinar";

export const metadata = { title: "Assinar | OrçaSempre" };

const BENEFICIOS = [
  "Orçamentos ilimitados",
  "Sem a marca “Feito com OrçaSempre” nos novos orçamentos",
  "Agenda, financeiro, materiais e tudo o mais continuam liberados",
];

export default function AssinarPage({ searchParams }: PageProps<"/painel/assinatura/assinar">) {
  return (
    <div className="space-y-4">
      <Link href="/painel/orcamentos" className="text-sm font-medium text-blue-700 hover:underline">
        ← Orçamentos
      </Link>

      {/* Resumo do plano */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h1 className="text-2xl font-bold text-slate-900">OrçaSempre ilimitado</h1>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <p className="text-3xl font-bold text-slate-900">
            {formatarDinheiro(PERIODOS.mensal.centavos)} <span className="text-base font-medium text-slate-600">por mês</span>
          </p>
          <p className="text-slate-700">
            ou <strong>{formatarDinheiro(PERIODOS.anual.centavos)} por ano</strong> ({formatarDinheiro(ANUAL_POR_MES_CENTAVOS)}/mês,{" "}
            {DESCONTO_ANUAL_PERCENTUAL}% de desconto)
          </p>
        </div>
        <ul className="space-y-1.5">
          {BENEFICIOS.map((b) => (
            <li key={b} className="flex gap-2 text-slate-800">
              <span className="font-bold text-green-700" aria-hidden>
                ✓
              </span>
              {b}
            </li>
          ))}
        </ul>
      </section>

      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: PageProps<"/painel/assinatura/assinar">["searchParams"] }) {
  const pedido = (await searchParams).periodo;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const plano = await buscarPlano(supabase, user.id, hojeEmBrasilia());

  // Período e "pago até" atuais (sem o 011, todo mundo é mensal).
  const { data: atual, error: semAnual } = await supabase.from("assinaturas").select("periodo, pago_ate").eq("usuario_id", user.id).maybeSingle();
  const periodoAtual: Periodo = !semAnual && ehPeriodo(atual?.periodo) ? atual.periodo : "mensal";
  const pagoAte = semAnual ? null : ((atual?.pago_ate as string | null) ?? null);

  // Mensal em dia pode mudar para o anual (começa quando o mês pago acabar).
  const podeTrocar = plano?.estado === "ativa" && periodoAtual === "mensal" && !semAnual;
  if (plano && plano.estado === "ativa" && !podeTrocar) {
    return (
      <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-green-800">
        Você já é assinante. Veja os detalhes em{" "}
        <Link href="/painel/assinatura" className="font-semibold underline">
          Minha assinatura
        </Link>
        .
      </p>
    );
  }

  // Já preenche com os Dados da Empresa (dá para mudar).
  const empresa = await buscarDadosEmpresa(supabase, user.id);
  const periodoInicial: Periodo = podeTrocar ? "anual" : ehPeriodo(pedido) ? pedido : "mensal";
  return (
    <FormAssinar
      periodoInicial={periodoInicial}
      trocaDe={podeTrocar ? periodoAtual : undefined}
      pagoAte={podeTrocar ? pagoAte : null}
      inicial={{
        nome: empresa?.responsavel || empresa?.nomeEmpresa || "",
        email: empresa?.emailComercial || user.email || "",
        documento: empresa?.documento || "",
      }}
    />
  );
}
