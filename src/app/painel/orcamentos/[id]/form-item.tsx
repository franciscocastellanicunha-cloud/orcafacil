"use client";

import { useState, type FormEvent } from "react";
import {
  dinheiroParaCampo,
  formatarDinheiro,
  formatarNumero,
  lerDinheiro,
  lerQuantidade,
  quantidadeComUnidade,
  subtotalCentavos,
  type ModoExibicao,
} from "@/lib/orcamento/calculos";
import type { ItemOrcamento } from "@/lib/orcamento/dados";
import { validarItem } from "@/lib/orcamento/regras";
import { UNIDADES, unidade } from "@/lib/orcamento/unidades";

const estiloInput =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2";

function classe(erro?: string) {
  return `${estiloInput} ${
    erro ? "border-red-400 focus:border-red-600 focus:ring-red-600/20" : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
  }`;
}

// Formulário de adicionar/editar um item.
// Pensado para depois o catálogo de serviços preencher "inicial" com descrição + unidade + valor.
export function FormItem({
  inicial,
  unidadeSugerida,
  modo,
  onSalvar,
  onCancelar,
}: {
  inicial?: ItemOrcamento;
  unidadeSugerida: string;
  modo: ModoExibicao;
  onSalvar: (item: ItemOrcamento) => void;
  onCancelar: () => void;
}) {
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [qtdTexto, setQtdTexto] = useState(inicial ? formatarNumero(inicial.quantidadeMil, { agrupado: false }) : "1");
  const [valorUnidade, setValorUnidade] = useState(unidade(inicial?.unidade ?? unidadeSugerida).valor as string);
  const [valorTexto, setValorTexto] = useState(
    inicial?.valorUnitarioCentavos != null ? dinheiroParaCampo(inicial.valorUnitarioCentavos) : "",
  );
  const [maisOpcoes, setMaisOpcoes] = useState(!unidade(valorUnidade).principal);
  const [tentou, setTentou] = useState(false);

  const u = unidade(valorUnidade);
  const lq = lerQuantidade(qtdTexto);
  const lv = lerDinheiro(valorTexto);

  // Erros: os de leitura (texto inválido) e os da regra de negócio (mesma função do servidor).
  const erros = {
    ...validarItem(
      {
        descricao,
        unidade: valorUnidade,
        quantidadeMil: lq.ok ? lq.valor : 1000,
        valorUnitarioCentavos: lv.ok ? lv.valor : 0,
      },
      modo,
    ),
    ...(lq.ok ? {} : { quantidade: lq.erro }),
    ...(lv.ok ? {} : { valor: lv.erro }),
  };
  const valido = Object.keys(erros).length === 0;

  const subtotal =
    lq.ok && lv.ok && lv.valor !== null
      ? `${quantidadeComUnidade(lq.valor, valorUnidade, "curta")} × ${formatarDinheiro(lv.valor)} = ${formatarDinheiro(
          subtotalCentavos(lq.valor, lv.valor),
        )}`
      : null;

  function digitarQuantidade(texto: string) {
    let t = texto.replace(/[^\d.,]/g, "");
    if (!u.aceitaDecimal) t = t.replace(/[.,]/g, ""); // bloqueia decimal em ponto, unidade etc.
    setQtdTexto(t);
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!valido || !lq.ok || !lv.ok) return;
    onSalvar({
      descricao: descricao.trim(),
      quantidadeMil: lq.valor,
      unidade: valorUnidade,
      valorUnitarioCentavos: lv.valor,
    });
  }

  const visiveis = UNIDADES.filter((x) => x.principal || maisOpcoes || x.valor === valorUnidade);

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Descrição</span>
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Ex.: Ponto de tomada"
          autoFocus={!inicial}
          className={classe(tentou ? erros.descricao : undefined)}
        />
        {tentou && erros.descricao && <span className="mt-1 block text-xs text-red-700">{erros.descricao}</span>}
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">Cobrar por</span>
        <div role="radiogroup" aria-label="Unidade" className="flex flex-wrap gap-2">
          {visiveis.map((x) => (
            <button
              key={x.valor}
              type="button"
              role="radio"
              aria-checked={valorUnidade === x.valor}
              onClick={() => setValorUnidade(x.valor)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition ${
                valorUnidade === x.valor
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              <span aria-hidden>{x.icone}</span>
              {x.valor === "metro_quadrado" ? "m²" : x.rotulo.replace(" linear", "")}
            </button>
          ))}
          {!maisOpcoes && (
            <button
              type="button"
              onClick={() => setMaisOpcoes(true)}
              className="min-h-11 rounded-full px-3 text-sm font-medium text-blue-700 hover:underline"
            >
              Mais opções ▾
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Quantidade ({u.abrev})</span>
          <input
            value={qtdTexto}
            onChange={(e) => digitarQuantidade(e.target.value)}
            inputMode={u.aceitaDecimal ? "decimal" : "numeric"}
            className={classe(erros.quantidade)}
          />
          {erros.quantidade && (tentou || qtdTexto) && (
            <span className="mt-1 block text-xs text-red-700">{erros.quantidade}</span>
          )}
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Valor por {u.singular === u.abrev ? u.abrev : u.singular}
            {modo === "valor_fechado" && <span className="font-normal text-slate-500"> (opcional)</span>}
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
            <input
              value={valorTexto}
              onChange={(e) => setValorTexto(e.target.value.replace(/[^\d.,]/g, ""))}
              inputMode="decimal"
              placeholder="0,00"
              className={`${classe(tentou ? erros.valor : undefined)} pl-10`}
            />
          </div>
          {tentou && erros.valor && <span className="mt-1 block text-xs text-red-700">{erros.valor}</span>}
        </label>
      </div>

      {subtotal && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700" aria-live="polite">
          {subtotal}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          className="min-h-11 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white transition hover:bg-blue-800"
        >
          {inicial ? "Salvar item" : "Adicionar"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
