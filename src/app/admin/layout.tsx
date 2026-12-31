import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { exigirAdmin } from "./guarda";
import { MenuAdmin } from "./menu";

export const metadata = { title: "Área administrativa | OrçaSempre" };

// Área do responsável pelo OrçaSempre. Cada página e cada ação conferem de novo se é administrador.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full flex-1 bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">Admin</span>
          </div>
          <Link href="/painel" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            Voltar ao app
          </Link>
        </div>
        <MenuAdmin />
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
          <Guarda>{children}</Guarda>
        </Suspense>
      </main>
    </div>
  );
}

async function Guarda({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return <>{children}</>;
}
