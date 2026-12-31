import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { createClient } from "@/lib/supabase/server";
import { AvisoSemSql } from "../componentes";
import { FormAjustes } from "./form-ajustes";

export const metadata = { title: "Ajustes do financeiro | OrçaSempre" };

export default function AjustesPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/financeiro" className="text-sm font-medium text-blue-700 hover:underline">
          ← Financeiro
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Ajustes do financeiro</h1>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const dados = await carregarFinanceiro(supabase, user.id);
  if (!dados) return <AvisoSemSql />;
  return <FormAjustes ajustes={dados.ajustes} />;
}
