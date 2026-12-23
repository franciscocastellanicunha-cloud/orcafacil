"use client";

// Montagem do orçamento em 2 etapas:
//   1) Serviços: o eletricista marca os serviços e a quantidade de cada um.
//   2) Materiais: aparecem só os materiais sugeridos PARA OS SERVIÇOS ESCOLHIDOS,
//      todos desmarcados, com os repetidos somados numa linha só. Dá para adicionar outros.
// No fim, cria o orçamento (rascunho) e abre o editor para ajustar o resto.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BotoesFaixa, dinheiroCurto } from "@/components/botoes-faixa";
import { faixaDoValor, faixaParaGravar, type Faixa } from "@/lib/catalogo/faixas";
import { PONTOS_DE_PARTIDA } from "@/lib/orcamento/pontos-de-partida";
import { agruparPorCategoria, type ServicoCatalogo } from "@/lib/catalogo/dados";
import {
  chaveMaterial,
  consolidarMateriais,
  dataDoPreco,
  sugestoesDoServico,
  type MaterialConsolidado,
  type PrecoLembrado,
} from "@/lib/materiais/materiais";
import {
  dinheiroParaCampo,
  formatarDinheiro,
  formatarNumero,
  lerDinheiro,
  lerQuantidade,
  quantidadeComUnidade,
  subtotalCentavos,
} from "@/lib/orcamento/calculos";
import { quantidadePermitida } from "@/lib/orcamento/regras";
import { unidade } from "@/lib/orcamento/unidades";
import { criarOrcamento, criarOrcamentoMontado, type DadosParaSalvar } from "../../actions";
import { BotaoPartida } from "../botao-partida";
import { JanelaLimite } from "../../../assinatura/janela-limite";

const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

const UNIDADES_LIVRES = ["unidade", "metro", "rolo", "cartela"] as const;

// precoTexto: o preço que o eletricista escolheu (faixa) ou digitou; começa vazio.
type Escolha = { servicoId: string; qtdTexto: string; precoTexto: string; faixa: Faixa | null };
type Valores = { qtdTexto: string; precoTexto: string };
type Livre = Valores & { id: string; nome: string; unidade: string };

// Lê a quantidade e confere se a unidade aceita número quebrado.
function lerQtd(texto: string, valorUnidade: string): { ok: true; valor: number } | { ok: false; erro: string } {
  const q = lerQuantidade(texto);
  if (!q.ok) return q;
  if (!quantidadePermitida(q.valor, valorUnidade)) return { ok: false, erro: `${unidade(valorUnidade).rotulo} só aceita número inteiro.` };
  return q;
}

function DicaPreco({ p }: { p?: PrecoLembrado }) {
  if (!p) return null;
  return (
    <span className="mt-0.5 block text-xs text-slate-600">
      Último preço usado: {formatarDinheiro(p.precoCentavos)} em {dataDoPreco(p.atualizadoEm)}
    </span>
  );
}

function CamposQtdPreco({
  valorUnidade,
  valores,
  dica,
  erros,
  onMudar,
}: {
  valorUnidade: string;
  valores: Valores;
  dica?: string;
  erros: { quantidade?: string; preco?: string };
  onMudar: (v: Partial<Valores>) => void;
}) {
  const u = unidade(valorUnidade);
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600">Quantidade ({u.abrev})</span>
        <input
          value={valores.qtdTexto}
          onChange={(e) => {
            let t = e.target.value.replace(/[^\d.,]/g, "");
            if (!u.aceitaDecimal) t = t.replace(/[.,]/g, "");
            onMudar({ qtdTexto: t });
          }}
          inputMode={u.aceitaDecimal ? "decimal" : "numeric"}
          placeholder={dica ?? "0"}
          className={`${inputBase} ${erros.quantidade ? "border-red-400" : "border-slate-300"}`}
        />
        {erros.quantidade && <span className="mt-1 block text-xs text-red-700">{erros.quantidade}</span>}
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600">Preço por {u.singular}</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600">R$</span>
          <input
            value={valores.precoTexto}
            onChange={(e) => onMudar({ precoTexto: e.target.value.replace(/[^\d.,]/g, "") })}
            inputMode="decimal"
            placeholder="0,00"
            className={`${inputBase} pl-10 ${erros.preco ? "border-red-400" : "border-slate-300"}`}
          />
        </div>
        {erros.preco && <span className="mt-1 block text-xs text-red-700">{erros.preco}</span>}
      </label>
    </div>
  );
}

// semLimite = true: já usou os 5 grátis e não tem assinatura em dia (a janela abre na hora).
type Props = { ponto: string | null; catalogo: ServicoCatalogo[]; precos: Record<string, PrecoLembrado>; semLimite: boolean };

// O Next guarda o estado das telas visitadas: sem a chave, um orçamento novo abriria
// com os serviços do anterior já marcados. A chave muda a cada vez que a tela é aberta.
export function MontarOrcamento(props: Props) {
  const { bfcacheId } = useRouter();
  return <Montagem key={`${bfcacheId}|${props.ponto}`} {...props} />;
}

function Montagem({ ponto, catalogo, precos, semLimite }: Props) {
  const router = useRouter();
  const [limite, setLimite] = useState(semLimite);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [busca, setBusca] = useState("");
  const [escolhas, setEscolhas] = useState<Escolha[]>([]);
  const [marcados, setMarcados] = useState<Record<string, Valores>>({}); // materiais sugeridos marcados
  const [livres, setLivres] = useState<Livre[]>([]);
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string>();
  const [criando, iniciar] = useTransition();

  // Por empreita (valor fechado) o preço de cada serviço é opcional; nos outros, obrigatório.
  const modo = PONTOS_DE_PARTIDA.find((p) => p.id === ponto)?.modo ?? "detalhado";
  const porId = new Map(catalogo.map((s) => [s.id, s]));
  const escolhidos = escolhas.flatMap((e) => {
    const s = porId.get(e.servicoId);
    return s ? [{ escolha: e, servico: s }] : [];
  });

  // ---------- Etapa 1: serviços ----------
  const errosServico = (e: Escolha, s: ServicoCatalogo) => {
    const q = lerQtd(e.qtdTexto, s.unidade);
    const p = lerDinheiro(e.precoTexto);
    return {
      quantidade: q.ok ? undefined : q.erro,
      preco: !p.ok ? p.erro : p.valor === null && modo === "detalhado" ? "Escolha uma faixa ou digite o seu preço." : undefined,
    };
  };
  const temErro = (e: Escolha, s: ServicoCatalogo) => Object.values(errosServico(e, s)).some(Boolean);

  function mudarEscolha(id: string, novo: Partial<Escolha>) {
    setEscolhas((atual) => atual.map((e) => (e.servicoId === id ? { ...e, ...novo } : e)));
  }

  // Soma dos serviços (só os que já têm preço), para o rodapé.
  const somaServicos = escolhidos.reduce((total, { escolha }) => {
    const q = lerQuantidade(escolha.qtdTexto);
    const p = lerDinheiro(escolha.precoTexto);
    return q.ok && p.ok && p.valor !== null ? total + subtotalCentavos(q.valor, p.valor) : total;
  }, 0);

  function alternarServico(s: ServicoCatalogo) {
    setEscolhas((atual) =>
      atual.some((e) => e.servicoId === s.id) ? atual.filter((e) => e.servicoId !== s.id) : [...atual, { servicoId: s.id, qtdTexto: "1", precoTexto: "", faixa: null }],
    );
  }

  function mudarQtdServico(id: string, texto: string) {
    mudarEscolha(id, { qtdTexto: texto });
  }

  function passoQtd(id: string, delta: number) {
    const e = escolhas.find((x) => x.servicoId === id);
    const q = e ? lerQuantidade(e.qtdTexto) : null;
    const atual = q?.ok ? q.valor / 1000 : 0;
    const novo = Math.max(1, Math.floor(atual) + delta);
    mudarQtdServico(id, String(novo));
  }

  function irParaMateriais() {
    setTentou(true);
    if (!escolhidos.length || escolhidos.some(({ escolha, servico }) => temErro(escolha, servico))) {
      setErro(escolhidos.length ? "Confira a quantidade e o preço dos serviços marcados." : undefined);
      return;
    }
    setTentou(false);
    setErro(undefined);
    setEtapa(2);
    window.scrollTo({ top: 0 });
  }

  // ---------- Etapa 2: materiais dos serviços escolhidos ----------
  const consolidados: MaterialConsolidado[] = consolidarMateriais(
    escolhidos.map(({ escolha, servico }) => {
      const q = lerQuantidade(escolha.qtdTexto);
      return { chaveCatalogo: servico.chave, nome: servico.nome, unidade: servico.unidade, quantidadeMil: q.ok ? q.valor : 1000 };
    }),
  );

  function alternarMaterial(m: MaterialConsolidado) {
    setMarcados((atual) => {
      const novo = { ...atual };
      if (novo[m.id]) delete novo[m.id];
      else {
        const p = precos[chaveMaterial(m.nome)];
        novo[m.id] = {
          qtdTexto: m.quantidadeMil === null ? "" : formatarNumero(m.quantidadeMil, { agrupado: false }),
          precoTexto: p ? dinheiroParaCampo(p.precoCentavos) : "",
        };
      }
      return novo;
    });
  }

  const errosValores = (v: Valores, valorUnidade: string) => {
    const q = lerQtd(v.qtdTexto, valorUnidade);
    const p = lerDinheiro(v.precoTexto);
    return { quantidade: q.ok ? undefined : q.erro, preco: p.ok ? undefined : p.erro };
  };

  const marcadosVisiveis = consolidados.filter((m) => marcados[m.id]);

  function criar() {
    setTentou(true);
    setErro(undefined);
    const ruimMarcado = marcadosVisiveis.some((m) => Object.values(errosValores(marcados[m.id], m.unidade)).some(Boolean));
    const ruimLivre = livres.some((l) => !l.nome.trim() || Object.values(errosValores(l, l.unidade)).some(Boolean));
    if (ruimMarcado || ruimLivre) {
      setErro("Confira os campos destacados.");
      return;
    }

    const materialItem = (m: { nome: string; unidade: string; qtdTexto: string; precoTexto: string }) => {
      const q = lerQuantidade(m.qtdTexto);
      const p = lerDinheiro(m.precoTexto);
      return {
        descricao: m.nome,
        quantidadeMil: q.ok ? q.valor : 1000,
        unidade: m.unidade,
        valorUnitarioCentavos: p.ok ? p.valor : null,
        servicoId: null,
        faixa: null,
        material: chaveMaterial(m.nome),
        lembrarPreco: true,
      };
    };
    const doConsolidado = (m: MaterialConsolidado) => materialItem({ nome: m.nome, unidade: m.unidade, ...marcados[m.id] });

    // Ordem no orçamento: cada serviço seguido dos materiais só dele; no fim, os
    // materiais de mais de um serviço e os digitados.
    const itens: DadosParaSalvar["itens"] = [
      ...escolhidos.flatMap(({ escolha, servico }) => {
        const q = lerQuantidade(escolha.qtdTexto);
        const p = lerDinheiro(escolha.precoTexto);
        const valor = p.ok ? p.valor : null;
        return [
          {
            descricao: servico.nome,
            quantidadeMil: q.ok ? q.valor : 1000,
            unidade: servico.unidade,
            valorUnitarioCentavos: valor,
            servicoId: servico.id,
            faixa: valor === null ? null : faixaParaGravar(servico.precos, valor, escolha.faixa),
            material: null,
            lembrarPreco: false,
          },
          ...marcadosVisiveis.filter((m) => m.servicos.length === 1 && m.servicos[0] === servico.nome).map(doConsolidado),
        ];
      }),
      ...marcadosVisiveis.filter((m) => m.servicos.length > 1).map(doConsolidado),
      ...livres.map((l) => materialItem({ ...l, nome: l.nome.trim() })),
    ];

    iniciar(async () => {
      const r = await criarOrcamentoMontado(ponto, itens);
      if (r.ok) router.push(`/painel/orcamentos/${r.id}`);
      else if (r.limite) setLimite(true);
      else setErro(r.mensagem);
    });
  }

  // Lista de materiais (com caixinha, quantidade sugerida, observação e campos ao marcar).
  // comOrigem: mostra de qual serviço vem cada parte da quantidade somada.
  function listaDeMateriais(lista: MaterialConsolidado[], comOrigem: boolean) {
    return (
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        {lista.map((m) => {
          const v = marcados[m.id];
          const u = unidade(m.unidade);
          const p = precos[chaveMaterial(m.nome)];
          const qtd = (mil: number | null, dicas: string[]) =>
            mil === null
              ? `${dicas.join(" / ")} (${u.abrev})`
              : quantidadeComUnidade(mil, m.unidade, "curta") + (dicas.length ? ` + ${dicas.join(" / ")}` : "");
          const erros = v && tentou ? errosValores(v, m.unidade) : {};
          return (
            <li key={m.id} className={v ? "bg-blue-50" : ""}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 px-3 py-2">
                <input type="checkbox" checked={!!v} onChange={() => alternarMaterial(m)} className="mt-1 h-5 w-5 shrink-0 accent-blue-700" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-slate-900">{m.nome}</span>
                    {p && (
                      <span className="text-sm text-slate-600">
                        {formatarDinheiro(p.precoCentavos)}/{u.abrev}
                      </span>
                    )}
                  </span>
                  {comOrigem ? (
                    <span className="block text-sm text-slate-600">
                      {m.porServico
                        .map((o) => `${o.servico}: ${o.quantidadeMil === null ? o.dica : quantidadeComUnidade(o.quantidadeMil, m.unidade, "curta")}`)
                        .join(" · ")}
                      {m.quantidadeMil !== null && <strong className="font-semibold"> = {qtd(m.quantidadeMil, m.dicas)}</strong>}
                    </span>
                  ) : (
                    <span className="block text-sm text-slate-600">{qtd(m.quantidadeMil, m.dicas)}</span>
                  )}
                  {m.observacoes.length > 0 && <span className="block text-xs text-slate-600">{m.observacoes.join(" · ")}</span>}
                  {m.doCliente && (
                    <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      Geralmente do cliente
                    </span>
                  )}
                </span>
              </label>
              {v && (
                <div className="px-3 pb-3 pl-11">
                  <CamposQtdPreco
                    valorUnidade={m.unidade}
                    valores={v}
                    dica={m.dicas[0]}
                    erros={erros}
                    onMudar={(novo) => setMarcados((atual) => ({ ...atual, [m.id]: { ...atual[m.id], ...novo } }))}
                  />
                  <DicaPreco p={p} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  const totalMateriais = marcadosVisiveis.length + livres.length;

  // ---------- Tela ----------
  return (
    <div className="space-y-4 pb-32">
      {limite && <JanelaLimite onAgoraNao={() => router.push("/painel/orcamentos")} />}
      <div>
        {etapa === 1 ? (
          <Link href="/painel/orcamentos/novo" className="text-sm font-medium text-blue-700 hover:underline">
            ← Como cobrar
          </Link>
        ) : (
          <button type="button" onClick={() => setEtapa(1)} className="text-sm font-medium text-blue-700 hover:underline">
            ← Serviços
          </button>
        )}
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Novo orçamento</h1>
      </div>

      {/* Abas das etapas */}
      <div className="grid grid-cols-2 rounded-lg bg-slate-200 p-1 text-sm font-medium" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={etapa === 1}
          onClick={() => setEtapa(1)}
          className={`min-h-11 rounded-md ${etapa === 1 ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
        >
          1. Serviços{escolhidos.length > 0 && ` (${escolhidos.length})`}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={etapa === 2}
          onClick={irParaMateriais}
          className={`min-h-11 rounded-md ${etapa === 2 ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
        >
          2. Materiais{totalMateriais > 0 && ` (${totalMateriais})`}
        </button>
      </div>

      {etapa === 1 ? (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">Toque nos serviços que você vai fazer e informe a quantidade.</p>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar serviço..."
            aria-label="Buscar serviço"
            className={`${inputBase} border-slate-300`}
          />
          {tentou && !escolhidos.length && (
            <p className="text-sm text-red-700">Escolha pelo menos 1 serviço.</p>
          )}

          {agruparPorCategoria(catalogo, busca).map(([categoria, lista]) => (
            <div key={categoria}>
              <p className="px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{categoria}</p>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                {lista.map((s) => {
                  const e = escolhas.find((x) => x.servicoId === s.id);
                  const u = unidade(s.unidade);
                  const errosS: { quantidade?: string; preco?: string } = e && tentou ? errosServico(e, s) : {};
                  const erroQtd = errosS.quantidade;
                  const menor = Math.min(s.precos.simples, s.precos.medio, s.precos.complexo);
                  const maior = Math.max(s.precos.simples, s.precos.medio, s.precos.complexo);
                  return (
                    <li key={s.id} className={e ? "bg-blue-50" : ""}>
                      <button
                        type="button"
                        onClick={() => alternarServico(s)}
                        aria-pressed={!!e}
                        className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold ${
                            e ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white"
                          }`}
                          aria-hidden
                        >
                          {e ? "✓" : ""}
                        </span>
                        <span className="min-w-0 flex-1 text-slate-900">{s.nome}</span>
                        <span className="shrink-0 text-sm text-slate-600">
                          {menor === maior ? dinheiroCurto(menor) : `${dinheiroCurto(menor)} a ${dinheiroCurto(maior).replace("R$ ", "")}`}/{u.abrev}
                        </span>
                      </button>
                      {e && (
                        <div className="flex items-center gap-2 px-3 pb-3 pl-12">
                          <span className="text-sm text-slate-600">Quantidade:</span>
                          <button
                            type="button"
                            onClick={() => passoQtd(s.id, -1)}
                            aria-label="Diminuir"
                            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg"
                          >
                            −
                          </button>
                          <input
                            value={e.qtdTexto}
                            onChange={(ev) => {
                              let t = ev.target.value.replace(/[^\d.,]/g, "");
                              if (!u.aceitaDecimal) t = t.replace(/[.,]/g, "");
                              mudarQtdServico(s.id, t);
                            }}
                            inputMode={u.aceitaDecimal ? "decimal" : "numeric"}
                            aria-label={`Quantidade de ${s.nome}`}
                            className={`${inputBase} w-20 text-center ${erroQtd ? "border-red-400" : "border-slate-300"}`}
                          />
                          <button
                            type="button"
                            onClick={() => passoQtd(s.id, 1)}
                            aria-label="Aumentar"
                            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg"
                          >
                            +
                          </button>
                          <span className="text-sm text-slate-600">{u.abrev}</span>
                        </div>
                      )}
                      {erroQtd && <p className="px-3 pb-2 pl-12 text-xs text-red-700">{erroQtd}</p>}
                      {e && <PrecoServico e={e} s={s} erro={errosS.preco} modo={modo} onMudar={(novo) => mudarEscolha(s.id, novo)} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <p className="text-center text-sm text-slate-600">
            Serviço que não está na lista? Adicione depois, dentro do orçamento.
          </p>
          <form action={criarOrcamento} className="text-center">
            {ponto && <input type="hidden" name="ponto" value={ponto} />}
            <BotaoPartida className="min-h-11 rounded-lg px-4 text-sm font-medium text-blue-700 hover:underline">
              Prefere começar do zero? Criar orçamento em branco
            </BotaoPartida>
          </form>
        </section>
      ) : (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">
            Sugestões para os serviços que você escolheu. Marque os que vai usar; nada entra sem marcar.
          </p>

          {/* Uma seção por serviço escolhido, com os materiais só dele. */}
          {escolhidos.map(({ escolha, servico }) => {
            const doServico = consolidados.filter((m) => m.servicos.length === 1 && m.servicos[0] === servico.nome);
            const emComum = consolidados.filter((m) => m.servicos.length > 1 && m.servicos.includes(servico.nome)).length;
            const temLista = !!sugestoesDoServico(servico.chave);
            const q = lerQuantidade(escolha.qtdTexto);
            return (
              <div key={servico.id}>
                <h2 className="mb-1 px-1 text-sm font-semibold text-slate-800">
                  🛠️ {servico.nome}
                  {q.ok && <span className="font-normal text-slate-600"> · {quantidadeComUnidade(q.valor, servico.unidade, "curta")}</span>}
                </h2>
                {doServico.length > 0 ? (
                  listaDeMateriais(doServico, false)
                ) : (
                  <p className="rounded-xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
                    {!temLista
                      ? "Sem sugestões de material para este serviço."
                      : emComum
                        ? "Os materiais deste serviço estão em \"Usados em mais de um serviço\", abaixo."
                        : "Normalmente não usa material."}
                  </p>
                )}
                {emComum > 0 && doServico.length > 0 && (
                  <p className="px-1 pt-1 text-xs text-slate-600">
                    + {emComum} {emComum === 1 ? "material" : "materiais"} em &quot;Usados em mais de um serviço&quot;, abaixo.
                  </p>
                )}
              </div>
            );
          })}

          {/* Materiais que servem a mais de um serviço: uma linha só, com a soma. */}
          {consolidados.some((m) => m.servicos.length > 1) && (
            <div>
              <h2 className="mb-1 px-1 text-sm font-semibold text-slate-800">🔗 Usados em mais de um serviço</h2>
              {listaDeMateriais(
                consolidados.filter((m) => m.servicos.length > 1),
                true,
              )}
            </div>
          )}

          {/* Materiais fora da lista */}
          {livres.map((l) => {
            const lembrado = precos[chaveMaterial(l.nome)];
            const erros = tentou ? errosValores(l, l.unidade) : {};
            const mudar = (novo: Partial<Livre>) => setLivres((ls) => ls.map((x) => (x.id === l.id ? { ...x, ...novo } : x)));
            return (
              <div key={l.id} className="space-y-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-600">Material (não está na lista)</span>
                  <input
                    value={l.nome}
                    onChange={(e) => mudar({ nome: e.target.value })}
                    onBlur={() => !l.precoTexto && lembrado && mudar({ precoTexto: dinheiroParaCampo(lembrado.precoCentavos) })}
                    placeholder="Ex.: Caixa de passagem 4x4"
                    maxLength={200}
                    autoFocus
                    className={`${inputBase} ${tentou && !l.nome.trim() ? "border-red-400" : "border-slate-300"}`}
                  />
                  {tentou && !l.nome.trim() && <span className="mt-1 block text-xs text-red-700">Escreva o nome do material.</span>}
                </label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Unidade">
                  {UNIDADES_LIVRES.map((x) => (
                    <button
                      key={x}
                      type="button"
                      role="radio"
                      aria-checked={l.unidade === x}
                      onClick={() => mudar({ unidade: x })}
                      className={`min-h-11 rounded-full border px-3 text-sm font-medium ${
                        l.unidade === x ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {unidade(x).rotulo.replace(" linear", "")}
                    </button>
                  ))}
                </div>
                <CamposQtdPreco valorUnidade={l.unidade} valores={l} erros={erros} onMudar={mudar} />
                <DicaPreco p={lembrado} />
                <button type="button" onClick={() => setLivres(livres.filter((x) => x.id !== l.id))} className="text-xs font-medium text-red-700 hover:underline">
                  Tirar este material
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              setLivres([...livres, { id: crypto.randomUUID(), nome: "", unidade: "unidade", qtdTexto: "1", precoTexto: "" }])
            }
            className="min-h-11 w-full rounded-lg border-2 border-dashed border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50"
          >
            + Material que não está na lista
          </button>
        </section>
      )}

      {/* Rodapé fixo */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-3xl space-y-2 px-4 py-3">
          {erro && (
            <p role="alert" className="text-sm text-red-700">
              {erro}
            </p>
          )}
          {etapa === 1 ? (
            <button
              type="button"
              onClick={irParaMateriais}
              className="min-h-12 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800"
            >
              {escolhidos.length
                ? `Próximo: materiais (${escolhidos.length} ${escolhidos.length === 1 ? "serviço" : "serviços"}${somaServicos ? ` · ${formatarDinheiro(somaServicos)}` : ""}) →`
                : "Escolha os serviços"}
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEtapa(1)}
                className="min-h-12 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
              >
                ← Serviços
              </button>
              <button
                type="button"
                onClick={criar}
                disabled={criando}
                className="min-h-12 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
              >
                {criando ? "Criando..." : totalMateriais ? `Continuar (+${totalMateriais} materiais) →` : "Continuar sem materiais →"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Preço do serviço marcado: botões Simples · Médio · Complexo com os preços, e o campo
// "Seu preço". Começa vazio: o eletricista escolhe uma faixa ou digita o valor dele.
function PrecoServico({
  e,
  s,
  erro,
  modo,
  onMudar,
}: {
  e: Escolha;
  s: ServicoCatalogo;
  erro?: string;
  modo: "detalhado" | "valor_fechado";
  onMudar: (novo: Partial<Escolha>) => void;
}) {
  const u = unidade(s.unidade);
  const p = lerDinheiro(e.precoTexto);
  const q = lerQuantidade(e.qtdTexto);
  const valor = p.ok ? p.valor : null;
  return (
    <div className="space-y-2 px-3 pb-3 pl-12">
      <BotoesFaixa
        precos={s.precos}
        selecionada={faixaDoValor(s.precos, valor, e.faixa)}
        quando={s.quando}
        onEscolher={(f) => onMudar({ precoTexto: dinheiroParaCampo(s.precos[f]), faixa: f })}
      />
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600">
          Seu preço por {u.singular}
          {modo === "valor_fechado" && <span className="font-normal text-slate-600"> (opcional)</span>}
        </span>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600">R$</span>
          <input
            value={e.precoTexto}
            onChange={(ev) => onMudar({ precoTexto: ev.target.value.replace(/[^\d.,]/g, "") })}
            inputMode="decimal"
            placeholder="Toque numa faixa ou digite"
            aria-label={`Preço de ${s.nome}`}
            className={`${inputBase} pl-10 ${erro ? "border-red-400" : "border-slate-300"}`}
          />
        </div>
        {erro && <span className="mt-1 block text-xs text-red-700">{erro}</span>}
      </label>
      {q.ok && valor !== null && (
        <p className="text-sm font-medium text-slate-700">
          {quantidadeComUnidade(q.valor, s.unidade, "curta")} × {formatarDinheiro(valor)} = {formatarDinheiro(subtotalCentavos(q.valor, valor))}
        </p>
      )}
    </div>
  );
}
