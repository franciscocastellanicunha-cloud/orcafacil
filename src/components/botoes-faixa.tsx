"use client";

import { useState } from "react";
import { FAIXAS, mostrarBotoesFaixa, type Faixa, type PrecosFaixas } from "@/lib/catalogo/faixas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";

// "R$ 45" quando não há centavos, "R$ 45,50" quando há.
export function dinheiroCurto(centavos: number) {
  return formatarDinheiro(centavos).replace(/,00$/, "");
}

// Botões Simples · Médio · Complexo, com o preço de cada faixa e a dica ⓘ.
// Só para o eletricista: nunca usar na tela do cliente.
export function BotoesFaixa({
  precos,
  selecionada,
  quando,
  onEscolher,
}: {
  precos: PrecosFaixas;
  selecionada: Faixa | null;
  quando: Record<Faixa, string>;
  onEscolher: (faixa: Faixa) => void;
}) {
  const [dicaAberta, setDicaAberta] = useState(false);
  if (!mostrarBotoesFaixa(precos)) return null;
  const temDica = FAIXAS.some((f) => quando[f.valor]?.trim());

  return (
    <div className="space-y-1.5">
      <div className="flex items-stretch gap-1.5">
        <div role="radiogroup" aria-label="Faixa de preço" className="grid flex-1 grid-cols-3 gap-1.5">
          {FAIXAS.map(({ valor, rotulo }) => {
            const ativa = selecionada === valor;
            return (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={ativa}
                onClick={() => onEscolher(valor)}
                className={`flex min-h-11 flex-col items-center justify-center rounded-lg border px-1 py-1 leading-tight transition ${
                  ativa
                    ? "border-blue-700 bg-blue-700 text-white shadow-sm"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                }`}
              >
                <span className={`text-xs ${ativa ? "text-blue-100" : "text-slate-600"}`}>
                  {rotulo}
                  {ativa && " ✓"}
                </span>
                <span className="text-sm font-semibold">{dinheiroCurto(precos[valor])}</span>
              </button>
            );
          })}
        </div>
        {temDica && (
          <button
            type="button"
            onClick={() => setDicaAberta((v) => !v)}
            aria-expanded={dicaAberta}
            aria-label="Quando usar cada faixa"
            className={`flex min-h-11 w-9 shrink-0 items-center justify-center rounded-lg text-lg transition ${
              dicaAberta ? "bg-slate-200 text-slate-800" : "text-slate-500 hover:bg-slate-100 hover:text-slate-600"
            }`}
          >
            ⓘ
          </button>
        )}
      </div>
      {dicaAberta && (
        <dl className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
          {FAIXAS.filter((f) => quando[f.valor]?.trim()).map((f) => (
            <div key={f.valor}>
              <dt className="inline font-semibold text-slate-800">{f.rotulo}: </dt>
              <dd className="inline">{quando[f.valor]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
