import Link from "next/link";

// Links dos documentos legais. Fica no rodapé de todas as telas (não sai no PDF).
export function RodapeLegal({ className = "" }: { className?: string }) {
  const links = [
    { href: "/termos", rotulo: "Termos de Uso" },
    { href: "/privacidade", rotulo: "Privacidade" },
    { href: "/cancelamento", rotulo: "Cancelamento" },
    { href: "/sobre", rotulo: "Sobre o OrçaSempre" },
  ];
  return (
    <footer className={`print:hidden ${className}`}>
      <nav aria-label="Documentos" className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-sm">
        {links.map((l, i) => (
          <span key={l.href} className="flex items-center gap-x-1">
            {i > 0 && (
              <span aria-hidden className="text-slate-400">
                ·
              </span>
            )}
            <Link href={l.href} className="inline-flex min-h-11 items-center px-1.5 font-medium text-slate-600 hover:text-blue-700 hover:underline">
              {l.rotulo}
            </Link>
          </span>
        ))}
      </nav>
    </footer>
  );
}
