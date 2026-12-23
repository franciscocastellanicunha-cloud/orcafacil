import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { buscarPlano } from "@/lib/assinatura/plano";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";
import { FormAssinar } from "./form-assinar";

export const metadata = { title: "Assinar | OrçaFácil" };

const BENEFICIOS = [
  "Orçamentos ilimitados",
  "Sem a marca “Feito com OrçaFácil” nos novos orçamentos",
  "Agenda, financeiro, materiais e tudo o mais continuam liberados",
];

export default function AssinarPage() {
  return (
    <div className="space-y-4">
      <Link href="/painel/orcamentos" className="text-sm font-medium text-blue-700 hover:underline">
        ← Orçamentos
      </Link>

      {/* Resumo do plano */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h1 className="text-2xl font-bold text-slate-900">OrçaFácil ilimitado</h1>
        <p className="text-3xl font-bold text-slate-900">
          R$ 39,99 <span className="text-base font-medium text-slate-600">por mês</span>
        </p>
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
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const plano = await buscarPlano(supabase, user.id, hojeEmBrasilia());
  if (plano && plano.estado === "ativa") {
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
  return (
    <FormAssinar
      inicial={{
        nome: empresa?.responsavel || empresa?.nomeEmpresa || "",
        email: empresa?.emailComercial || user.email || "",
        documento: empresa?.documento || "",
      }}
    />
  );
}
