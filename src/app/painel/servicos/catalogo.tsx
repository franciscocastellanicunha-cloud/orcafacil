"use client";

import { useState, useTransition } from "react";
import { Aviso } from "@/components/ui";
import { dinheiroCurto } from "@/components/botoes-faixa";
import { agruparPorCategoria, type ServicoCatalogo } from "@/lib/catalogo/dados";
import { CATEGORIAS, FAIXAS, mostrarBotoesFaixa, type Faixa } from "@/lib/catalogo/faixas";
import { dinheiroParaCampo, lerDinheiro } from "@/lib/orcamento/calculos";
import { UNIDADES, unidade } from "@/lib/orcamento/unidades";
import { criarServico, restaurarReferencia, salvarPrecosServico, type Resultado } from "./actions";

const inputBase =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

function CampoDinheiro({
  label,
  valor,
  onChange,
  placeholder = "0,00",
}: {
  label: string;
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <div className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
        <input
          value={valor}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          inputMode="decimal"
          placeholder={placeholder}
          className={`${inputBase} pl-9`}
        />
      </div>
    </label>
  );
}

export function Catalogo({ servicos }: { servicos: ServicoCatalogo[] }) {
  const [busca, setBusca] = useState("");
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState<Resultado | null>(null);
  const grupos = agruparPorCategoria(servicos, busca);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar serviço..."
          aria-label="Buscar serviço"
          className={inputBase}
        />
        {!criando && (
          <button
            type="button"
            onClick={() => setCriando(true)}
            className="min-h-11 shrink-0 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
          >
            + Novo serviço
          </button>
        )}
      </div>

      {aviso?.mensagem && <Aviso tipo={aviso.ok ? "sucesso" : "erro"}>{aviso.mensagem}</Aviso>}

      {criando && (
        <NovoServicoForm
          onFechar={(r) => {
            setCriando(false);
            if (r) setAviso(r);
          }}
        />
      )}

      {grupos.length === 0 && <p className="text-center text-sm text-slate-500">Nenhum serviço encontrado.</p>}

      {grupos.map(([categoria, lista]) => (
        <section key={categoria} className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{categoria}</h2>
          <ul className="space-y-2">
            {lista.map((s) => (
              <CartaoServico key={s.id} servico={s} onAviso={setAviso} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CartaoServico({ servico: s, onAviso }: { servico: ServicoCatalogo; onAviso: (r: Resultado) => void }) {
  const [editando, setEditando] = useState(false);
  const [dica, setDica] = useState(false);
  const [textos, setTextos] = useState<Record<Faixa, string>>(() => ({
    simples: dinheiroParaCampo(s.precos.simples),
    medio: dinheiroParaCampo(s.precos.medio),
    complexo: dinheiroParaCampo(s.precos.complexo),
  }));
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const u = unidade(s.unidade);
  const temDica = FAIXAS.some((f) => s.quando[f.valor]?.trim());

  function abrirEdicao() {
    setTextos({
      simples: dinheiroParaCampo(s.precos.simples),
      medio: dinheiroParaCampo(s.precos.medio),
      complexo: dinheiroParaCampo(s.precos.complexo),
    });
    setErro(undefined);
    setEditando(true);
  }

  function salvar() {
    const lidos = FAIXAS.map((f) => lerDinheiro(textos[f.valor]));
    if (lidos.some((l) => !l.ok || l.valor === null)) {
      setErro("Preencha as três faixas com valores válidos.");
      return;
    }
    const [simples, medio, complexo] = lidos.map((l) => (l as { valor: number }).valor);
    iniciar(async () => {
      const r = await salvarPrecosServico(s.id, { simples, medio, complexo });
      onAviso(r);
      if (r.ok) setEditando(false);
    });
  }

  function restaurar() {
    if (!window.confirm(`Voltar "${s.nome}" para o preço de referência?`)) return;
    iniciar(async () => onAviso(await restaurarReferencia(s.id)));
  }

  return (
    <li className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{s.nome}</p>
          <p className="text-xs text-slate-500">
            {u.icone} por {u.rotulo.toLowerCase()}
            {s.proprio && <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-800">Serviço próprio</span>}
          </p>
        </div>
        {temDica && !editando && (
          <button
            type="button"
            onClick={() => setDica((v) => !v)}
            aria-expanded={dica}
            aria-label="Quando usar cada faixa"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ⓘ
          </button>
        )}
      </div>

      {editando ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {FAIXAS.map((f) => (
              <CampoDinheiro
                key={f.valor}
                label={f.rotulo}
                valor={textos[f.valor]}
                onChange={(v) => setTextos((t) => ({ ...t, [f.valor]: v }))}
              />
            ))}
          </div>
          {!s.proprio && (
            <p className="text-xs text-slate-500">
              Preço de referência: {FAIXAS.map((f) => `${f.rotulo} ${dinheiroCurto(s.referencia[f.valor])}`).join(" · ")}
            </p>
          )}
          {erro && <p className="text-xs text-red-700">{erro}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={salvar}
              disabled={salvando}
              className="min-h-11 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {salvando ? "Salvando..." : "Salvar preços"}
            </button>
            <button
              type="button"
              onClick={() => setEditando(false)}
              className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <>
          {mostrarBotoesFaixa(s.precos) ? (
            <div className="grid grid-cols-3 gap-2">
              {FAIXAS.map((f) => {
                const seu = s.seuPreco[f.valor] && !s.proprio;
                return (
                  <div key={f.valor} className={`rounded-lg px-2 py-1.5 ${seu ? "bg-blue-50 ring-1 ring-blue-200" : "bg-slate-50"}`}>
                    <p className="text-xs text-slate-500">{f.rotulo}</p>
                    <p className="font-semibold text-slate-900">{dinheiroCurto(s.precos[f.valor])}</p>
                    {!s.proprio && (
                      <p className={`text-[11px] leading-tight ${seu ? "font-medium text-blue-700" : "text-slate-400"}`}>
                        {seu ? "Seu preço" : "Preço de referência"}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 font-semibold text-slate-900">
              {dinheiroCurto(s.precos.medio)}
              <span className="ml-1 text-xs font-normal text-slate-500">(mesmo valor nas três faixas)</span>
            </p>
          )}

          {dica && (
            <dl className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
              {FAIXAS.filter((f) => s.quando[f.valor]?.trim()).map((f) => (
                <div key={f.valor}>
                  <dt className="inline font-semibold text-slate-800">{f.rotulo}: </dt>
                  <dd className="inline">{s.quando[f.valor]}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-2 flex flex-wrap justify-end gap-1">
            {!s.proprio && s.temPersonalizado && (
              <button
                type="button"
                onClick={restaurar}
                disabled={salvando}
                className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60"
              >
                Restaurar preço de referência
              </button>
            )}
            <button
              type="button"
              onClick={abrirEdicao}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              Editar preços
            </button>
          </div>
        </>
      )}
    </li>
  );
}

function NovoServicoForm({ onFechar }: { onFechar: (r?: Resultado) => void }) {
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<string>("Instalação");
  const [valorUnidade, setValorUnidade] = useState<string>("unidade");
  const [precos, setPrecos] = useState<Record<Faixa, string>>({ simples: "", medio: "", complexo: "" });
  const [quando, setQuando] = useState<Record<Faixa, string>>({ simples: "", medio: "", complexo: "" });
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function salvar() {
    const lidos = Object.fromEntries(FAIXAS.map((f) => [f.valor, lerDinheiro(precos[f.valor])])) as Record<
      Faixa,
      ReturnType<typeof lerDinheiro>
    >;
    if (!nome.trim()) return setErro("Informe o nome do serviço.");
    if (FAIXAS.some((f) => !lidos[f.valor].ok)) return setErro("Confira os preços.");
    const valores = Object.fromEntries(
      FAIXAS.map((f) => [f.valor, (lidos[f.valor] as { valor: number | null }).valor]),
    ) as Record<Faixa, number | null>;
    if (FAIXAS.every((f) => valores[f.valor] === null)) return setErro("Informe pelo menos um preço.");

    setErro(undefined);
    iniciar(async () => {
      const r = await criarServico({ nome, categoria, unidade: valorUnidade, precos: valores, quando });
      if (r.ok) onFechar(r);
      else setErro(r.mensagem);
    });
  }

  const chip = (ativo: boolean) =>
    `min-h-11 rounded-full border px-3 text-sm font-medium transition ${
      ativo ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
    }`;

  return (
    <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-2 ring-blue-600 sm:p-6">
      <h2 className="font-semibold text-slate-900">Novo serviço</h2>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Nome do serviço</span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus className={inputBase} placeholder="Ex.: Instalação de portão eletrônico" />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">Categoria</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORIAS.map((c) => (
            <button key={c} type="button" onClick={() => setCategoria(c)} aria-pressed={categoria === c} className={chip(categoria === c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">Cobrar por</span>
        <div className="flex flex-wrap gap-2">
          {UNIDADES.filter((x) => !x.soMaterial).map((x) => (
            <button
              key={x.valor}
              type="button"
              onClick={() => setValorUnidade(x.valor)}
              aria-pressed={valorUnidade === x.valor}
              className={chip(valorUnidade === x.valor)}
            >
              {x.icone} {x.valor === "metro_quadrado" ? "m²" : x.rotulo.replace(" linear", "")}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="grid grid-cols-3 gap-2">
          {FAIXAS.map((f) => (
            <CampoDinheiro
              key={f.valor}
              label={f.rotulo}
              valor={precos[f.valor]}
              onChange={(v) => setPrecos((p) => ({ ...p, [f.valor]: v }))}
            />
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">Se informar só um preço, ele vale para as três faixas.</p>
      </div>

      <details className="rounded-lg bg-slate-50 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">Dicas de quando usar (opcional)</summary>
        <div className="mt-3 space-y-2">
          {FAIXAS.map((f) => (
            <label key={f.valor} className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">{f.rotulo}</span>
              <input
                value={quando[f.valor]}
                onChange={(e) => setQuando((q) => ({ ...q, [f.valor]: e.target.value }))}
                className={inputBase}
              />
            </label>
          ))}
        </div>
      </details>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={salvar}
          disabled={salvando}
          className="min-h-11 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Adicionar ao catálogo"}
        </button>
        <button
          type="button"
          onClick={() => onFechar()}
          className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
