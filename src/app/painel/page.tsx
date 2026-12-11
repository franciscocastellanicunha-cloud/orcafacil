import { Suspense } from "react";
import { redirect } from "next/navigation";
import { sair } from "@/app/auth/actions";
import { Logo } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Painel | OrçaFácil" };

// Primeira tela depois do login. Por enquanto só confirma que o login funciona;
// o dashboard de verdade (Módulo 1) entra aqui depois.
export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="min-h-full flex-1 bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
        <Logo />
        <form action={sair}>
          <button className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            Sair
          </button>
        </form>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        {/* Os dados do usuário dependem da sessão, então carregam dentro do Suspense. */}
        <Suspense fallback={<p className="text-slate-500">Carregando...</p>}>
          <ConteudoPainel searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function ConteudoPainel({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // A política de segurança (RLS) garante que só vem o perfil do próprio usuário.
  const { data: perfil } = await supabase
    .from("perfis")
    .select("nome, telefone, empresa")
    .eq("id", user.id)
    .maybeSingle();

  const { senha } = await searchParams;
  const nome = perfil?.nome || user.email;

  return (
    <>
      {senha === "alterada" && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
          Senha alterada com sucesso.
        </p>
      )}

      <h1 className="text-2xl font-bold text-slate-900">Olá, {nome}!</h1>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-3 font-semibold text-slate-900">Seus dados</h2>
        {perfil ? (
          <dl className="grid gap-2 text-sm sm:grid-cols-[140px_1fr]">
            <dt className="text-slate-500">Nome</dt>
            <dd className="text-slate-900">{perfil.nome || "—"}</dd>
            <dt className="text-slate-500">Telefone</dt>
            <dd className="text-slate-900">{perfil.telefone || "—"}</dd>
            <dt className="text-slate-500">Empresa</dt>
            <dd className="text-slate-900">{perfil.empresa || "—"}</dd>
            <dt className="text-slate-500">E-mail</dt>
            <dd className="text-slate-900">{user.email}</dd>
          </dl>
        ) : (
          <p className="text-sm text-amber-700">
            Perfil não encontrado. Rode o SQL de supabase/migrations no Supabase.
          </p>
        )}
      </section>
    </>
  );
}
