"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { statusAtivo } from "@/lib/agenda/tipos";
import { mudarStatus } from "../actions";

const botao = "flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold transition disabled:opacity-60";

export function BotoesStatus({ id, status }: { id: string; status: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState(false);

  function mudar(novo: "concluido" | "cancelado" | "agendado") {
    if (novo === "cancelado" && !window.confirm("Cancelar este compromisso?")) return;
    setErro(false);
    iniciar(async () => {
      const r = await mudarStatus(id, novo);
      if (!r.ok) setErro(true);
    });
  }

  return (
    <div className="space-y-2">
      {statusAtivo(status) ? (
        <>
          <button type="button" disabled={pendente} onClick={() => mudar("concluido")} className={`${botao} bg-green-600 text-white hover:bg-green-700`}>
            ✓ Marcar como concluído
          </button>
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/painel/agenda/${id}/editar?remarcar=1`} className={`${botao} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}>
              Remarcar
            </Link>
            <button type="button" disabled={pendente} onClick={() => mudar("cancelado")} className={`${botao} border border-red-200 bg-white text-red-700 hover:bg-red-50`}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <button type="button" disabled={pendente} onClick={() => mudar("agendado")} className={`${botao} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}>
          ↺ Voltar para agendado
        </button>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          Não foi possível atualizar. Tente de novo.
        </p>
      )}
    </div>
  );
}
