"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Menu principal: 5 botões. No computador fica em cima; no celular, fixo embaixo.
// "Meu negócio" reúne o que se configura uma vez: Dados da Empresa, preços de serviços e de materiais.
const ABAS = [
  { href: "/painel", rotulo: "Início", icone: "🏠", tambem: [] },
  { href: "/painel/agenda", rotulo: "Agenda", icone: "📅", tambem: [] },
  { href: "/painel/orcamentos", rotulo: "Orçamentos", icone: "📄", tambem: [] },
  { href: "/painel/financeiro", rotulo: "Financeiro", icone: "💰", tambem: [] },
  { href: "/painel/negocio", rotulo: "Meu negócio", icone: "⚙️", tambem: ["/painel/empresa", "/painel/servicos", "/painel/precos", "/painel/assinatura", "/painel/meus-dados"] },
] as const;

const dentro = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

// "Início" só na própria página; as outras abas também nas subpáginas.
function abaAtiva(aba: (typeof ABAS)[number], pathname: string | null) {
  if (!pathname) return false;
  if (aba.href === "/painel") return pathname === "/painel";
  return dentro(pathname, aba.href) || aba.tambem.some((h) => dentro(pathname, h));
}

// Telas com botão de salvar fixo embaixo: o menu de baixo sai do caminho (elas têm "← Voltar").
function telaDeEdicao(pathname: string | null) {
  if (!pathname) return false;
  return (
    /^\/painel\/orcamentos\/[0-9a-f-]{36}(\/finalizar)?$/i.test(pathname) ||
    pathname === "/painel/agenda/novo" ||
    pathname === "/painel/orcamentos/novo/montar" ||
    /^\/painel\/agenda\/[^/]+\/editar$/.test(pathname)
  );
}

function Abas({ pathname }: { pathname: string | null }) {
  return (
    <>
      {/* Computador: abas em cima */}
      <nav className="hidden gap-1 px-6 sm:flex" aria-label="Seções do painel">
        {ABAS.map((aba) => {
          const ativa = abaAtiva(aba, pathname);
          return (
            <Link
              key={aba.href}
              href={aba.href}
              aria-current={ativa ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${
                ativa
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {aba.rotulo}
            </Link>
          );
        })}
      </nav>

      {/* Celular: barra fixa embaixo */}
      {!telaDeEdicao(pathname) && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden"
          aria-label="Seções do painel"
        >
          {ABAS.map((aba) => {
            const ativa = abaAtiva(aba, pathname);
            return (
              <Link
                key={aba.href}
                href={aba.href}
                aria-current={ativa ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.78rem] font-semibold leading-tight ${
                  ativa ? "bg-blue-50 text-blue-700" : "text-slate-700"
                }`}
              >
                <span className={`text-2xl ${ativa ? "" : "opacity-80"}`} aria-hidden>
                  {aba.icone}
                </span>
                {aba.rotulo}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

export function AbasPainel() {
  return <Abas pathname={usePathname()} />;
}

// Mostrada por um instante enquanto o endereço da página é lido (mesmas abas, sem destaque).
export function AbasCarregando() {
  return <Abas pathname={null} />;
}
