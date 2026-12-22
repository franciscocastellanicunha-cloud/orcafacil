"use client";

// Etapa "Finalizar orçamento": valores finais, pagamento, opções do PDF e envio.
// Tudo que se repete (validade, dados de pagamento, opções do PDF) já vem preenchido.
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CampoData } from "@/components/campo-data";
import { CampoNumero, Interruptor, Segmentado, inputBase } from "@/components/controles";
import { EtapasOrcamento } from "@/components/etapas-orcamento";
import { mascararTelefone } from "@/lib/formatos";
import { formatarData } from "@/lib/orcamento/dados";
import { dinheiroParaCampo, formatarDinheiro, lerDinheiro } from "@/lib/orcamento/calculos";
import { FORMAS_PAGAMENTO, type Finalizacao, type FormaPagamento } from "@/lib/orcamento/finalizacao";
import {
  PARCELAS_MAX,
  PARCELAS_MIN,
  calcularSinal,
  calcularValores,
  dividirEmParcelas,
  formatarPercentual,
  lerPercentual,
  percentualParaCampo,
  somarDias,
  validarCondicao,
  type Condicao,
  type TipoValor,
  type ValorOuPercentual,
} from "@/lib/orcamento/pagamento";
import { resumoPagamento, temDadosPagamento, type DadosPagamento, type OpcoesPdf } from "@/lib/negocio/configuracoes";
import { FormPagamento } from "@/app/painel/negocio/form-pagamento";
import { CamposOpcoesPdf, type PaginaApresentacao } from "@/app/painel/negocio/opcoes-pdf";
import { salvarFinalizacao, type ResultadoFinalizar } from "../../actions";

type Props = {
  id: string;
  cliente: { nome: string; telefone: string };
  baseCentavos: number; // serviços + materiais (ou valor fechado)
  valorFechado: boolean;
  inicial: Finalizacao;
  pagamento: DadosPagamento;
  paginas: PaginaApresentacao[];
  hoje: string;
  configDisponivel: boolean;
};

// Sem a chave, o Next reabriria a tela com o que foi digitado na visita anterior.
export function FinalizarOrcamento(props: Props) {
  const { bfcacheId } = useRouter();
  return <Tela key={`${bfcacheId}|${props.id}`} {...props} />;
}

const OPCOES_RS_PCT: { valor: TipoValor; rotulo: string }[] = [
  { valor: "reais", rotulo: "R$" },
  { valor: "percentual", rotulo: "%" },
];

const campoDe = (v: ValorOuPercentual | null) => (v ? (v.tipo === "reais" ? dinheiroParaCampo(v.valor) : percentualParaCampo(v.valor)) : "");

// Lê "R$ ou %" digitado. Vazio = erro (o campo está ligado).
function lerValorOuPct(tipo: TipoValor, texto: string): { ok: true; valor: ValorOuPercentual } | { ok: false; erro: string } {
  if (tipo === "percentual") {
    const l = lerPercentual(texto);
    return l.ok ? { ok: true, valor: { tipo, valor: l.valor } } : l;
  }
  const l = lerDinheiro(texto);
  if (!l.ok) return l;
  if (!l.valor) return { ok: false, erro: "Informe o valor." };
  return { ok: true, valor: { tipo, valor: l.valor } };
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
      {children}
    </section>
  );
}

function Rotulo({ children }: { children: ReactNode }) {
  return <span className="mb-1 block text-sm font-medium text-slate-700">{children}</span>;
}

function Tela({ id, cliente, baseCentavos, valorFechado, inicial, pagamento: pagamentoInicial, paginas: paginasIniciais, hoje, configDisponivel }: Props) {
  const router = useRouter();
  const ini = inicial;

  // ---- cliente ----
  const [clienteNome, setClienteNome] = useState(cliente.nome);
  const [clienteTelefone, setClienteTelefone] = useState(mascararTelefone(cliente.telefone));

  // ---- valores ----
  const [validade, setValidade] = useState(ini.validade);
  const [maoObraTexto, setMaoObraTexto] = useState(ini.maoObraCentavos ? dinheiroParaCampo(ini.maoObraCentavos) : "");
  const [deslocamentoLigado, setDeslocamentoLigado] = useState(ini.deslocamentoCentavos !== null);
  const [deslocamentoTexto, setDeslocamentoTexto] = useState(ini.deslocamentoCentavos ? dinheiroParaCampo(ini.deslocamentoCentavos) : "");
  const [nfLigado, setNfLigado] = useState(ini.notaFiscal !== null);
  const [nfTipo, setNfTipo] = useState<TipoValor>(ini.notaFiscal?.tipo ?? "percentual");
  const [nfTexto, setNfTexto] = useState(campoDe(ini.notaFiscal));

  // ---- pagamento ----
  const [condicaoTipo, setCondicaoTipo] = useState<Condicao["tipo"]>(ini.condicao.tipo);
  const [parcelasTexto, setParcelasTexto] = useState(ini.condicao.tipo === "parcelado" ? String(ini.condicao.parcelas) : "2");
  const [primeiraData, setPrimeiraData] = useState(ini.condicao.tipo === "parcelado" ? ini.condicao.primeiraData : somarDias(hoje, 30));
  const [sinalTipo, setSinalTipo] = useState<TipoValor>(ini.condicao.tipo === "sinal" ? ini.condicao.sinal.tipo : "percentual");
  const [sinalTexto, setSinalTexto] = useState(ini.condicao.tipo === "sinal" ? campoDe(ini.condicao.sinal) : "");
  const [formas, setFormas] = useState<FormaPagamento[]>(ini.formas);
  const [incluirDados, setIncluirDados] = useState(ini.incluirDadosPagamento);
  const [pagamento, setPagamento] = useState(pagamentoInicial);
  const [editandoPagamento, setEditandoPagamento] = useState(false);
  const [observacoes, setObservacoes] = useState(ini.observacoes);

  // ---- PDF ----
  const [pdf, setPdf] = useState<OpcoesPdf>(ini.pdf);
  const [paginas, setPaginas] = useState(paginasIniciais);
  const [opcoesAbertas, setOpcoesAbertas] = useState(false);
  const [usarComoPadrao, setUsarComoPadrao] = useState(false);

  const [resultado, setResultado] = useState<ResultadoFinalizar | null>(null);
  const [ocupado, iniciar] = useTransition();

  // ---- leituras e contas (ao vivo) ----
  const erros: Record<string, string> = {};
  const lMaoObra = lerDinheiro(maoObraTexto);
  if (!lMaoObra.ok) erros.maoObra = lMaoObra.erro;
  const maoObraCentavos = lMaoObra.ok ? lMaoObra.valor : null;

  let deslocamentoCentavos: number | null = null;
  if (deslocamentoLigado) {
    const l = lerDinheiro(deslocamentoTexto);
    if (!l.ok) erros.deslocamento = l.erro;
    else if (l.valor === null) erros.deslocamento = "Informe o valor (ou desligue o deslocamento).";
    else deslocamentoCentavos = l.valor;
  }

  let notaFiscal: ValorOuPercentual | null = null;
  if (nfLigado) {
    const l = lerValorOuPct(nfTipo, nfTexto);
    if (l.ok) notaFiscal = l.valor;
    else erros.notaFiscal = l.erro;
  }

  const valores = calcularValores({ baseCentavos, maoObraCentavos: maoObraCentavos ?? 0, deslocamentoCentavos, notaFiscal });
  const total = valores.totalCentavos;

  let condicao: Condicao | null = { tipo: "a_vista" };
  if (condicaoTipo === "parcelado") {
    const n = Number(parcelasTexto);
    if (!/^\d+$/.test(parcelasTexto) || n < PARCELAS_MIN || n > PARCELAS_MAX) {
      erros.parcelas = `De ${PARCELAS_MIN} a ${PARCELAS_MAX} parcelas.`;
      condicao = null;
    } else if (!primeiraData) {
      erros.primeiraData = "Informe a data da 1ª parcela.";
      condicao = null;
    } else condicao = { tipo: "parcelado", parcelas: n, primeiraData };
  } else if (condicaoTipo === "sinal") {
    const l = lerValorOuPct(sinalTipo, sinalTexto);
    if (l.ok) condicao = { tipo: "sinal", sinal: l.valor };
    else {
      erros.sinal = l.erro;
      condicao = null;
    }
  }
  if (condicao) {
    const e = validarCondicao(total, condicao);
    if (e) erros[condicao.tipo === "sinal" ? "sinal" : "parcelas"] = e;
  }
  if (!validade) erros.validade = "Informe a validade (dd/mm/aaaa).";

  const temPagamentoSalvo = temDadosPagamento(pagamento);

  function montar(): Finalizacao | null {
    if (Object.keys(erros).length || !condicao) return null;
    return {
      validade,
      maoObraCentavos,
      deslocamentoCentavos,
      notaFiscal,
      condicao,
      formas,
      incluirDadosPagamento: incluirDados,
      observacoes,
      pdf,
    };
  }

  function salvarE(acao: "rascunho" | "enviar", depois: () => void) {
    const f = montar();
    if (!f) {
      setResultado({ ok: false, mensagem: "Confira os campos em vermelho." });
      return;
    }
    iniciar(async () => {
      const r = await salvarFinalizacao(id, { nome: clienteNome, telefone: clienteTelefone }, f, acao, usarComoPadrao);
      setResultado(r);
      if (r.ok) depois();
    });
  }

  const voltar = () => salvarE("rascunho", () => router.push(`/painel/orcamentos/${id}`));
  const visualizar = () => salvarE("rascunho", () => router.push(`/painel/orcamentos/${id}/previa`));
  const enviar = () => salvarE("enviar", () => router.push(`/painel/orcamentos/${id}/previa?enviar=1`));

  const alternarForma = (f: FormaPagamento) =>
    setFormas((atual) => (atual.includes(f) ? atual.filter((x) => x !== f) : FORMAS_PAGAMENTO.map((x) => x.valor).filter((x) => x === f || atual.includes(x))));

  const parcelasPrevia = condicao?.tipo === "parcelado" && !erros.parcelas ? dividirEmParcelas(total, condicao.parcelas) : null;
  const sinalPrevia = condicao?.tipo === "sinal" && !erros.sinal ? calcularSinal(total, condicao.sinal) : null;

  return (
    <div className="space-y-4 pb-36">
      <div>
        <button type="button" onClick={voltar} disabled={ocupado} className="text-sm font-medium text-blue-700 hover:underline">
          ← Voltar aos itens
        </button>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Finalizar orçamento</h1>
      </div>

      <EtapasOrcamento atual={2} onIr={voltar} ocupado={ocupado} />

      {!configDisponivel && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          Falta rodar o arquivo <strong>007_finalizar_orcamento.sql</strong> no Supabase. Sem ele, esta etapa não salva.
        </p>
      )}

      {/* Cliente: necessário para enviar pelo WhatsApp */}
      <Bloco titulo="Cliente">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <Rotulo>Nome</Rotulo>
            <input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Nome do cliente" className={`${inputBase} border-slate-300`} />
          </label>
          <label className="block">
            <Rotulo>WhatsApp</Rotulo>
            <input
              value={clienteTelefone}
              onChange={(e) => setClienteTelefone(mascararTelefone(e.target.value))}
              inputMode="tel"
              placeholder="(61) 99999-1234"
              className={`${inputBase} border-slate-300`}
            />
          </label>
        </div>
      </Bloco>

      {/* ---------- Valores ---------- */}
      <Bloco titulo="Valores">
        <div className="block">
          <Rotulo>Validade do orçamento</Rotulo>
          <CampoData value={validade} onChange={setValidade} className={`${inputBase} ${erros.validade ? "border-red-400" : "border-slate-300"}`} />
          {erros.validade ? (
            <span className="mt-1 block text-xs text-red-700">{erros.validade}</span>
          ) : (
            validade && <span className="mt-1 block text-xs text-slate-600">Válido até {formatarData(validade)}.</span>
          )}
        </div>

        <div>
          <Rotulo>Valor da mão de obra (R$)</Rotulo>
          <CampoNumero rotulo="Valor da mão de obra" prefixo="R$" valor={maoObraTexto} onMudar={setMaoObraTexto} erro={erros.maoObra} />
        </div>

        <div>
          <Interruptor ligado={deslocamentoLigado} onMudar={setDeslocamentoLigado}>
            Custo de deslocamento
          </Interruptor>
          {deslocamentoLigado && (
            <CampoNumero rotulo="Custo de deslocamento" prefixo="R$" valor={deslocamentoTexto} onMudar={setDeslocamentoTexto} erro={erros.deslocamento} />
          )}
        </div>

        <div>
          <Interruptor ligado={nfLigado} onMudar={setNfLigado}>
            Acréscimo para emissão de nota fiscal
          </Interruptor>
          {nfLigado && (
            <div className="space-y-1">
              <div className="flex items-start gap-2">
                <Segmentado rotulo="Acréscimo em reais ou percentual" valor={nfTipo} opcoes={OPCOES_RS_PCT} onMudar={(v) => { setNfTipo(v); setNfTexto(""); }} />
                <CampoNumero
                  rotulo="Acréscimo para nota fiscal"
                  prefixo={nfTipo === "reais" ? "R$" : undefined}
                  sufixo={nfTipo === "percentual" ? "%" : undefined}
                  placeholder={nfTipo === "reais" ? "0,00" : "Ex.: 6"}
                  valor={nfTexto}
                  onMudar={setNfTexto}
                  erro={erros.notaFiscal}
                />
              </div>
              {nfTipo === "percentual" && notaFiscal && (
                <p className="text-sm text-slate-600">
                  {formatarPercentual(notaFiscal.valor)} sobre {formatarDinheiro(valores.subtotalCentavos)} = <strong>{formatarDinheiro(valores.notaFiscalCentavos)}</strong>
                </p>
              )}
            </div>
          )}
        </div>

        <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">{valorFechado ? "Valor fechado" : "Serviços e materiais"}</dt>
            <dd>{formatarDinheiro(valores.baseCentavos)}</dd>
          </div>
          {valores.maoObraCentavos > 0 && (
            <div className="flex justify-between">
              <dt className="text-slate-600">Mão de obra</dt>
              <dd>{formatarDinheiro(valores.maoObraCentavos)}</dd>
            </div>
          )}
          {valores.deslocamentoCentavos > 0 && (
            <div className="flex justify-between">
              <dt className="text-slate-600">Deslocamento</dt>
              <dd>{formatarDinheiro(valores.deslocamentoCentavos)}</dd>
            </div>
          )}
          {valores.notaFiscalCentavos > 0 && (
            <div className="flex justify-between">
              <dt className="text-slate-600">Nota fiscal</dt>
              <dd>{formatarDinheiro(valores.notaFiscalCentavos)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <dt>Total do orçamento</dt>
            <dd>{formatarDinheiro(total)}</dd>
          </div>
        </dl>
      </Bloco>

      {/* ---------- Pagamento ---------- */}
      <Bloco titulo="Pagamento">
        <div>
          <Rotulo>Condição</Rotulo>
          <Segmentado
            rotulo="Condição de pagamento"
            valor={condicaoTipo}
            opcoes={[
              { valor: "a_vista", rotulo: "À vista" },
              { valor: "parcelado", rotulo: "Parcelado" },
              { valor: "sinal", rotulo: "Sinal" },
            ]}
            onMudar={setCondicaoTipo}
          />
        </div>

        {condicaoTipo === "parcelado" && (
          <div className="space-y-3 rounded-lg bg-slate-50 p-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Rotulo>Nº de parcelas</Rotulo>
                <CampoNumero rotulo="Número de parcelas" inputMode="numeric" placeholder="2" valor={parcelasTexto} onMudar={(v) => setParcelasTexto(v.replace(/\D/g, "").slice(0, 2))} erro={erros.parcelas} />
              </div>
              <div>
                <Rotulo>1ª parcela</Rotulo>
                <CampoData value={primeiraData} onChange={setPrimeiraData} className={`${inputBase} ${erros.primeiraData ? "border-red-400" : "border-slate-300"}`} />
                {erros.primeiraData && <span className="mt-1 block text-xs text-red-700">{erros.primeiraData}</span>}
              </div>
            </div>
            {parcelasPrevia && (
              <p className="text-sm text-slate-700">
                {parcelasPrevia[0] === parcelasPrevia[parcelasPrevia.length - 1] ? (
                  <>
                    <strong>{parcelasPrevia.length}x de {formatarDinheiro(parcelasPrevia[0])}</strong> por mês
                  </>
                ) : (
                  <>
                    1ª de <strong>{formatarDinheiro(parcelasPrevia[0])}</strong> + {parcelasPrevia.length - 1}x de <strong>{formatarDinheiro(parcelasPrevia[1])}</strong> por mês
                  </>
                )}
                {primeiraData && `, a partir de ${formatarData(primeiraData)}`}
              </p>
            )}
          </div>
        )}

        {condicaoTipo === "sinal" && (
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <Rotulo>Sinal (entrada)</Rotulo>
            <div className="flex items-start gap-2">
              <Segmentado rotulo="Sinal em reais ou percentual" valor={sinalTipo} opcoes={OPCOES_RS_PCT} onMudar={(v) => { setSinalTipo(v); setSinalTexto(""); }} />
              <CampoNumero
                rotulo="Valor do sinal"
                prefixo={sinalTipo === "reais" ? "R$" : undefined}
                sufixo={sinalTipo === "percentual" ? "%" : undefined}
                placeholder={sinalTipo === "reais" ? "0,00" : "Ex.: 50"}
                valor={sinalTexto}
                onMudar={setSinalTexto}
                erro={erros.sinal}
              />
            </div>
            {sinalPrevia && (
              <p className="text-sm text-slate-700">
                Sinal: <strong>{formatarDinheiro(sinalPrevia.sinalCentavos)}</strong> · Restante a pagar: <strong>{formatarDinheiro(sinalPrevia.restanteCentavos)}</strong>
              </p>
            )}
          </div>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Formas de pagamento aceitas</legend>
          <div className="grid grid-cols-2 gap-2">
            {FORMAS_PAGAMENTO.map((f) => {
              const marcada = formas.includes(f.valor);
              return (
                <button
                  key={f.valor}
                  type="button"
                  aria-pressed={marcada}
                  onClick={() => alternarForma(f.valor)}
                  className={`min-h-12 rounded-lg border px-3 text-left text-sm font-medium transition ${
                    marcada ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {marcada ? "✓ " : ""}
                  {f.rotulo}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="rounded-lg border border-slate-200 p-3">
          <Interruptor ligado={incluirDados} onMudar={setIncluirDados}>
            Incluir dados de pagamento
          </Interruptor>
          {incluirDados &&
            (editandoPagamento || !temPagamentoSalvo ? (
              <div className="mt-2 space-y-2">
                {!temPagamentoSalvo && (
                  <p className="text-sm text-slate-600">Cadastre uma vez: nos próximos orçamentos já vem preenchido.</p>
                )}
                <FormPagamento
                  inicial={pagamento}
                  onSalvo={(d) => {
                    setPagamento(d);
                    setEditandoPagamento(false);
                  }}
                  onCancelar={temPagamentoSalvo ? () => setEditandoPagamento(false) : undefined}
                />
              </div>
            ) : (
              <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                <span className="min-w-0 text-sm text-slate-700">{resumoPagamento(pagamento)}</span>
                <button type="button" onClick={() => setEditandoPagamento(true)} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                  Editar
                </button>
              </div>
            ))}
        </div>

        <label className="block">
          <Rotulo>Observações</Rotulo>
          <textarea
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Ex.: materiais por conta do cliente; garantia de 90 dias."
            className={`${inputBase} border-slate-300`}
          />
        </label>
      </Bloco>

      {/* ---------- Opções do PDF (fechado por padrão) ---------- */}
      <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <button
          type="button"
          aria-expanded={opcoesAbertas}
          onClick={() => setOpcoesAbertas(!opcoesAbertas)}
          className="flex min-h-14 w-full items-center justify-between px-4 text-left"
        >
          <span>
            <span className="block text-lg font-semibold text-slate-900">Opções do PDF</span>
            <span className="block text-sm text-slate-600">
              {[pdf.incluirManual && "Manual", pdf.incluirApresentacao && "Apresentação", pdf.incluirAssinatura && "Assinatura"].filter(Boolean).join(" · ") || "Só o orçamento"}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden className="h-5 w-5 rounded-full" style={{ backgroundColor: pdf.corDestaque }} />
            <span aria-hidden className="text-slate-600">{opcoesAbertas ? "▲" : "▼"}</span>
          </span>
        </button>
        {opcoesAbertas && (
          <div className="space-y-4 border-t border-slate-200 p-4">
            <CamposOpcoesPdf pdf={pdf} onMudar={setPdf} paginas={paginas} onPaginas={setPaginas} />
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg bg-slate-50 px-3">
              <input type="checkbox" checked={usarComoPadrao} onChange={(e) => setUsarComoPadrao(e.target.checked)} className="h-5 w-5 accent-blue-700" />
              <span className="text-sm font-medium text-slate-800">Usar estas opções como padrão nos próximos orçamentos</span>
            </label>
          </div>
        )}
      </section>

      {/* ---------- Rodapé fixo ---------- */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-3xl space-y-2 px-4 py-3">
          {resultado && !resultado.ok && (
            <div role="alert" className="text-sm text-red-700">
              <p>{resultado.mensagem}</p>
              {resultado.problemas?.map((p) => (
                <p key={p}>• {p}</p>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-600">Total do orçamento</span>
            <span className="text-2xl font-bold text-slate-900">{formatarDinheiro(total)}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={visualizar}
              disabled={ocupado}
              className="min-h-12 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Visualizar PDF
            </button>
            <button
              type="button"
              onClick={enviar}
              disabled={ocupado}
              className="min-h-12 flex-[1.4] rounded-lg bg-blue-700 px-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
            >
              {ocupado ? "Salvando..." : "Gerar e enviar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
