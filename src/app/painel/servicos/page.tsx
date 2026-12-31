import { Suspense } from "react";
import { redirect } from "next/navigation";
import { listarCatalogo } from "@/lib/catalogo/dados";
import { createClient } from "@/lib/supabase/server";
import { TopoPrecos } from "../abas-precos";
import { Catalogo } from "./catalogo";

export const metadata = { title: "Preços dos serviços | OrçaSempre" };

export default function ServicosPage() {
  return (
    <div className="space-y-4">
      <TopoPrecos atual="servicos" />
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
        Valores de referência para o DF. São só uma sugestão: ajuste para o seu preço.
      </p>
      <Suspense fallback={<p className="text-slate-600">Carregando serviços...</p>}>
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

  const servicos = await listarCatalogo(supabase, user.id);
  if (servicos === null) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
        Não foi possível carregar o catálogo. Se for a primeira vez, rode no Supabase o 004_catalogo.sql e depois o
        004_catalogo_seed.sql.
      </p>
    );
  }
  return <Catalogo servicos={servicos} />;
}
