"use client";

// Indicador das etapas de um orçamento já criado: 1. Itens e cliente → 2. Finalizar.
// Cada etapa é um botão: quem usa decide o que fazer antes de trocar (ex.: salvar).
export function EtapasOrcamento({ atual, onIr, ocupado }: { atual: 1 | 2; onIr: (etapa: 1 | 2) => void; ocupado?: boolean }) {
  const etapas = [
    { n: 1 as const, rotulo: "Itens e cliente" },
    { n: 2 as const, rotulo: "Finalizar" },
  ];
  return (
    <nav aria-label="Etapas do orçamento" className="grid grid-cols-2 rounded-lg bg-slate-200 p-1 text-sm font-medium">
      {etapas.map((e) => (
        <button
          key={e.n}
          type="button"
          aria-current={atual === e.n ? "step" : undefined}
          disabled={ocupado}
          onClick={() => atual !== e.n && onIr(e.n)}
          className={`min-h-11 rounded-md disabled:cursor-wait ${atual === e.n ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
        >
          {e.n}. {e.rotulo}
        </button>
      ))}
    </nav>
  );
}
