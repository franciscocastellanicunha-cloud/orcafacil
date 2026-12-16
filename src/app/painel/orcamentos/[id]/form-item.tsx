"use client";

import { useState, useTransition, type FormEvent } from "react";
import { BotoesFaixa, dinheiroCurto } from "@/components/botoes-faixa";
import { agruparPorCategoria, type ServicoCatalogo } from "@/lib/catalogo/dados";
import {
  devePerguntarPreco,
  FAIXA_PADRAO,
  faixaDoValor,
  faixaParaGravar,
  rotuloFaixa,
  type Faixa,
} from "@/lib/catalogo/faixas";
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
import { dataDoPreco, type PrecoLembrado } from "@/lib/materiais/materiais";
import { salvarPrecoFaixa } from "../../servicos/actions";

const estiloInput =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2";

function classe(erro?: string) {
  return `${estiloInput} ${
    erro ? "border-red-400 focus:border-red-600 focus:ring-red-600/20" : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
  }`;
}

// Formulário de adicionar/editar um item, com escolha opcional do catálogo de serviços.
export function FormItem({
  inicial,
  jaPerguntouInicial = false,
  unidadeSugerida,
  modo,
  catalogo,
  precoLembrado,
  onSalvar,
  onCancelar,
}: {
  inicial?: ItemOrcamento;
  precoLembrado?: PrecoLembrado; // material: último preço usado
  jaPerguntouInicial?: boolean;
  unidadeSugerida: string;
  modo: ModoExibicao;
  catalogo: ServicoCatalogo[];
  onSalvar: (item: ItemOrcamento, jaPerguntouPreco: boolean) => void;
  onCancelar: () => void;
}) {
  const ehMaterial = !!inicial?.material;
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [qtdTexto, setQtdTexto] = useState(inicial ? formatarNumero(inicial.quantidadeMil, { agrupado: false }) : "1");
  const [valorUnidade, setValorUnidade] = useState(unidade(inicial?.unidade ?? unidadeSugerida).valor as string);
  const [valorTexto, setValorTexto] = useState(
    inicial?.valorUnitarioCentavos != null ? dinheiroParaCampo(inicial.valorUnitarioCentavos) : "",
  );
  const [maisOpcoes, setMaisOpcoes] = useState(!unidade(valorUnidade).principal);
  const [tentou, setTentou] = useState(false);

  // ---- catálogo e faixas ----
  const [servicoId, setServicoId] = useState<string | null>(inicial?.servicoId ?? null);
  // Item novo começa pela LISTA de serviços; ao escolher (ou digitar outro nome), vai para os preços.
  const [etapa, setEtapa] = useState<"lista" | "item">(!inicial && catalogo.length > 0 ? "lista" : "item");
  const [busca, setBusca] = useState("");
  // Última faixa marcada antes de editar o valor (é a citada na pergunta). Médio por padrão.
  const [ultimaFaixa, setUltimaFaixa] = useState<Faixa>(
    inicial?.faixa && inicial.faixa !== "personalizado" ? inicial.faixa : FAIXA_PADRAO,
  );
  const [jaPerguntou, setJaPerguntou] = useState(jaPerguntouInicial);
  const [pergunta, setPergunta] = useState<{ faixa: Faixa; valor: number } | null>(null);
  const [enviarAoResponder, setEnviarAoResponder] = useState(false);
  const [avisoPreco, setAvisoPreco] = useState<string>();
  const [salvandoPreco, iniciar] = useTransition();

  // Os preços vêm sempre do catálogo atual (atualiza sozinho depois de "Sim").
  const servico = servicoId ? catalogo.find((s) => s.id === servicoId) ?? null : null;
  const precos = servico?.precos ?? null;

  const u = unidade(valorUnidade);
  const lq = lerQuantidade(qtdTexto);
  const lv = lerDinheiro(valorTexto);
  const valorAtual = lv.ok ? lv.valor : null;
  const faixaMarcada = precos ? faixaDoValor(precos, valorAtual, ultimaFaixa) : null;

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
    if (!u.aceitaDecimal) t = t.replace(/[.,]/g, ""); // bloqueia decimal em unidade, serviço, visita...
    setQtdTexto(t);
  }

  function escolherServico(s: ServicoCatalogo) {
    setServicoId(s.id);
    setDescricao(s.nome);
    setValorUnidade(s.unidade);
    if (!unidade(s.unidade).principal) setMaisOpcoes(true);
    setValorTexto(dinheiroParaCampo(s.precos.medio)); // já vem no Médio
    setUltimaFaixa("medio");
    setJaPerguntou(false);
    setPergunta(null);
    setAvisoPreco(undefined);
    setEtapa("item");
    setBusca("");
  }

  // Serviço que não está na lista: o eletricista digita o nome (e o preço).
  function usarOutroServico(nome: string) {
    setServicoId(null);
    setDescricao(nome);
    if (servicoId) setValorTexto(""); // tira o preço do serviço da lista que estava escolhido
    setPergunta(null);
    setAvisoPreco(undefined);
    setEtapa("item");
    setBusca("");
  }

  function escolherFaixa(f: Faixa) {
    if (!precos) return;
    setValorTexto(dinheiroParaCampo(precos[f]));
    setUltimaFaixa(f);
    setPergunta(null);
  }

  // Pergunta só quando termina de editar o valor (sai do campo), nunca a cada dígito.
  function terminouDeEditarValor() {
    if (!precos || valorAtual === null) return;
    const bate = faixaDoValor(precos, valorAtual, ultimaFaixa);
    if (bate) {
      setUltimaFaixa(bate); // valor de uma faixa: só seleciona o botão
      setPergunta(null);
      return;
    }
    if (devePerguntarPreco({ veioDoCatalogo: true, precos, valor: valorAtual, jaPerguntou })) {
      setPergunta({ faixa: ultimaFaixa, valor: valorAtual });
    }
  }

  // faixaSalva: faixa que acabou de virar "seu preço" com este valor (resposta "Sim").
  function concluir(perguntou: boolean, faixaSalva?: Faixa) {
    if (!lq.ok || !lv.ok) return;
    onSalvar(
      {
        descricao: descricao.trim(),
        quantidadeMil: lq.valor,
        unidade: valorUnidade,
        valorUnitarioCentavos: lv.valor,
        servicoId,
        faixa: faixaSalva ?? faixaParaGravar(precos, lv.valor, ultimaFaixa),
        material: inicial?.material ?? null,
      },
      perguntou,
    );
  }

  function responder(salvarComoMeu: boolean) {
    const p = pergunta;
    setPergunta(null);
    setJaPerguntou(true); // no máximo uma vez por linha
    if (salvarComoMeu && p && servicoId) {
      setUltimaFaixa(p.faixa);
      iniciar(async () => {
        const r = await salvarPrecoFaixa(servicoId, p.faixa, p.valor);
        setAvisoPreco(r.ok ? `Salvo como seu preço ${rotuloFaixa(p.faixa)}.` : r.mensagem);
        if (enviarAoResponder) concluir(true, r.ok ? p.faixa : undefined);
      });
    } else if (enviarAoResponder) {
      concluir(true);
    }
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!valido || !lq.ok || !lv.ok) return;
    // Confirmou direto do campo de valor: pergunta antes de adicionar.
    const precisaPerguntar =
      pergunta !== null ||
      (precos !== null && devePerguntarPreco({ veioDoCatalogo: true, precos, valor: lv.valor, jaPerguntou }));
    if (precisaPerguntar) {
      if (!pergunta && lv.valor !== null) setPergunta({ faixa: ultimaFaixa, valor: lv.valor });
      setEnviarAoResponder(true);
      return;
    }
    concluir(jaPerguntou);
  }

  const visiveis = UNIDADES.filter(
    (x) => x.valor === valorUnidade || (!x.soMaterial && (x.principal || maisOpcoes)) || (ehMaterial && x.soMaterial),
  );
  const grupos = agruparPorCategoria(catalogo, busca);

  // ---------- Etapa 1: escolher o serviço na lista ----------
  if (etapa === "lista") {
    const termo = busca.trim();
    // "Cancelar" volta para o item se já havia algo escolhido; senão fecha o formulário.
    const voltar = () => (inicial || descricao ? setEtapa("item") : onCancelar());
    return (
      <div className="space-y-3">
        <p className="font-semibold text-slate-900">Qual serviço?</p>
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar serviço..."
          aria-label="Buscar serviço"
          autoFocus
          className={classe()}
        />
        <button
          type="button"
          onClick={() => usarOutroServico(termo)}
          className="min-h-11 w-full rounded-lg border-2 border-dashed border-slate-300 px-3 text-left text-sm font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50"
        >
          {termo ? `+ Usar "${termo}" (não está na lista)` : "✏️ Não está na lista? Digitar outro serviço"}
        </button>

        <div className="max-h-[50vh] space-y-3 overflow-y-auto">
          {grupos.length === 0 && <p className="p-2 text-sm text-slate-500">Nenhum serviço da lista com esse nome.</p>}
          {grupos.map(([categoria, lista]) => (
            <div key={categoria}>
              <p className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{categoria}</p>
              <ul className="divide-y divide-slate-100">
                {lista.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => escolherServico(s)}
                      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-blue-50"
                    >
                      <span className="text-slate-900">{s.nome}</span>
                      <span className="shrink-0 text-sm text-slate-500">
                        {dinheiroCurto(s.precos.medio)}/{unidade(s.unidade).abrev}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={voltar}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    );
  }

  // ---------- Etapa 2: preços, quantidade e valor ----------
  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      {servico ? (
        // Serviço da lista: o nome já vem pronto, sem digitar.
        <div className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{servico.nome}</p>
            <p className="text-xs text-slate-500">
              {unidade(servico.unidade).icone} cobrado por {unidade(servico.unidade).rotulo.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEtapa("lista")}
            className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-blue-100"
          >
            Trocar
          </button>
        </div>
      ) : (
        // Serviço fora da lista: o eletricista digita o nome.
        <div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{ehMaterial ? "Nome do material" : "Nome do serviço"}</span>
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Instalação de portão eletrônico"
              autoFocus={!inicial && !descricao}
              className={classe(tentou ? erros.descricao : undefined)}
            />
            {tentou && erros.descricao && <span className="mt-1 block text-xs text-red-700">{erros.descricao}</span>}
          </label>
          {catalogo.length > 0 && !ehMaterial && (
            <button
              type="button"
              onClick={() => setEtapa("lista")}
              className="mt-1 min-h-11 text-sm font-medium text-blue-700 hover:underline"
            >
              📋 Escolher da lista de serviços
            </button>
          )}
        </div>
      )}

      {/* Faixas: Simples · Médio · Complexo (só para o eletricista) */}
      {servico && precos && (
        <BotoesFaixa precos={precos} selecionada={faixaMarcada} quando={servico.quando} onEscolher={escolherFaixa} />
      )}

      {/* Unidade: só escolhe quando o serviço é digitado (o da lista já traz a unidade). */}
      {!servico && (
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
      )}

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
              onChange={(e) => {
                setValorTexto(e.target.value.replace(/[^\d.,]/g, ""));
                setPergunta(null);
              }}
              onBlur={terminouDeEditarValor}
              inputMode="decimal"
              placeholder="0,00"
              className={`${classe(tentou ? erros.valor : undefined)} pl-10`}
            />
          </div>
          {tentou && erros.valor && <span className="mt-1 block text-xs text-red-700">{erros.valor}</span>}
          {precoLembrado && (
            <span className="mt-1 block text-xs text-slate-500">
              Último preço usado: {formatarDinheiro(precoLembrado.precoCentavos)} em {dataDoPreco(precoLembrado.atualizadoEm)}
            </span>
          )}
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

      {/* Pergunta "seu preço": fica abaixo dos botões para não empurrá-los no meio do toque. */}
      {pergunta && (
        <div role="status" className="space-y-2 rounded-lg bg-slate-800 p-3 text-sm text-white shadow-lg">
          <p>
            Usar {formatarDinheiro(pergunta.valor)} como seu preço {rotuloFaixa(pergunta.faixa)} daqui pra frente?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => responder(true)}
              className="min-h-11 flex-1 rounded-lg bg-white px-3 font-semibold text-slate-900 hover:bg-slate-100"
            >
              Sim
            </button>
            <button
              type="button"
              onClick={() => responder(false)}
              className="min-h-11 flex-1 rounded-lg border border-slate-500 px-3 font-medium text-white hover:bg-slate-700"
            >
              Só neste orçamento
            </button>
          </div>
        </div>
      )}
      {salvandoPreco && <p className="text-xs text-slate-500">Salvando seu preço...</p>}
      {avisoPreco && !salvandoPreco && <p className="text-xs text-green-700">{avisoPreco}</p>}
    </form>
  );
}
