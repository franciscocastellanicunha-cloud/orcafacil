"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

// Botão dos cartões de ponto de partida: mostra "Criando..." enquanto o orçamento é criado.
export function BotaoPartida({ children, className }: { children: ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${className} disabled:cursor-wait disabled:opacity-60`}>
      {pending ? <span className="m-auto font-semibold text-slate-600">Criando...</span> : children}
    </button>
  );
}
