import { RodapeLegal } from "@/components/rodape-legal";
import { Logo } from "@/components/ui";

// Moldura das telas de login, cadastro e senha.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="mb-6">
        <Logo />
      </div>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        {children}
      </div>
      <p className="mt-6 text-center text-xs text-slate-600">
        Orçamentos profissionais para eletricistas.
      </p>
      <RodapeLegal className="mt-2" />
    </main>
  );
}
