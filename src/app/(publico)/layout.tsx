import Link from "next/link";
import { RodapeLegal } from "@/components/rodape-legal";
import { Logo } from "@/components/ui";

// Moldura das páginas públicas (Termos, Privacidade, Cancelamento, Sobre): abrem até sem login.
export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-100 print:bg-white">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/painel" aria-label="OrçaSempre: ir para o início">
            <Logo />
          </Link>
          <Link href="/painel" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            Abrir o app
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-8">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-8 print:p-0 print:shadow-none print:ring-0">{children}</div>
      </main>
      <RodapeLegal className="pb-6" />
    </div>
  );
}
