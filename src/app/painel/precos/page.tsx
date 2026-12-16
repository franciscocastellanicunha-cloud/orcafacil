import { Suspense } from "react";
import { redirect } from "next/navigation";
import { listarPrecosMateriais } from "@/lib/materiais/dados";
import { createClient } from "@/lib/supabase/server";
import { ListaPrecos } from "./lista-precos";

export const metadata = { title: "Meus preços | OrçaFácil" };

export default function MeusPrecosPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Carregando preços...</p>}>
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
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Meus preços</h1>
        <p className="text-sm text-slate-500">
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
