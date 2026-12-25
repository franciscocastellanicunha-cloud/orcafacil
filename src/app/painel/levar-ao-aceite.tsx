"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// Quem ainda não aceitou pode abrir só o que precisa para sair sem aceitar:
// cancelar a assinatura e pedir a exclusão dos dados.
const LIBERADAS = ["/painel/assinatura", "/painel/meus-dados"];

export function LevarAoAceite({ pendente }: { pendente: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const liberada = LIBERADAS.some((r) => pathname === r || pathname?.startsWith(r + "/"));
  useEffect(() => {
    if (pendente && !liberada) router.replace("/aceite");
  }, [pendente, liberada, router]);
  return null;
}
