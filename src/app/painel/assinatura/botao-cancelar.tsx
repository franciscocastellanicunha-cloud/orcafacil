"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelarAssinatura } from "./actions";

// Cancelar pede confirmação (2 toques) e explica que o acesso continua até o fim do período pago.
export function BotaoCancelar({ acessoAte }: { acessoAte: string | null }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [mensagem, setMensagem] = useState<string>();
  const [ocupado, iniciar] = useTransition();

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="flex min-h-12 w-full items-center justify-center rounded-xl font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
      >
        Cancelar assinatura
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-labelledby="cancelar-titulo" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
      <p id="cancelar-titulo" className="font-semibold text-red-900">
        Cancelar a assinatura?
      </p>
      <p className="text-sm text-red-900">
        Nenhuma nova cobrança será feita.
        {acessoAte ? ` Você continua criando orçamentos ilimitados até ${acessoAte}.` : ""} Depois disso, seus orçamentos e clientes
        continuam disponíveis; só a criação de novos fica bloqueada.
      </p>
      {mensagem && (
        <p role="alert" className="text-sm font-medium text-red-800">
          {mensagem}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              const r = await cancelarAssinatura();
              if (r.ok) {
                setConfirmando(false);
                router.refresh();
              } else setMensagem(r.mensagem);
            })
          }
          className="flex min-h-12 items-center justify-center rounded-xl bg-red-700 font-semibold text-white hover:bg-red-800 disabled:opacity-70"
        >
          {ocupado ? "Cancelando..." : "Sim, cancelar"}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => setConfirmando(false)}
          className="flex min-h-12 items-center justify-center rounded-xl bg-white font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
        >
          Manter assinatura
        </button>
      </div>
    </div>
  );
}
