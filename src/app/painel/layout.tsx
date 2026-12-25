import { Suspense } from "react";
import { sair } from "@/app/auth/actions";
import { RodapeLegal } from "@/components/rodape-legal";
import { Logo } from "@/components/ui";
import { VigiaLembretes } from "@/components/vigia-lembretes";
import { AbasCarregando, AbasPainel } from "./abas";
import { ConferirAceite } from "./conferir-aceite";

// Moldura das telas logadas: topo com logo e menu (no celular o menu fica embaixo).
// "Sair" fica no topo no computador e em "Meu negócio" no celular.
export default function PainelLayout({ children }: LayoutProps<"/painel">) {
  return (
    <div className="min-h-full flex-1 bg-slate-100 print:bg-white">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="flex items-center justify-between px-4 py-3 sm:px-8">
          <Logo />
          <form action={sair} className="hidden sm:block">
            <button className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              Sair
            </button>
          </form>
        </div>
        <Suspense fallback={<AbasCarregando />}>
          <AbasPainel />
        </Suspense>
      </header>

      <div className="print:hidden">
        <VigiaLembretes />
      </div>
      <Suspense fallback={null}>
        <ConferirAceite />
      </Suspense>
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-28 pt-6 sm:pb-8 sm:pt-8 print:max-w-none print:p-0">
        {children}
        <RodapeLegal className="pt-6" />
      </main>
    </div>
  );
}
