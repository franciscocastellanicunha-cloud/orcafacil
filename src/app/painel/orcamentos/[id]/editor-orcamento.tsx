"use client";

import Link from "next/link";
import { CampoData } from "@/components/campo-data";
import { useState, useTransition } from "react";
import { BotoesFaixa } from "@/components/botoes-faixa";
import { Aviso } from "@/components/ui";
import type { ServicoCatalogo } from "@/lib/catalogo/dados";
import { faixaDoValor, type Faixa } from "@/lib/catalogo/faixas";
import { mascararTelefone } from "@/lib/formatos";
import {
  diferencaValorFechado,
  dinheiroParaCampo,
  formatarDinheiro,
  lerDinheiro,
  quantidadeComUnidade,
  somaItens,
  subtotalItem,
  totalCliente,
  type ModoExibicao,
} from "@/lib/orcamento/calculos";
import type { ItemOrcamento, Orcamento } from "@/lib/orcamento/dados";
import type { StatusOrcamento } from "@/lib/orcamento/regras";
import { UNIDADE_PADRAO, unidade } from "@/lib/orcamento/unidades";
import { salvarOrcamento, type DadosParaSalvar, type ResultadoSalvar } from "../actions";
import { SeloStatus } from "../selo-status";
import { FormItem } from "./form-item";

// perguntouPreco: a pergunta "usar como seu preço?" já foi feita nesta linha (no máximo uma vez).
type ItemTela = ItemOrcamento & { chave: string; perguntouPreco: boolean };

const novaChave = () => crypto.randomUUID();

const inputBase =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

const botaoAcao =
  "flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-30";

export function EditorOrcamento({ orcamento, catalogo }: { orcamento: Orcamento; catalogo: ServicoCatalogo[] }) {
  const [clienteNome, setClienteNome] = useState(orcamento.clienteNome);
  const [clienteTelefone, setClienteTelefone] = useState(mascararTelefone(orcamento.clienteTelefone));
  const [data, setData] = useState(orcamento.data);
  const [modo, setModo] = useState<ModoExibicao>(orcamento.modo);
  const [usarSoma, setUsarSoma] = useState(orcamento.valorFechadoCentavos === null);
  const [valorFechadoTexto, setValorFechadoTexto] = useState(
    orcamento.valorFechadoCentavos === null ? "" : dinheiroParaCampo(orcamento.valorFechadoCentavos),
  );
  const [itens, setItens] = useState<ItemTela[]>(() => orcamento.itens.map((i) => ({ ...i, chave: novaChave(), perguntouPreco: false })));
  const [editando, setEditando] = useState<string | null>(null); // chave do item, ou "novo"
  // Unidade sugerida para o próximo item: a padrão do orçamento, depois a do último item adicionado.
  const [ultimaUnidade, setUltimaUnidade] = useState<string>(orcamento.unidadePadrao ?? UNIDADE_PADRAO);
  const [status, setStatus] = useState<StatusOrcamento>(orcamento.status);
  const [resultado, setResultado] = useState<ResultadoSalvar | null>(null);
  const [salvando, iniciar] = useTransition();

  // ---- valor fechado ----
  const leituraFechado = lerDinheiro(valorFechadoTexto);
  // Guardado mesmo no modo detalhado: trocar de modo não apaga nada.
  const valorFechadoCentavos = !usarSoma && leituraFechado.ok ? leituraFechado.valor : null;
  const erroFechado =
    modo === "valor_fechado" && !usarSoma && !leituraFechado.ok ? leituraFechado.erro : undefined;

  const soma = somaItens(itens);
  const total = totalCliente(modo, valorFechadoCentavos, itens);
  const diferenca = diferencaValorFechado(modo, valorFechadoCentavos, itens);

  function montar(statusAlvo: StatusOrcamento): DadosParaSalvar {
    return {
      clienteNome,
      clienteTelefone,
      data,
      status: statusAlvo,
      modo,
      valorFechadoCentavos,
      unidadePadrao: orcamento.unidadePadrao,
      itens: itens.map((i) => ({
        descricao: i.descricao,
        quantidadeMil: i.quantidadeMil,
        unidade: i.unidade,
        valorUnitarioCentavos: i.valorUnitarioCentavos,
        servicoId: i.servicoId,
        faixa: i.faixa,
      })),
    };
  }

  // Compara com o que foi salvo por último para saber se há alteração pendente.
  const [salvoJson, setSalvoJson] = useState(() => JSON.stringify(montar(orcamento.status)));
  const pendente = JSON.stringify(montar(status)) !== salvoJson;

  function salvar(statusAlvo: StatusOrcamento) {
    if (erroFechado) {
      setResultado({ ok: false, mensagem: `Valor fechado: ${erroFechado}` });
      return;
    }
    const dados = montar(statusAlvo);
    iniciar(async () => {
      const r = await salvarOrcamento(orcamento.id, dados);
      setResultado(r);
      if (r.ok) {
        setStatus(statusAlvo);
        setSalvoJson(JSON.stringify(dados));
      }
    });
  }

  // ---- itens ----
  function mudarItens(novos: ItemTela[]) {
    setItens(novos);
    setResultado(null); // os erros apontam para posições que podem ter mudado
  }

  function salvarItem(item: ItemOrcamento, perguntouPreco: boolean) {
    if (editando === "novo") mudarItens([...itens, { ...item, chave: novaChave(), perguntouPreco }]);
    else mudarItens(itens.map((i) => (i.chave === editando ? { ...item, chave: i.chave, perguntouPreco } : i)));
    setUltimaUnidade(item.unidade);
    setEditando(null);
  }

  function mover(pos: number, direcao: -1 | 1) {
    const novos = [...itens];
    [novos[pos], novos[pos + direcao]] = [novos[pos + direcao], novos[pos]];
    mudarItens(novos);
  }

  // Toque em Simples/Médio/Complexo direto na lista: troca o valor e recalcula na hora.
  function trocarFaixa(pos: number, faixa: Faixa, valor: number) {
    mudarItens(itens.map((i, p) => (p === pos ? { ...i, valorUnitarioCentavos: valor, faixa } : i)));
  }

  function duplicar(pos: number) {
    const novos = [...itens];
    novos.splice(pos + 1, 0, { ...itens[pos], chave: novaChave() });
    mudarItens(novos);
  }

  function remover(pos: number) {
    if (!window.confirm(`Remover "${itens[pos].descricao}"?`)) return;
    mudarItens(itens.filter((_, i) => i !== pos));
  }

  const errosItens = resultado && !resultado.ok ? resultado.validacao?.itens ?? {} : {};
  const errosGerais = resultado && !resultado.ok ? resultado.validacao?.geral ?? [] : [];

  return (
    <div className="space-y-4 pb-44">
      {/* Topo */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <Link href="/painel/orcamentos" className="text-sm font-medium text-blue-700 hover:underline">
            ← Orçamentos
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900">
            Orçamento <SeloStatus status={status} />
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/painel/agenda/novo?orcamento=${orcamento.id}`}
            className="flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            📅 Agendar serviço
          </Link>
          {pendente ? (
            <span className="self-center text-sm text-slate-500">Salve para ver como o cliente vê</span>
          ) : (
            <Link
              href={`/painel/orcamentos/${orcamento.id}/previa`}
              className="flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              👁 Ver como o cliente vê
            </Link>
          )}
        </div>
      </div>

      {/* Cliente */}
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <h2 className="font-semibold text-slate-900">Cliente</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nome</span>
          <input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} className={inputBase} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Telefone</span>
            <input
              type="tel"
              inputMode="numeric"
              value={clienteTelefone}
              onChange={(e) => setClienteTelefone(mascararTelefone(e.target.value))}
              placeholder="(61) 99999-8888"
              className={inputBase}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Data</span>
            <CampoData value={data} onChange={(v) => v && setData(v)} className={inputBase} />
          </label>
        </div>
      </section>

      {/* Modo de exibição */}
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <h2 className="font-semibold text-slate-900">Como mostrar o valor pro cliente?</h2>
        <div role="radiogroup" className="grid grid-cols-2 gap-2">
          {(
            [
              ["detalhado", "Detalhado", "Cada item com preço"],
              ["valor_fechado", "Valor fechado", "Cliente vê só o total"],
            ] as const
          ).map(([valor, titulo, texto]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={modo === valor}
              onClick={() => setModo(valor)}
              className={`min-h-14 rounded-xl border-2 px-3 py-2 text-left transition ${
                modo === valor ? "border-blue-700 bg-blue-50" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="block font-semibold text-slate-900">{titulo}</span>
              <span className="block text-xs text-slate-600">{texto}</span>
            </button>
          ))}
        </div>

        {modo === "valor_fechado" && (
          <div className="space-y-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" checked={usarSoma} onChange={() => setUsarSoma(true)} className="h-5 w-5 accent-blue-700" />
              <span className="text-slate-800">
                Usar a soma dos itens <span className="text-slate-500">({formatarDinheiro(soma)})</span>
              </span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" checked={!usarSoma} onChange={() => setUsarSoma(false)} className="h-5 w-5 accent-blue-700" />
              <span className="text-slate-800">Digitar o valor fechado</span>
            </label>
            {!usarSoma && (
              <div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                  <input
                    value={valorFechadoTexto}
                    onChange={(e) => setValorFechadoTexto(e.target.value.replace(/[^\d.,]/g, ""))}
                    inputMode="decimal"
                    placeholder="0,00"
                    aria-label="Valor fechado"
                    className={`${inputBase} pl-10 ${erroFechado ? "border-red-400" : ""}`}
                  />
                </div>
                {erroFechado && <span className="mt-1 block text-xs text-red-700">{erroFechado}</span>}
              </div>
            )}
            {diferenca && (
              <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">
                <span className="font-semibold">Só você vê isto:</span> a soma dos itens dá {formatarDinheiro(diferenca.soma)}.
                Você está cobrando {formatarDinheiro(diferenca.cobrado)}
                {diferenca.diferenca === 0
                  ? " (igual à soma)."
                  : ` (${diferenca.diferenca > 0 ? "+" : ""}${formatarDinheiro(diferenca.diferenca)}).`}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Itens */}
      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900">Itens</h2>

        {itens.length === 0 && editando !== "novo" && (
          <p className="rounded-xl border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Nenhum item ainda. Toque em &quot;+ Adicionar item&quot;.
          </p>
        )}

        <ul className="space-y-2">
          {itens.map((item, pos) => {
            const u = unidade(item.unidade);
            const sub = subtotalItem(item);
            const erro = errosItens[pos];
            const servico = item.servicoId ? catalogo.find((s) => s.id === item.servicoId) : undefined;
            return (
              <li
                key={item.chave}
                className={`rounded-xl bg-white p-3 shadow-sm ring-1 ${erro ? "ring-red-300" : "ring-slate-200"}`}
              >
                {editando === item.chave ? (
                  <FormItem
                    inicial={item}
                    jaPerguntouInicial={item.perguntouPreco}
                    unidadeSugerida={item.unidade}
                    modo={modo}
                    catalogo={catalogo}
                    onSalvar={salvarItem}
                    onCancelar={() => setEditando(null)}
                  />
                ) : (
                  <>
                    <div className="flex gap-3">
                      <span className="text-xl" aria-hidden>
                        {u.icone}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{item.descricao}</p>
                        <p className="text-sm text-slate-500">
                          {quantidadeComUnidade(item.quantidadeMil, item.unidade, "curta")} ×{" "}
                          {item.valorUnitarioCentavos === null ? "sem preço" : formatarDinheiro(item.valorUnitarioCentavos)}
                        </p>
                        {erro && (
                          <p className="text-xs text-red-700">{Object.values(erro).join(" ")}</p>
                        )}
                      </div>
                      <p className="shrink-0 font-semibold text-slate-900">{sub === null ? "—" : formatarDinheiro(sub)}</p>
                    </div>
                    {servico && (
                      <div className="mt-2">
                        <BotoesFaixa
                          precos={servico.precos}
                          selecionada={faixaDoValor(
                            servico.precos,
                            item.valorUnitarioCentavos,
                            item.faixa && item.faixa !== "personalizado" ? item.faixa : null,
                          )}
                          quando={servico.quando}
                          onEscolher={(f) => trocarFaixa(pos, f, servico.precos[f])}
                        />
                      </div>
                    )}
                    <div className="mt-1 flex flex-wrap justify-end gap-1 border-t border-slate-100 pt-1">
                      <button type="button" className={botaoAcao} onClick={() => mover(pos, -1)} disabled={pos === 0} aria-label="Subir">
                        ↑
                      </button>
                      <button
                        type="button"
                        className={botaoAcao}
                        onClick={() => mover(pos, 1)}
                        disabled={pos === itens.length - 1}
                        aria-label="Descer"
                      >
                        ↓
                      </button>
                      <button type="button" className={botaoAcao} onClick={() => duplicar(pos)}>
                        Duplicar
                      </button>
                      <button type="button" className={botaoAcao} onClick={() => setEditando(item.chave)}>
                        Editar
                      </button>
                      <button type="button" className={`${botaoAcao} text-red-700 hover:bg-red-50`} onClick={() => remover(pos)}>
                        Remover
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        {editando === "novo" ? (
          <div className="rounded-xl bg-white p-4 shadow-sm ring-2 ring-blue-600">
            <FormItem unidadeSugerida={ultimaUnidade} modo={modo} catalogo={catalogo} onSalvar={salvarItem} onCancelar={() => setEditando(null)} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditando("novo")}
            className="min-h-14 w-full rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            + Adicionar item
          </button>
        )}
      </section>

      {/* Rodapé fixo com o total */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-3xl space-y-2 px-4 py-3">
          {resultado && (
            <div className="space-y-1">
              <Aviso tipo={resultado.ok ? "sucesso" : "erro"}>{resultado.mensagem}</Aviso>
              {errosGerais.map((e) => (
                <p key={e} className="text-sm text-red-700">
                  • {e}
                </p>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Total{modo === "valor_fechado" && " (valor fechado)"}
              </p>
              <p className="text-2xl font-bold text-slate-900">{formatarDinheiro(total)}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={salvando}
                onClick={() => salvar("rascunho")}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Salvar rascunho
              </button>
              <button
                type="button"
                disabled={salvando}
                onClick={() => salvar("final")}
                className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
              >
                {salvando ? "Salvando..." : status === "final" ? "Salvar" : "Finalizar"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
