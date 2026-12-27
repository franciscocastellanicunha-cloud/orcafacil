"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

// Janela que aparece ao tentar criar o 6º orçamento sem assinatura.
// "Agora não": fecha (onAgoraNao) ou, sem função, volta para a lista de orçamentos.
export function JanelaLimite({ onAgoraNao }: { onAgoraNao?: () => void }) {
  const botao = useRef<HTMLAnchorElement>(null);
  useEffect(() => botao.current?.focus(), []);

  const estiloAgoraNao =
    "flex min-h-12 w-full items-center justify-center rounded-xl font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="limite-titulo"
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
      >
        <p className="text-4xl" aria-hidden>
          ⚡
        </p>
        <h2 id="limite-titulo" className="text-xl font-bold text-slate-900">
          Você usou seus 5 orçamentos grátis
        </h2>
        <p className="text-slate-700">
          Assine por <strong>R$ 39,99/mês</strong> (ou R$ 431,89/ano, com 10% de desconto) para criar orçamentos ilimitados. Seus orçamentos e clientes continuam
          disponíveis.
        </p>
        <div className="space-y-2">
          <Link
            ref={botao}
            href="/painel/assinatura/assinar"
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800"
          >
            Assinar agora
          </Link>
          {onAgoraNao ? (
            <button type="button" onClick={onAgoraNao} className={estiloAgoraNao}>
              Agora não
            </button>
          ) : (
            <Link href="/painel/orcamentos" className={estiloAgoraNao}>
              Agora não
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
