"use client";

import { useState, useTransition } from "react";
import { excluirOrcamento } from "./actions";

// Lixeira ao lado de cada orçamento da lista. Pede confirmação antes de apagar.
export function BotaoExcluirOrcamento({ id, nome }: { id: string; nome: string }) {
  const [excluindo, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  function excluir() {
    if (!window.confirm(`Excluir o orçamento de "${nome}"?\n\nIsso não pode ser desfeito.`)) return;
    setErro(undefined);
    iniciar(async () => {
      const r = await excluirOrcamento(id);
      if (!r.ok) setErro(r.mensagem);
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-center justify-center">
      <button
        type="button"
        onClick={excluir}
        disabled={excluindo}
        aria-label={`Excluir o orçamento de ${nome}`}
        title="Excluir orçamento"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-wait disabled:opacity-50"
      >
        {excluindo ? "…" : "🗑"}
      </button>
      {erro && <span className="max-w-24 text-center text-[11px] leading-tight text-red-700">{erro}</span>}
    </div>
  );
}
