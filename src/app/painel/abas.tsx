"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  { href: "/painel", rotulo: "Início" },
  { href: "/painel/agenda", rotulo: "Agenda" },
  { href: "/painel/orcamentos", rotulo: "Orçamentos" },
  { href: "/painel/servicos", rotulo: "Serviços" },
  { href: "/painel/precos", rotulo: "Meus preços" },
  { href: "/painel/empresa", rotulo: "Dados da Empresa" },
] as const;

// "Início" só na própria página; as outras abas também nas subpáginas.
function abaAtiva(href: string, pathname: string | null) {
  if (!pathname) return false;
  return href === "/painel" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

function Abas({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex gap-1 overflow-x-auto px-2 sm:px-6" aria-label="Seções do painel">
      {ABAS.map(({ href, rotulo }) => {
        const ativa = abaAtiva(href, pathname);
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

export function AbasPainel() {
  return <Abas pathname={usePathname()} />;
}

// Mostrada por um instante enquanto o endereço da página é lido (mesmas abas, sem destaque).
export function AbasCarregando() {
  return <Abas pathname={null} />;
}
