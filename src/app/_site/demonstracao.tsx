"use client";

// Demonstração do site: o visitante monta um orçamento de mentira, sem cadastro.
// Nada é salvo nem enviado. Os preços são os de REFERÊNCIA do catálogo do app (004_catalogo_seed.sql),
// mostrados como exemplo. Os materiais vêm da mesma lista que o app usa.
import { useRef, useState } from "react";
import { medir } from "@/lib/medicao";
import { sugestoesDoServico } from "@/lib/materiais/materiais";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { BotaoCadastro } from "./botao-cadastro";

type Faixa = "simples" | "medio" | "complexo";
type Servico = { chave: string; nome: string; unidade: "un" | "metro"; precos: Record<Faixa, number> };

const SERVICOS: Servico[] = [
  { chave: "instalacao-de-chuveiro", nome: "Instalação de chuveiro", unidade: "un", precos: { simples: 12000, medio: 14400, complexo: 28000 } },
  { chave: "troca-de-tomada", nome: "Troca de tomada", unidade: "un", precos: { simples: 4500, medio: 6000, complexo: 9500 } },
  { chave: "instalacao-de-ventilador-de-teto", nome: "Ventilador de teto", unidade: "un", precos: { simples: 15000, medio: 18000, complexo: 28000 } },
  { chave: "instalacao-de-luminaria", nome: "Instalação de luminária", unidade: "un", precos: { simples: 6000, medio: 9000, complexo: 15000 } },
  { chave: "instalacao-de-interruptor-simples", nome: "Interruptor simples", unidade: "un", precos: { simples: 5000, medio: 6600, complexo: 10000 } },
  { chave: "instalacao-de-fita-led", nome: "Fita LED", unidade: "metro", precos: { simples: 2000, medio: 2500, complexo: 4000 } },
];

const FAIXAS: { valor: Faixa; rotulo: string }[] = [
  { valor: "simples", rotulo: "Simples" },
  { valor: "medio", rotulo: "Médio" },
  { valor: "complexo", rotulo: "Complexo" },
];

type Item = { id: number; nome: string; quantidade: number; unidade: string; valorCentavos: number };

const reais = (centavos: number) => formatarDinheiro(centavos).replace("R$ ", "");

// "144" / "144,50" / "1.200,00" -> centavos. Inválido -> null.
function lerReais(texto: string): number | null {
  const t = texto.replace(/[R$\s.]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  return c > 0 && c <= 10_000_000 ? c : null;
}

export function Demonstracao() {
  const [servico, setServico] = useState<Servico>(SERVICOS[0]);
  const [faixa, setFaixa] = useState<Faixa>("medio");
  const [quantidade, setQuantidade] = useState(1);
  const [valorTexto, setValorTexto] = useState(reais(SERVICOS[0].precos.medio));
  const [itens, setItens] = useState<Item[]>([]);
  const proximoId = useRef(1);
  const jaMediu = useRef(false);

  function mexeu() {
    if (!jaMediu.current) {
      jaMediu.current = true;
      medir("uso_demonstracao");
    }
  }

  function escolherServico(s: Servico) {
    mexeu();
    setServico(s);
    setFaixa("medio");
    setQuantidade(1);
    setValorTexto(reais(s.precos.medio));
  }

  function escolherFaixa(f: Faixa) {
    mexeu();
    setFaixa(f);
    setValorTexto(reais(servico.precos[f]));
  }

  const valor = lerReais(valorTexto);
  const unidadeTexto = servico.unidade === "metro" ? (quantidade === 1 ? "metro" : "metros") : "";

  function adicionar() {
    mexeu();
    if (valor === null) return;
    setItens((atual) => [
      ...atual,
      { id: proximoId.current++, nome: servico.nome, quantidade, unidade: servico.unidade === "metro" ? "m" : "", valorCentavos: valor },
    ]);
  }

  const total = itens.reduce((s, i) => s + i.quantidade * i.valorCentavos, 0);
  const materiais = (sugestoesDoServico(servico.chave)?.materiais ?? []).slice(0, 4);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
      {/* Montagem */}
      <div className="space-y-8 rounded-3xl bg-slate-50 p-6 ring-1 ring-slate-200 sm:p-8">
        <fieldset>
          <legend className="mb-3 text-lg font-bold text-slate-900">1. Escolha o serviço</legend>
          <div className="grid grid-cols-2 gap-2">
            {SERVICOS.map((s) => (
              <button
                key={s.chave}
                type="button"
                onClick={() => escolherServico(s)}
                aria-pressed={servico.chave === s.chave}
                className={`min-h-14 rounded-xl px-3 py-2 text-left text-base font-semibold ring-1 ${
                  servico.chave === s.chave ? "bg-blue-700 text-white ring-blue-700" : "bg-white text-slate-800 ring-slate-300 hover:bg-slate-100"
                }`}
              >
                {s.nome}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-lg font-bold text-slate-900">2. Qual a dificuldade?</legend>
          <div className="grid grid-cols-3 gap-2">
            {FAIXAS.map((f) => (
              <button
                key={f.valor}
                type="button"
                onClick={() => escolherFaixa(f.valor)}
                aria-pressed={faixa === f.valor}
                className={`min-h-14 rounded-xl px-2 py-2 text-base font-semibold ring-1 ${
                  faixa === f.valor ? "bg-blue-700 text-white ring-blue-700" : "bg-white text-slate-800 ring-slate-300 hover:bg-slate-100"
                }`}
              >
                {f.rotulo}
                <span className="block text-sm font-normal">{formatarDinheiro(servico.precos[f.valor])}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p id="rotulo-qtd" className="mb-3 text-lg font-bold text-slate-900">3. Quantidade</p>
            <div className="flex items-center gap-2" role="group" aria-labelledby="rotulo-qtd">
              <button
                type="button"
                onClick={() => (mexeu(), setQuantidade((q) => Math.max(1, q - 1)))}
                className="h-12 w-12 rounded-xl bg-white text-2xl font-bold text-slate-900 ring-1 ring-slate-300"
                aria-label="Diminuir quantidade"
              >
                −
              </button>
              <span className="min-w-10 text-center text-2xl font-bold text-slate-900" aria-live="polite">
                {quantidade}
              </span>
              <button
                type="button"
                onClick={() => (mexeu(), setQuantidade((q) => Math.min(99, q + 1)))}
                className="h-12 w-12 rounded-xl bg-white text-2xl font-bold text-slate-900 ring-1 ring-slate-300"
                aria-label="Aumentar quantidade"
              >
                +
              </button>
            </div>
            {unidadeTexto && <p className="mt-1 text-sm text-slate-600">{unidadeTexto}</p>}
          </div>
          <div>
            <label htmlFor="valor-demo" className="mb-3 block text-lg font-bold text-slate-900">
              4. Valor {servico.unidade === "metro" ? "por metro" : "cada"}
            </label>
            <div className="flex h-12 items-center rounded-xl bg-white ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-blue-700">
              <span className="pl-3 text-lg text-slate-600">R$</span>
              <input
                id="valor-demo"
                inputMode="decimal"
                value={valorTexto}
                onChange={(e) => (mexeu(), setValorTexto(e.target.value))}
                className="w-full bg-transparent px-2 text-lg font-semibold text-slate-900 outline-none"
                aria-invalid={valor === null}
              />
            </div>
            {valor === null && <p className="mt-1 text-sm text-red-700">Digite um valor, ex.: 150,00</p>}
          </div>
        </div>

        {materiais.length > 0 && (
          <div className="rounded-2xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-950 ring-1 ring-amber-200">
            <p className="mb-1 font-semibold">No app, aparecem os materiais deste serviço:</p>
            <p>{materiais.map((m) => m.nome).join(" · ")}</p>
          </div>
        )}

        <button
          type="button"
          onClick={adicionar}
          disabled={valor === null}
          className="min-h-14 w-full rounded-xl bg-blue-700 px-4 text-lg font-bold text-white hover:bg-blue-800 disabled:bg-slate-300"
        >
          + Colocar no orçamento
        </button>
      </div>

      {/* Orçamento se formando */}
      <div className="space-y-5 lg:sticky lg:top-24">
        <div className="rounded-3xl bg-white p-6 shadow-md ring-1 ring-slate-200 sm:p-8" aria-live="polite">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <p className="text-xl font-bold text-slate-900">Orçamento</p>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">Valores de exemplo</span>
          </div>
          {itens.length === 0 ? (
            <p className="py-10 text-center text-base leading-relaxed text-slate-500">
              Escolha um serviço e toque em <strong>Colocar no orçamento</strong>.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {itens.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 py-3.5 text-base">
                  <span className="text-slate-800">
                    {i.quantidade}
                    {i.unidade}× {i.nome}
                    <span className="block text-sm text-slate-500">{formatarDinheiro(i.valorCentavos)} cada</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <strong className="whitespace-nowrap text-slate-900">{formatarDinheiro(i.quantidade * i.valorCentavos)}</strong>
                    <button
                      type="button"
                      onClick={() => setItens((a) => a.filter((x) => x.id !== i.id))}
                      className="h-9 w-9 rounded-lg text-xl text-slate-500 hover:bg-slate-100"
                      aria-label={`Tirar ${i.nome} do orçamento`}
                    >
                      ×
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 text-xl font-bold text-slate-900">
            <span>Total</span>
            <span>{formatarDinheiro(total)}</span>
          </div>
        </div>
        {itens.length > 0 && (
          <div className="rounded-3xl bg-blue-50 p-6 text-center ring-1 ring-blue-100 sm:p-8">
            <p className="mb-5 text-base leading-relaxed text-slate-700">
              No app, esse orçamento sai em PDF com o nome da sua empresa, pronto para mandar no WhatsApp.
            </p>
            <BotaoCadastro lugar="demonstracao" className="w-full sm:w-auto" />
          </div>
        )}
        <p className="px-1 text-sm leading-relaxed text-slate-500">
          Os preços são só exemplos para Brasília. No app, você usa os seus preços. Nada desta demonstração é salvo.
        </p>
      </div>
    </div>
  );
}
