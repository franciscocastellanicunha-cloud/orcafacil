"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CampoData } from "@/components/campo-data";
import { CampoNumero, Interruptor, inputBase } from "@/components/controles";
import type { ObraAprovada } from "@/lib/financeiro/dados";
import { CATEGORIAS_DESPESA, categoriaDespesa, resumoAjudantes, type CategoriaDespesa, type Despesa } from "@/lib/financeiro/financeiro";
import { dinheiroParaCampo, formatarDinheiro, lerDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import type { DadosNotas } from "@/lib/financeiro/notas-dados";
import { somaItensNota, type ItemNota } from "@/lib/financeiro/notas";
import { enviarNotaDespesa, excluirDespesa, marcarDespesa, removerNotaDespesa, salvarDespesa } from "../actions";
import { AnexoNota, ItensNota, lerItens, linhaDeItem, prepararArquivoNota, type LinhaItem, type SugestaoMaterial } from "./nota-despesa";

type Props = {
  despesas: Despesa[];
  obras: ObraAprovada[];
  hoje: string;
  abrirNova: boolean;
  obraInicial: string | null;
  notas: DadosNotas;
  sugestoesMateriais: SugestaoMaterial[];
};

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;

export function Despesas(props: Props) {
  const { bfcacheId } = useRouter();
  return <Tela key={bfcacheId} {...props} />;
}

function Tela({ despesas, obras, hoje, abrirNova, obraInicial, notas, sugestoesMateriais }: Props) {
  const router = useRouter();
  const [editando, setEditando] = useState<Despesa | "nova" | null>(abrirNova || obraInicial ? "nova" : null);
  const [ocupado, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const nomeObra = (id: string | null) => (id ? obras.find((o) => o.id === id)?.clienteNome || "Obra" : null);
  const aPagar = despesas.filter((d) => !d.pago).sort((a, b) => (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999"));
  const reembolsar = despesas.filter((d) => d.doBolso && !d.reembolsado);
  const ajudantes = resumoAjudantes(despesas);
  const nomesAjudantes = ajudantes.map((a) => a.nome).filter((n) => n !== "Sem nome");

  const porMes = new Map<string, Despesa[]>();
  for (const d of despesas.slice(0, 200)) porMes.set(d.data.slice(0, 7), [...(porMes.get(d.data.slice(0, 7)) ?? []), d]);

  function marcar(id: string, campo: "pago" | "reembolsado") {
    iniciar(async () => {
      const r = await marcarDespesa(id, campo);
      if (r.ok) router.refresh();
      else setErro(r.mensagem);
    });
  }

  function apagar(d: Despesa) {
    if (!window.confirm(`Apagar "${d.descricao || categoriaDespesa(d.categoria).rotulo}" de ${formatarDinheiro(d.valorCentavos)}?`)) return;
    iniciar(async () => {
      const r = await excluirDespesa(d.id);
      if (r.ok) router.refresh();
      else setErro(r.mensagem);
    });
  }

  const linha = (d: Despesa, acao?: { rotulo: string; onClick: () => void }) => {
    const cat = categoriaDespesa(d.categoria);
    const extras = notas.porDespesa[d.id];
    return (
      <li key={d.id} className="flex items-center gap-3 py-2">
        <span className="text-xl" aria-hidden>
          {cat.icone}
        </span>
        <button type="button" onClick={() => setEditando(d)} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-medium text-slate-900">
            {extras?.notaArquivo && (
              <span aria-label="Com nota fiscal" title="Com nota fiscal">
                🧾{" "}
              </span>
            )}
            {d.descricao || (extras?.loja ? `${cat.rotulo} · ${extras.loja}` : cat.rotulo)}
          </span>
          <span className="block truncate text-xs text-slate-600">
            {formatarData(d.data)} · {cat.rotulo}
            {d.descricao && extras?.loja && ` · ${extras.loja}`}
            {extras && extras.itens.length > 0 && ` · ${extras.itens.length} ${extras.itens.length === 1 ? "material" : "materiais"}`}
            {d.ajudante && ` · ${d.ajudante}`}
            {nomeObra(d.orcamentoId) && ` · Obra: ${nomeObra(d.orcamentoId)}`}
            {!d.pago && d.vencimento && ` · vence ${formatarData(d.vencimento)}`}
          </span>
        </button>
        <span className={`shrink-0 font-semibold ${d.categoria === "retirada" ? "text-slate-600" : "text-slate-900"}`}>{formatarDinheiro(d.valorCentavos)}</span>
        {acao && (
          <button type="button" onClick={acao.onClick} disabled={ocupado} className="min-h-11 shrink-0 rounded-lg bg-green-700 px-3 text-xs font-semibold text-white disabled:opacity-60">
            {acao.rotulo}
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {editando ? (
        <FormDespesa
          inicial={editando === "nova" ? null : editando}
          obras={obras}
          hoje={hoje}
          obraInicial={obraInicial}
          nomesAjudantes={nomesAjudantes}
          notas={notas}
          sugestoesMateriais={sugestoesMateriais}
          onAviso={(m, ehErro) => (ehErro ? setErro(m) : (setAviso(m), setErro("")))}
          onFechar={() => setEditando(null)}
          onApagar={editando !== "nova" ? () => { apagar(editando); setEditando(null); } : undefined}
        />
      ) : (
        <button type="button" onClick={() => (setEditando("nova"), setAviso(""))} className="min-h-14 w-full rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800">
          + Nova despesa
        </button>
      )}

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      {aviso && !editando && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-800 ring-1 ring-green-200">
          {aviso}
        </p>
      )}

      {aPagar.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">Contas a pagar · {formatarDinheiro(aPagar.reduce((s, d) => s + d.valorCentavos, 0))}</h2>
          <ul className="divide-y divide-slate-100">{aPagar.map((d) => linha(d, { rotulo: "Paguei", onClick: () => marcar(d.id, "pago") }))}</ul>
        </section>
      )}

      {reembolsar.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">Material do seu bolso a reembolsar · {formatarDinheiro(reembolsar.reduce((s, d) => s + d.valorCentavos, 0))}</h2>
          <ul className="divide-y divide-slate-100">{reembolsar.map((d) => linha(d, { rotulo: "Reembolsado", onClick: () => marcar(d.id, "reembolsado") }))}</ul>
        </section>
      )}

      {ajudantes.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">👷 Ajudantes</h2>
          <ul className="mt-1 divide-y divide-slate-100 text-sm">
            {ajudantes.map((a) => (
              <li key={a.nome} className="flex justify-between gap-2 py-2">
                <span className="font-medium text-slate-900">{a.nome}</span>
                <span className="text-right text-slate-600">
                  Já paguei {formatarDinheiro(a.pagoCentavos)}
                  {a.devoCentavos > 0 && <strong className="block text-red-700">Devo {formatarDinheiro(a.devoCentavos)}</strong>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {despesas.length === 0 && !editando && <p className="text-sm text-slate-600">Nenhuma despesa registrada ainda.</p>}

      {[...porMes].map(([mes, lista]) => {
        const negocio = lista.filter((d) => d.pago && d.categoria !== "retirada").reduce((s, d) => s + d.valorCentavos, 0);
        return (
          <section key={mes} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <h2 className="flex justify-between font-semibold text-slate-900">
              <span>{nomeMes(mes)}</span>
              <span>{formatarDinheiro(negocio)}</span>
            </h2>
            <ul className="divide-y divide-slate-100">{lista.map((d) => linha(d))}</ul>
          </section>
        );
      })}
    </div>
  );
}

function FormDespesa({
  inicial,
  obras,
  hoje,
  obraInicial,
  nomesAjudantes,
  notas,
  sugestoesMateriais,
  onAviso,
  onFechar,
  onApagar,
}: {
  inicial: Despesa | null;
  obras: ObraAprovada[];
  hoje: string;
  obraInicial: string | null;
  nomesAjudantes: string[];
  notas: DadosNotas;
  sugestoesMateriais: SugestaoMaterial[];
  onAviso: (mensagem: string, ehErro: boolean) => void;
  onFechar: () => void;
  onApagar?: () => void;
}) {
  const router = useRouter();
  const [categoria, setCategoria] = useState<CategoriaDespesa | null>(inicial?.categoria ?? null);
  const [valorTexto, setValorTexto] = useState(inicial ? dinheiroParaCampo(inicial.valorCentavos) : "");
  const [data, setData] = useState(inicial?.data ?? hoje);
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [obra, setObra] = useState(inicial?.orcamentoId ?? obraInicial ?? "");
  const [ajudante, setAjudante] = useState(inicial?.ajudante ?? "");
  const [naoPaguei, setNaoPaguei] = useState(inicial ? !inicial.pago : false);
  const [vencimento, setVencimento] = useState(inicial?.vencimento ?? "");
  const [doBolso, setDoBolso] = useState(inicial?.doBolso ?? false);
  const extras = inicial ? notas.porDespesa[inicial.id] : undefined;
  const [loja, setLoja] = useState(extras?.loja ?? "");
  const [linhas, setLinhas] = useState<LinhaItem[]>(() => (extras?.itens ?? []).map((i, n) => linhaDeItem(i, n + 1)));
  const [atualizarPrecos, setAtualizarPrecos] = useState(true);
  const [arquivoNovo, setArquivoNovo] = useState<File | null>(null);
  const [removerNota, setRemoverNota] = useState(false);
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();
  const ehMaterial = categoria === "material";
  const valorAtual = (() => {
    const v = lerDinheiro(valorTexto);
    return v.ok ? v.valor : null;
  })();

  function salvar() {
    if (!categoria) return setErro("Escolha a categoria.");
    const lidos = ehMaterial && notas.disponivel ? lerItens(linhas) : { ok: true as const, itens: [] as ItemNota[] };
    if (!lidos.ok) return setErro(lidos.erro);
    // Sem valor digitado, mas com materiais: o valor é a soma deles.
    let l = lerDinheiro(valorTexto);
    if (l.ok && !l.valor && lidos.itens.length) l = { ok: true, valor: somaItensNota(lidos.itens) };
    if (!l.ok || !l.valor) return setErro(l.ok ? "Informe o valor." : l.erro);
    if (!data) return setErro("Informe a data.");
    iniciar(async () => {
      // Prepara a foto antes de salvar: se ela não servir, nada é salvo.
      let arquivo: File | null = null;
      if (arquivoNovo && notas.disponivel) {
        try {
          arquivo = await prepararArquivoNota(arquivoNovo);
        } catch (e) {
          return setErro(e instanceof Error ? e.message : "Não foi possível ler a foto.");
        }
      }
      const r = await salvarDespesa({
        id: inicial?.id ?? null,
        data,
        descricao,
        categoria,
        valorCentavos: l.valor!,
        orcamentoId: obra || null,
        ajudante,
        pago: !naoPaguei,
        vencimento: naoPaguei ? vencimento || null : null,
        doBolso,
        reembolsado: inicial?.reembolsado ?? false,
        ...(notas.disponivel ? { nota: { loja, itens: lidos.itens, atualizarPrecos } } : {}),
      });
      if (!r.ok || !r.id) return setErro(r.ok ? "Não foi possível salvar a despesa." : r.mensagem);

      // A despesa já está salva: problema com a nota vira aviso, e o formulário fecha.
      let mensagem = r.mensagem ?? "Despesa salva!";
      let ehErro = false;
      if (arquivo) {
        const dados = new FormData();
        dados.set("id", r.id);
        dados.set("arquivo", arquivo);
        const n = await enviarNotaDespesa(dados).catch(() => ({ ok: false as const, mensagem: "a foto é grande demais ou a internet caiu." }));
        if (n.ok) mensagem = `${mensagem} Nota anexada.`;
        else [mensagem, ehErro] = [`Despesa salva, mas a nota não foi enviada: ${n.mensagem} Abra a despesa e tente de novo.`, true];
      } else if (removerNota && extras?.notaArquivo) {
        const n = await removerNotaDespesa(r.id);
        if (!n.ok) [mensagem, ehErro] = [`Despesa salva, mas a nota não foi removida: ${n.mensagem}`, true];
      }
      onAviso(mensagem, ehErro);
      onFechar();
      router.refresh();
    });
  }

  return (
    <section className="space-y-4 rounded-xl bg-white p-4 shadow-sm ring-2 ring-blue-600">
      <h2 className="text-lg font-semibold text-slate-900">{inicial ? "Editar despesa" : "Nova despesa"}</h2>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Categoria</legend>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIAS_DESPESA.map((c) => (
            <button
              key={c.valor}
              type="button"
              aria-pressed={categoria === c.valor}
              onClick={() => setCategoria(c.valor)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 text-xs font-semibold leading-tight ${
                categoria === c.valor ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600" : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <span className="text-lg" aria-hidden>
                {c.icone}
              </span>
              {c.rotulo}
            </button>
          ))}
        </div>
        {categoria === "retirada" && <p className="mt-2 text-xs text-slate-600">Retirada é o dinheiro que você tira para você: não entra como gasto do negócio.</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Valor</span>
          <CampoNumero rotulo="Valor da despesa" prefixo="R$" valor={valorTexto} onMudar={setValorTexto} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Data</span>
          <CampoData value={data} onChange={setData} className={`${inputBase} border-slate-300`} />
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Descrição (opcional)</span>
        <input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={200} placeholder="Ex.: cabos e disjuntores na loja X" className={`${inputBase} border-slate-300`} />
      </label>

      {categoria === "ajudante" && (
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nome do ajudante</span>
          <input value={ajudante} onChange={(e) => setAjudante(e.target.value)} list="ajudantes-conhecidos" maxLength={80} className={`${inputBase} border-slate-300`} />
          <datalist id="ajudantes-conhecidos">
            {nomesAjudantes.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      )}

      {categoria !== "retirada" && (
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Obra (para calcular o lucro dela)</span>
          <select value={obra} onChange={(e) => setObra(e.target.value)} className={`${inputBase} border-slate-300`}>
            <option value="">Nenhuma (gasto geral)</option>
            {obras.map((o) => (
              <option key={o.id} value={o.id}>
                {o.clienteNome || "Sem nome"} · {formatarData(o.aprovadoEm)}
              </option>
            ))}
          </select>
        </label>
      )}

      {categoria === "material" && (
        <Interruptor ligado={doBolso} onMudar={setDoBolso} dica="O cliente ainda vai te devolver esse dinheiro.">
          Paguei do meu bolso
        </Interruptor>
      )}

      {categoria !== "retirada" &&
        (notas.disponivel ? (
          <AnexoNota
            despesaId={inicial?.id ?? null}
            arquivoAtual={extras?.notaArquivo ?? null}
            novo={arquivoNovo}
            onNovo={setArquivoNovo}
            remover={removerNota}
            onRemover={setRemoverNota}
          />
        ) : (
          <p className="text-xs text-slate-600">Para anexar a nota fiscal, rode o arquivo 013_notas_fiscais.sql no Supabase.</p>
        ))}

      {ehMaterial && notas.disponivel && (
        <>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Loja (opcional)</span>
            <input value={loja} onChange={(e) => setLoja(e.target.value)} list="lojas-conhecidas" maxLength={120} placeholder="Ex.: Elétrica Central" className={`${inputBase} border-slate-300`} />
            <datalist id="lojas-conhecidas">
              {notas.lojas.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <ItensNota
            linhas={linhas}
            onMudar={setLinhas}
            sugestoes={sugestoesMateriais}
            valorDespesa={valorAtual}
            onUsarSoma={(c) => setValorTexto(dinheiroParaCampo(c))}
            atualizarPrecos={atualizarPrecos}
            onAtualizarPrecos={setAtualizarPrecos}
          />
        </>
      )}

      <div>
        <Interruptor ligado={naoPaguei} onMudar={setNaoPaguei} dica={'Fica em "Contas a pagar" até você marcar como paga.'}>
          Ainda não paguei
        </Interruptor>
        {naoPaguei && (
          <div className="mt-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">Vencimento</span>
            <CampoData value={vencimento} onChange={setVencimento} className={`${inputBase} border-slate-300`} />
          </div>
        )}
      </div>

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onFechar} className="min-h-12 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50">
          Cancelar
        </button>
        <button type="button" onClick={salvar} disabled={ocupado} className="min-h-12 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">
          {ocupado ? "Salvando..." : "Salvar despesa"}
        </button>
      </div>
      {onApagar && (
        <button type="button" onClick={onApagar} className="min-h-11 w-full rounded-lg text-sm font-medium text-red-700 hover:bg-red-50">
          Apagar despesa
        </button>
      )}
    </section>
  );
}
