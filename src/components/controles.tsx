"use client";

// Controles pequenos e grandes o bastante para o dedo (mínimo 44px de altura).
import type { ReactNode } from "react";

export const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

// Liga/desliga com o texto ao lado; a linha inteira é tocável.
export function Interruptor({
  ligado,
  onMudar,
  children,
  dica,
}: {
  ligado: boolean;
  onMudar: (v: boolean) => void;
  children: ReactNode;
  dica?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={() => onMudar(!ligado)}
      className="flex min-h-12 w-full items-center gap-3 rounded-lg py-1 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-slate-900">{children}</span>
        {dica && <span className="block text-sm text-slate-500">{dica}</span>}
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${ligado ? "bg-blue-700" : "bg-slate-300"}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${ligado ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

// Escolha entre poucas opções lado a lado (ex.: R$ | %).
export function Segmentado<T extends string>({
  valor,
  opcoes,
  onMudar,
  rotulo,
}: {
  valor: T;
  opcoes: { valor: T; rotulo: string }[];
  onMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex shrink-0 rounded-lg bg-slate-100 p-1">
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onMudar(o.valor)}
          className={`min-h-10 min-w-12 flex-1 rounded-md px-3 text-sm font-semibold transition ${
            valor === o.valor ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

// Campo de valor com "R$" (ou "%") dentro.
export function CampoNumero({
  valor,
  onMudar,
  prefixo,
  sufixo,
  erro,
  rotulo,
  placeholder = "0,00",
  inputMode = "decimal",
}: {
  valor: string;
  onMudar: (v: string) => void;
  prefixo?: string;
  sufixo?: string;
  erro?: string;
  rotulo: string;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="relative">
        {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">{prefixo}</span>}
        <input
          aria-label={rotulo}
          value={valor}
          onChange={(e) => onMudar(e.target.value.replace(/[^\d.,]/g, ""))}
          inputMode={inputMode}
          placeholder={placeholder}
          className={`${inputBase} ${prefixo ? "pl-10" : ""} ${sufixo ? "pr-9" : ""} ${erro ? "border-red-400" : "border-slate-300"}`}
        />
        {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">{sufixo}</span>}
      </div>
      {erro && <span className="mt-1 block text-xs text-red-700">{erro}</span>}
    </div>
  );
}
