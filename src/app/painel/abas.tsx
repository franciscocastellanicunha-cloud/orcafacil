"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  { href: "/painel", rotulo: "Início" },
  { href: "/painel/empresa", rotulo: "Dados da Empresa" },
] as const;

export function AbasPainel() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto px-2 sm:px-6" aria-label="Seções do painel">
      {ABAS.map(({ href, rotulo }) => {
        const ativa = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativa ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              ativa
                ? "border-blue-700 text-blue-700"
                : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
            }`}
          >
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
