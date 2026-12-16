"use client";

import { useState, useTransition } from "react";
import { chaveMaterial, dataDoPreco, type PrecoLembrado } from "@/lib/materiais/materiais";
import { dinheiroParaCampo, formatarDinheiro, lerDinheiro } from "@/lib/orcamento/calculos";
import { unidade } from "@/lib/orcamento/unidades";
import { apagarPrecoMaterial, salvarPrecoMaterial } from "./actions";

const inputBase =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

export function ListaPrecos({ precos }: { precos: PrecoLembrado[] }) {
  const [busca, setBusca] = useState("");
  const termo = chaveMaterial(busca);
  const visiveis = precos.filter((p) => !termo || p.chave.includes(termo));

  if (!precos.length) {
    return (
      <p className="rounded-xl border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
        Nenhum preço guardado ainda. Quando você colocar o preço de um material num orçamento e salvar, ele aparece aqui.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar material..."
        aria-label="Buscar material"
        className={inputBase}
      />
      {visiveis.length === 0 && <p className="p-2 text-sm text-slate-500">Nenhum material com esse nome.</p>}
      <ul className="space-y-2">
        {visiveis.map((p) => (
          <LinhaPreco key={p.chave} p={p} />
        ))}
      </ul>
    </div>
  );
}

function LinhaPreco({ p }: { p: PrecoLembrado }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(dinheiroParaCampo(p.precoCentavos));
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();
  const u = unidade(p.unidade);

  function salvar() {
    const l = lerDinheiro(texto);
    if (!l.ok || l.valor === null) {
      setErro(l.ok ? "Informe o preço." : l.erro);
      return;
    }
    const valor = l.valor;
    setErro(undefined);
    iniciar(async () => {
      const r = await salvarPrecoMaterial(p.chave, valor);
      if (r.ok) setEditando(false);
      else setErro(r.mensagem);
    });
  }

  function apagar() {
    if (!window.confirm(`Apagar o preço de "${p.nome}"?`)) return;
    iniciar(async () => {
      const r = await apagarPrecoMaterial(p.chave);
      if (!r.ok) setErro(r.mensagem);
    });
  }

  return (
    <li className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-slate-900">{p.nome}</p>
          <p className="text-xs text-slate-500">Atualizado em {dataDoPreco(p.atualizadoEm)}</p>
        </div>
        {!editando && (
          <p className="shrink-0 font-semibold text-slate-900">
            {formatarDinheiro(p.precoCentavos)}
            <span className="text-sm font-normal text-slate-500">/{u.abrev}</span>
          </p>
        )}
      </div>

      {editando ? (
        <div className="mt-2 flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && salvar()}
              inputMode="decimal"
              autoFocus
              aria-label={`Preço de ${p.nome}`}
              className={`${inputBase} pl-10`}
            />
          </div>
          <button type="button" onClick={salvar} disabled={pendente} className="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
            Salvar
          </button>
          <button
            type="button"
            onClick={() => {
              setEditando(false);
              setTexto(dinheiroParaCampo(p.precoCentavos));
              setErro(undefined);
            }}
            className="min-h-11 rounded-lg border border-slate-300 px-3 font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <div className="mt-1 flex justify-end gap-1 border-t border-slate-100 pt-1">
          <button type="button" onClick={() => setEditando(true)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100">
            Editar
          </button>
          <button type="button" onClick={apagar} disabled={pendente} className="min-h-11 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60">
            Apagar
          </button>
        </div>
      )}
      {erro && <p className="mt-1 text-xs text-red-700">{erro}</p>}
    </li>
  );
}
