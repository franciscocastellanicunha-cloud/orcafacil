"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/admin", rotulo: "Início" },
  { href: "/admin/fornecedor", rotulo: "Fornecedor" },
  { href: "/admin/documentos", rotulo: "Documentos" },
  { href: "/admin/aceites", rotulo: "Aceites" },
  { href: "/admin/cobrancas", rotulo: "Cobranças" },
  { href: "/admin/cancelamentos", rotulo: "Cancelamentos" },
  { href: "/admin/pedidos", rotulo: "Pedidos" },
  { href: "/admin/registro", rotulo: "Registro" },
];

export function MenuAdmin() {
  const pathname = usePathname();
  return (
    <nav aria-label="Área administrativa" className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 pb-2">
      {ITENS.map((i) => {
        const ativo = i.href === "/admin" ? pathname === i.href : pathname?.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={ativo ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold ${ativo ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
