"use client";

// Botão "Ligar". No celular abre o discador. No computador (que normalmente não faz
// ligação) mostra o número grande, com botão para copiar e a opção de tentar mesmo assim.
import { useState } from "react";

const classe = "flex min-h-16 w-full flex-col items-center justify-center rounded-xl text-sm font-medium";

export function BotaoLigar({ link, numero }: { link: string | null; numero: string }) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);

  if (!link) {
    return (
      <span className={`${classe} bg-slate-100 text-slate-500`} title="Falta o telefone do cliente">
        <span className="text-xl opacity-50" aria-hidden>
          📞
        </span>
        Ligar
      </span>
    );
  }

  function ligar() {
    const celular = window.matchMedia("(pointer: coarse)").matches; // tela de toque
    if (celular) window.location.href = link!;
    else setAberto(true);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(numero);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <>
      <button type="button" onClick={ligar} className={`${classe} bg-white text-slate-800 shadow-sm ring-1 ring-slate-200 hover:ring-blue-300`}>
        <span className="text-xl" aria-hidden>
          📞
        </span>
        Ligar
      </button>

      {aberto && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setAberto(false)}>
          <div
            role="dialog"
            aria-label="Ligar para o cliente"
            className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm text-slate-600">Ligue do seu celular para</p>
            <p className="mt-1 text-3xl font-bold tracking-wide text-slate-900">{numero}</p>
            <div className="mt-4 space-y-2">
              <button type="button" onClick={copiar} className="min-h-12 w-full rounded-lg bg-blue-700 font-semibold text-white hover:bg-blue-800">
                {copiado ? "✓ Número copiado" : "Copiar número"}
              </button>
              <a href={link} className="flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 font-medium text-slate-700 hover:bg-slate-50">
                Ligar pelo computador
              </a>
              <button type="button" onClick={() => setAberto(false)} className="min-h-11 w-full rounded-lg font-medium text-slate-600 hover:bg-slate-100">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
