"use client";

import { useState } from "react";
import { FAIXAS, mostrarBotoesFaixa, type Faixa, type PrecosFaixas } from "@/lib/catalogo/faixas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";

// "R$ 45" quando não há centavos, "R$ 45,50" quando há.
export function dinheiroCurto(centavos: number) {
  return formatarDinheiro(centavos).replace(/,00$/, "");
}

// Cor e ícone de cada faixa na dica "Quando usar cada preço".
const ESTILO_DICA: Record<Faixa, { icone: string; selo: string; fundo: string }> = {
  simples: { icone: "🟢", selo: "bg-green-100 text-green-800", fundo: "bg-green-50/60 ring-green-200" },
  medio: { icone: "🔵", selo: "bg-blue-100 text-blue-800", fundo: "bg-blue-50/60 ring-blue-200" },
  complexo: { icone: "🟠", selo: "bg-orange-100 text-orange-800", fundo: "bg-orange-50/60 ring-orange-200" },
};

// Botão que abre a dica de quando usar cada faixa (Serviços e Orçamentos usam o mesmo).
export function BotaoDicaFaixas({ aberta, onClick, curto = false }: { aberta: boolean; onClick: () => void; curto?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={aberta}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 transition ${
        aberta ? "bg-amber-100 text-amber-950 ring-amber-300" : "bg-amber-50 text-amber-900 ring-amber-200 hover:bg-amber-100"
      }`}
    >
      <span aria-hidden>💡</span>
      {curto ? "Quando usar" : "Quando usar cada preço"}
      <span aria-hidden className={`text-xs transition-transform ${aberta ? "rotate-180" : ""}`}>
        ▼
      </span>
    </button>
  );
}

// Quadro com a explicação de cada faixa, uma cor para cada.
export function PainelDicaFaixas({ quando }: { quando: Record<Faixa, string> }) {
  return (
    <ul className="space-y-2 rounded-xl bg-amber-50/50 p-2.5 ring-1 ring-amber-100">
      {FAIXAS.filter((f) => quando[f.valor]?.trim()).map((f) => {
        const e = ESTILO_DICA[f.valor];
        return (
          <li key={f.valor} className={`rounded-lg bg-white p-2.5 ring-1 ${e.fundo}`}>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${e.selo}`}>
              <span aria-hidden className="text-[10px]">{e.icone}</span>
              {f.rotulo}
            </span>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{quando[f.valor]}</p>
          </li>
        );
      })}
    </ul>
  );
}

// Botões Simples · Médio · Complexo, com o preço de cada faixa e a dica "Quando usar cada preço".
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
    <div className="space-y-2">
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
      </div>
      {temDica && <BotaoDicaFaixas aberta={dicaAberta} onClick={() => setDicaAberta((v) => !v)} />}
      {dicaAberta && <PainelDicaFaixas quando={quando} />}
    </div>
  );
}
