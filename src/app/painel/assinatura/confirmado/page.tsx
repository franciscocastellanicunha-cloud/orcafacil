import Link from "next/link";

export const metadata = { title: "Pagamento confirmado | OrçaSempre" };

// Só chega aqui quando o aviso do Asaas já liberou o acesso (a tela "aguardando" confere antes).
export default function ConfirmadoPage() {
  return (
    <section className="space-y-4 rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
      <p className="text-5xl" aria-hidden>
        🎉
      </p>
      <h1 className="text-2xl font-bold text-slate-900">Pagamento confirmado!</h1>
      <p className="text-slate-700">Agora você cria orçamentos ilimitados, sem a marca do plano grátis.</p>
      <Link
        href="/painel/orcamentos/novo"
        className="flex min-h-14 w-full items-center justify-center rounded-xl bg-blue-700 text-lg font-semibold text-white hover:bg-blue-800"
      >
        + Criar orçamento
      </Link>
      <Link href="/painel/assinatura" className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-blue-700 hover:underline">
        Ver minha assinatura
      </Link>
    </section>
  );
}
