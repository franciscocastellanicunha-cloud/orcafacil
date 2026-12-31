import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sair } from "@/app/auth/actions";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Meu negócio | OrçaSempre" };

// Tudo o que se configura uma vez: dados da empresa e preços.
export default function MeuNegocioPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Meu negócio</h1>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function Opcao({ href, icone, titulo, texto, extra }: { href: string; icone: string; titulo: string; texto: string; extra?: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-slate-50">
      <span className="text-2xl" aria-hidden>
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900">{titulo}</span>
        <span className="block text-sm text-slate-600">{texto}</span>
        {extra}
      </span>
      <span className="text-slate-500" aria-hidden>
        ›
      </span>
    </Link>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [dados, { data: admin }] = await Promise.all([buscarDadosEmpresa(supabase, user.id), supabase.rpc("eh_admin")]);
  const incompleto = !dados || !dados.nomeEmpresa || !dados.documento || !dados.logoUrl;

  return (
    <>
      <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <Opcao
          href="/painel/empresa"
          icone="🏢"
          titulo="Dados da Empresa"
          texto="Logo, nome, CPF/CNPJ e contatos que saem nos orçamentos"
          extra={
            incompleto ? (
              <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                Falta completar
              </span>
            ) : (
              <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                ✓ Completo
              </span>
            )
          }
        />
        <Opcao
          href="/painel/negocio/pagamento"
          icone="💳"
          titulo="Pagamento e PDF"
          texto="Pix, dados bancários, validade, cor e opções do PDF dos orçamentos"
        />
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-slate-600">Meus preços</h2>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <Opcao href="/painel/servicos" icone="🛠️" titulo="Serviços" texto="Seus preços Simples, Médio e Complexo de cada serviço" />
          <Opcao href="/painel/precos" icone="🧰" titulo="Materiais" texto="O último preço que você usou em cada material" />
        </div>
      </section>

      <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <Opcao href="/painel/assinatura" icone="⭐" titulo="Minha assinatura" texto="Plano, próxima cobrança, pagamentos e cancelamento" />
        <Opcao href="/painel/meus-dados" icone="🔒" titulo="Privacidade e meus dados" texto="Documentos, o que você aceitou e pedidos sobre seus dados" />
        {admin && <Opcao href="/admin" icone="🛠️" titulo="Área administrativa" texto="Fornecedor, documentos, aceites, cobranças e pedidos" />}
      </section>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <p className="px-4 pt-3 text-sm text-slate-600">Conectado como {user.email}</p>
        <form action={sair} className="p-2">
          <button className="min-h-12 w-full rounded-lg px-3 text-left font-medium text-red-700 hover:bg-red-50">Sair da conta</button>
        </form>
      </section>
    </>
  );
}
