"use client";

// "Materiais sugeridos" de um serviço do orçamento. É só sugestão: nada entra no
// orçamento sem o eletricista marcar, conferir quantidade/preço e confirmar.
// Sem serviço (botão "+ Adicionar material"), abre direto para digitar um material livre.
import { useState } from "react";
import type { MaterialSugerido, ServicoComMateriais } from "@/lib/materiais/materiais-sugeridos";
import {
  chaveMaterial,
  dataDoPreco,
  ehDoCliente,
  quantidadeSugerida,
  unidadeDoMaterial,
  type PrecoLembrado,
} from "@/lib/materiais/materiais";
import {
  dinheiroParaCampo,
  formatarDinheiro,
  formatarNumero,
  lerDinheiro,
  lerQuantidade,
  quantidadeComUnidade,
  type ModoExibicao,
} from "@/lib/orcamento/calculos";
import type { ItemOrcamento } from "@/lib/orcamento/dados";
import { validarItem } from "@/lib/orcamento/regras";
import { unidade } from "@/lib/orcamento/unidades";

const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

// Unidades que dá para escolher num material digitado livremente.
const UNIDADES_LIVRES = ["unidade", "metro", "rolo", "cartela"] as const;

type Linha = {
  id: string;
  livre: boolean; // digitado (não está na lista)
  nome: string;
  unidade: string;
  qtdTexto: string;
  dica: string | null; // quando a quantidade sugerida é um texto
  precoTexto: string;
};

function precoDe(precos: Record<string, PrecoLembrado>, nome: string) {
  return precos[chaveMaterial(nome)];
}

function DicaPreco({ p }: { p?: PrecoLembrado }) {
  if (!p) return null;
  return (
    <span className="mt-0.5 block text-xs text-slate-500">
      Último preço usado: {formatarDinheiro(p.precoCentavos)} em {dataDoPreco(p.atualizadoEm)}
    </span>
  );
}

export function PainelMateriais({
  sugestoes,
  metragemMil,
  precos,
  jaNoOrcamento,
  modo,
  onAdicionar,
  onFechar,
}: {
  sugestoes: ServicoComMateriais | null; // null = só material livre
  metragemMil: number | null; // metragem do serviço, se ele é cobrado por metro
  precos: Record<string, PrecoLembrado>;
  jaNoOrcamento: Set<string>;
  modo: ModoExibicao;
  onAdicionar: (itens: ItemOrcamento[]) => void;
  onFechar: () => void;
}) {
  const materiais = sugestoes?.materiais ?? [];
  const novaLivre = (): Linha => ({
    id: crypto.randomUUID(),
    livre: true,
    nome: "",
    unidade: "unidade",
    qtdTexto: "1",
    dica: null,
    precoTexto: "",
  });

  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [linhas, setLinhas] = useState<Linha[] | null>(() => (sugestoes ? null : [novaLivre()])); // null = etapa da lista
  const [tentou, setTentou] = useState(false);

  function linhaDaSugestao(m: MaterialSugerido, i: number): Linha {
    const q = quantidadeSugerida(m, metragemMil);
    const p = precoDe(precos, m.nome);
    return {
      id: `s${i}`,
      livre: false,
      nome: m.nome,
      unidade: unidadeDoMaterial(m),
      qtdTexto: q.quantidadeMil === null ? "" : formatarNumero(q.quantidadeMil, { agrupado: false }),
      dica: q.dica,
      precoTexto: p ? dinheiroParaCampo(p.precoCentavos) : "",
    };
  }

  function alternar(i: number) {
    const novo = new Set(marcados);
    if (novo.has(i)) novo.delete(i);
    else novo.add(i);
    setMarcados(novo);
  }

  function irParaConferir(comLivre: boolean) {
    const escolhidas = [...marcados].sort((a, b) => a - b).map((i) => linhaDaSugestao(materiais[i], i));
    setLinhas(comLivre ? [...escolhidas, novaLivre()] : escolhidas);
    setTentou(false);
  }

  const mudar = (id: string, campo: Partial<Linha>) => setLinhas((ls) => ls!.map((l) => (l.id === id ? { ...l, ...campo } : l)));

  // Erros de cada linha (mesmas regras de um item do orçamento).
  function errosDe(l: Linha) {
    const q = lerQuantidade(l.qtdTexto);
    const v = lerDinheiro(l.precoTexto);
    return {
      ...validarItem(
        { descricao: l.nome, unidade: l.unidade, quantidadeMil: q.ok ? q.valor : 1000, valorUnitarioCentavos: v.ok ? v.valor : 0 },
        modo,
      ),
      ...(q.ok ? {} : { quantidade: q.erro }),
      ...(v.ok ? {} : { valor: v.erro }),
    };
  }

  function confirmar() {
    if (!linhas?.length) return;
    setTentou(true);
    if (linhas.some((l) => Object.keys(errosDe(l)).length)) return;
    onAdicionar(
      linhas.map((l) => {
        const q = lerQuantidade(l.qtdTexto);
        const v = lerDinheiro(l.precoTexto);
        return {
          descricao: l.nome.trim(),
          quantidadeMil: q.ok ? q.valor : 1000,
          unidade: l.unidade,
          valorUnitarioCentavos: v.ok ? v.valor : null,
          servicoId: null,
          faixa: null,
          material: chaveMaterial(l.nome),
        };
      }),
    );
  }

  // ---------- Etapa 2: conferir quantidade e preço ----------
  if (linhas) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-900">Confira quantidade e preço</p>
        <ul className="space-y-3">
          {linhas.map((l) => {
            const e = tentou ? errosDe(l) : {};
            const u = unidade(l.unidade);
            const lembrado = precoDe(precos, l.nome);
            return (
              <li key={l.id} className="space-y-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
                {l.livre ? (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-600">Material (não está na lista)</span>
                      <input
                        value={l.nome}
                        onChange={(ev) => mudar(l.id, { nome: ev.target.value })}
                        onBlur={() => {
                          // Material já usado antes: traz o preço lembrado se o campo estiver vazio.
                          if (!l.precoTexto && lembrado) mudar(l.id, { precoTexto: dinheiroParaCampo(lembrado.precoCentavos) });
                        }}
                        placeholder="Ex.: Caixa de passagem 4x4"
                        maxLength={200}
                        autoFocus
                        className={`${inputBase} ${e.descricao ? "border-red-400" : "border-slate-300"}`}
                      />
                      {e.descricao && <span className="mt-1 block text-xs text-red-700">Escreva o nome do material.</span>}
                    </label>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Unidade">
                      {UNIDADES_LIVRES.map((x) => (
                        <button
                          key={x}
                          type="button"
                          role="radio"
                          aria-checked={l.unidade === x}
                          onClick={() => mudar(l.id, { unidade: x })}
                          className={`min-h-10 rounded-full border px-3 text-sm font-medium ${
                            l.unidade === x ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          {unidade(x).rotulo.replace(" linear", "")}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="font-medium text-slate-900">{l.nome}</p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-600">Quantidade ({u.abrev})</span>
                    <input
                      value={l.qtdTexto}
                      onChange={(ev) => {
                        let t = ev.target.value.replace(/[^\d.,]/g, "");
                        if (!u.aceitaDecimal) t = t.replace(/[.,]/g, "");
                        mudar(l.id, { qtdTexto: t });
                      }}
                      inputMode={u.aceitaDecimal ? "decimal" : "numeric"}
                      placeholder={l.dica ?? "0"}
                      className={`${inputBase} ${e.quantidade ? "border-red-400" : "border-slate-300"}`}
                    />
                    {e.quantidade && <span className="mt-1 block text-xs text-red-700">{e.quantidade}</span>}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-600">
                      Preço por {u.singular}
                      {modo === "valor_fechado" && <span className="font-normal text-slate-500"> (opcional)</span>}
                    </span>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                      <input
                        value={l.precoTexto}
                        onChange={(ev) => mudar(l.id, { precoTexto: ev.target.value.replace(/[^\d.,]/g, "") })}
                        inputMode="decimal"
                        placeholder="0,00"
                        className={`${inputBase} pl-10 ${e.valor ? "border-red-400" : "border-slate-300"}`}
                      />
                    </div>
                    {e.valor && <span className="mt-1 block text-xs text-red-700">{e.valor}</span>}
                  </label>
                </div>
                <DicaPreco p={lembrado} />
                <button
                  type="button"
                  onClick={() => setLinhas(linhas.filter((x) => x.id !== l.id))}
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  Tirar este material
                </button>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={() => setLinhas([...linhas, novaLivre()])}
          className="min-h-11 w-full rounded-lg border-2 border-dashed border-slate-300 px-3 text-sm font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50"
        >
          + Outro material (não está na lista)
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={confirmar}
            disabled={!linhas.length}
            className="min-h-11 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Adicionar ao orçamento
          </button>
          <button
            type="button"
            onClick={() => (sugestoes ? setLinhas(null) : onFechar())}
            className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
          >
            {sugestoes ? "Voltar" : "Cancelar"}
          </button>
        </div>
      </div>
    );
  }

  // ---------- Etapa 1: lista de sugestões (todas desmarcadas) ----------
  const temPorMetro = metragemMil !== null && materiais.some((m) => m.porMetro);
  return (
    <div className="space-y-2">
      {temPorMetro && (
        <p className="text-xs text-slate-500">
          Quantidades por metro calculadas para {quantidadeComUnidade(metragemMil!, "metro", "curta")} de serviço.
        </p>
      )}
      <ul className="divide-y divide-slate-100">
        {materiais.map((m, i) => {
          const q = quantidadeSugerida(m, metragemMil);
          const u = unidadeDoMaterial(m);
          const p = precoDe(precos, m.nome);
          const ja = jaNoOrcamento.has(chaveMaterial(m.nome));
          return (
            <li key={m.nome + i}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2">
                <input
                  type="checkbox"
                  checked={marcados.has(i)}
                  onChange={() => alternar(i)}
                  className="mt-1 h-5 w-5 shrink-0 accent-blue-700"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-slate-900">{m.nome}</span>
                    {p && (
                      <span className="text-sm text-slate-600">
                        {formatarDinheiro(p.precoCentavos)}/{unidade(u).abrev}
                      </span>
                    )}
                  </span>
                  <span className="block text-sm text-slate-600">
                    {q.quantidadeMil === null ? `${q.dica} (${unidade(u).abrev})` : quantidadeComUnidade(q.quantidadeMil, u, "curta")}
                  </span>
                  {m.observacao && <span className="block text-xs text-slate-500">{m.observacao}</span>}
                  <span className="mt-0.5 flex flex-wrap gap-1">
                    {ehDoCliente(m) && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Geralmente do cliente</span>
                    )}
                    {ja && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">✓ Já no orçamento</span>}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => irParaConferir(false)}
        disabled={marcados.size === 0}
        className="min-h-11 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:bg-slate-300"
      >
        Adicionar selecionados ao orçamento{marcados.size > 0 && ` (${marcados.size})`}
      </button>
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" onClick={() => irParaConferir(true)} className="min-h-11 text-sm font-medium text-blue-700 hover:underline">
          + Material que não está na lista
        </button>
        <button type="button" onClick={onFechar} className="min-h-11 text-sm font-medium text-slate-600 hover:underline">
          Fechar sugestões
        </button>
      </div>
    </div>
  );
}
