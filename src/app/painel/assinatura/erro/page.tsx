import Link from "next/link";

export const metadata = { title: "Problema na assinatura | OrçaSempre" };

export default function ErroAssinaturaPage() {
  return (
    <section className="space-y-4 rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
      <p className="text-5xl" aria-hidden>
        ⚠️
      </p>
      <h1 className="text-2xl font-bold text-slate-900">Não deu para continuar o pagamento</h1>
      <p className="text-slate-700">
        Nenhum valor foi cobrado por este erro. Tente de novo em alguns minutos. Seus orçamentos e clientes continuam disponíveis.
      </p>
      <Link
        href="/painel/assinatura/assinar"
        className="flex min-h-14 w-full items-center justify-center rounded-xl bg-blue-700 text-lg font-semibold text-white hover:bg-blue-800"
      >
        Tentar de novo
      </Link>
      <Link href="/painel/orcamentos" className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-blue-700 hover:underline">
        Voltar para os orçamentos
      </Link>
    </section>
  );
}
