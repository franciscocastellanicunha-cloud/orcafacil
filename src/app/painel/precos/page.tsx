import { Suspense } from "react";
import { redirect } from "next/navigation";
import { listarPrecosMateriais } from "@/lib/materiais/dados";
import { createClient } from "@/lib/supabase/server";
import { TopoPrecos } from "../abas-precos";
import { ListaPrecos } from "./lista-precos";

export const metadata = { title: "Preços dos materiais | OrçaSempre" };

export default function MeusPrecosPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando preços...</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const precos = await listarPrecosMateriais(supabase, user.id);

  return (
    <div className="space-y-4">
      <TopoPrecos atual="materiais" />
      <div>
        <p className="text-sm text-slate-600">
          O último preço que você usou em cada material. Ele já vem preenchido quando você adiciona o material num orçamento.
        </p>
      </div>
      {precos === null ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          Não foi possível carregar. Se for a primeira vez, rode o SQL 006_materiais.sql no Supabase.
        </p>
      ) : (
        <ListaPrecos precos={precos} />
      )}
    </div>
  );
}
