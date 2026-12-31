import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CabecalhoEmpresa } from "@/components/cabecalho-empresa";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { mascararTelefone, soDigitos } from "@/lib/formatos";
import {
  COR_PADRAO,
  TIPOS_CHAVE_PIX,
  buscarConfiguracoes,
  formatarChavePix,
  linksApresentacao,
  temDadosPagamento,
} from "@/lib/negocio/configuracoes";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { buscarOrcamento, formatarData } from "@/lib/orcamento/dados";
import { buscarFinalizacao, finalizacaoInicial, rotuloForma } from "@/lib/orcamento/finalizacao";
import { MANUAL_GERAL, MANUAL_INTRODUCAO, MANUAL_POR_SERVICO } from "@/lib/orcamento/manual-descritivo";
import { calcularValores, formatarPercentual, montarRecebimentos } from "@/lib/orcamento/pagamento";
import { visaoCliente } from "@/lib/orcamento/visao-cliente";
import { createClient } from "@/lib/supabase/server";
import { AcoesPdf } from "./acoes-pdf";
import { BotaoAprovar } from "@/app/painel/financeiro/componentes";
import { Logo } from "@/components/ui";

export const metadata = { title: "Orçamento | OrçaSempre" };

export default function PreviaPage({ params, searchParams }: PageProps<"/painel/orcamentos/[id]/previa">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando prévia...</p>}>
      <Previa params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function Secao({ titulo, cor, children }: { titulo: string; cor: string; children: ReactNode }) {
  return (
    <section className="space-y-2 break-inside-avoid">
      <h2 className="border-b-2 pb-1 text-base font-bold uppercase tracking-wide text-slate-900" style={{ borderColor: cor }}>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function PaginasApresentacao({ paginas }: { paginas: { caminho: string; url: string }[] }) {
  return (
    <div className="space-y-4">
      {paginas.map((p, i) => (
        <div key={p.caminho} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 print:break-after-page print:rounded-none print:shadow-none print:ring-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do Storage, também usado no PDF */}
          <img src={p.url} alt={`Apresentação da empresa, página ${i + 1}`} className="w-full" />
        </div>
      ))}
    </div>
  );
}

async function Previa({ params, searchParams }: Pick<PageProps<"/painel/orcamentos/[id]/previa">, "params" | "searchParams">) {
  const { id } = await params;
  const { enviar } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [orcamento, empresa, linha, config] = await Promise.all([
    buscarOrcamento(supabase, user.id, id),
    buscarDadosEmpresa(supabase, user.id),
    buscarFinalizacao(supabase, user.id, id),
    buscarConfiguracoes(supabase, user.id),
  ]);
  if (!orcamento) notFound();

  // Daqui para baixo só se usa "visao": no modo valor fechado ela não tem preço de item.
  const visao = visaoCliente(orcamento);
  const detalhado = visao.modo === "detalhado";

  // Orçamento que ainda não passou pela etapa "Finalizar" (ex.: os antigos): só o básico, como antes.
  const finalizado = !!linha?.finalizado_em;
  const f = finalizado ? finalizacaoInicial(linha, config, orcamento.data) : null;
  const cor = f?.pdf.corDestaque ?? COR_PADRAO;

  const valores = calcularValores({
    baseCentavos: visao.totalCentavos,
    maoObraCentavos: f?.maoObraCentavos ?? 0,
    deslocamentoCentavos: f?.deslocamentoCentavos ?? null,
    notaFiscal: f?.notaFiscal ?? null,
  });
  const total = valores.totalCentavos;
  const temAcrescimos = valores.subtotalCentavos !== valores.baseCentavos || valores.notaFiscalCentavos > 0;
  const recebimentos = f ? montarRecebimentos(total, f.condicao) : [];
  const pagamento = config.pagamento;
  const mostrarDadosPagamento = !!f?.incluirDadosPagamento && temDadosPagamento(pagamento);

  // Apresentação da empresa (páginas em imagem), antes ou depois do orçamento.
  const paginas = f?.pdf.incluirApresentacao ? await linksApresentacao(supabase, config.apresentacaoArquivos) : [];
  const apresentacaoAntes = f?.pdf.posicaoApresentacao === "antes";

  // Manual descritivo: um texto por serviço do catálogo que está no orçamento (sem repetir).
  let manual: { nome: string; texto: string }[] = [];
  if (f?.pdf.incluirManual) {
    const ids = [...new Set(orcamento.itens.map((i) => i.servicoId).filter((x): x is string => !!x))];
    const { data } = ids.length ? await supabase.from("servicos").select("id, chave").in("id", ids) : { data: [] };
    const chavePorId = new Map((data ?? []).map((s: { id: string; chave: string | null }) => [s.id, s.chave]));
    const vistos = new Set<string>();
    manual = orcamento.itens.flatMap((i) => {
      const chave = i.servicoId ? chavePorId.get(i.servicoId) : null;
      if (!chave || !MANUAL_POR_SERVICO[chave] || vistos.has(chave)) return [];
      vistos.add(chave);
      return [{ nome: i.descricao, texto: MANUAL_POR_SERVICO[chave] }];
    });
  }

  // Marca "Feito com OrçaSempre": só nos orçamentos criados no plano grátis (SQL 009).
  // Sem o SQL, a pergunta dá erro e a marca não aparece.
  const { data: plano, error: erroPlano } = await supabase
    .from("orcamentos")
    .select("criado_no_gratis")
    .eq("id", orcamento.id)
    .maybeSingle();
  const comMarca = !erroPlano && plano?.criado_no_gratis === true;

  // Mensagem pronta para o WhatsApp do cliente.
  const telefone = soDigitos(orcamento.clienteTelefone);
  const nomeEmpresa = empresa?.nomeEmpresa || empresa?.responsavel || "";
  const mensagem = [
    `Olá${orcamento.clienteNome ? `, ${orcamento.clienteNome.split(" ")[0]}` : ""}! Segue o orçamento${nomeEmpresa ? ` da ${nomeEmpresa}` : ""}.`,
    `Total: ${formatarDinheiro(total)}${f ? ` · válido até ${formatarData(f.validade)}` : ""}.`,
    "Estou enviando o PDF em seguida. Qualquer dúvida, é só chamar!",
    ...(comMarca ? ["", "Feito com OrçaSempre"] : []),
  ].join("\n");
  const linkWhatsApp =
    telefone.length >= 10 ? `https://wa.me/${telefone.length <= 11 ? `55${telefone}` : telefone}?text=${encodeURIComponent(mensagem)}` : null;

  // Aprovação do cliente (SQL 008). Sem o SQL, o bloco simplesmente não aparece.
  let aprovado: boolean | null = null;
  if (orcamento.status === "final" && finalizado) {
    const { data: ap, error: erroAp } = await supabase.from("orcamentos").select("aprovado_em").eq("id", orcamento.id).maybeSingle();
    if (!erroAp && ap) aprovado = !!ap.aprovado_em;
  }

  const rotuloPix = TIPOS_CHAVE_PIX.find((t) => t.valor === pagamento.pixTipo)?.rotulo;

  return (
    <div className="space-y-4 print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href={`/painel/orcamentos/${orcamento.id}${finalizado ? "/finalizar" : ""}`}
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          ← Voltar e editar
        </Link>
        <p className="text-sm text-slate-600">
          É assim que o cliente recebe{orcamento.status === "rascunho" && " (ainda é um rascunho)"}.
        </p>
      </div>

      <AcoesPdf linkWhatsApp={linkWhatsApp} recemFinalizado={enviar === "1" && orcamento.status === "final"} />

      {aprovado !== null && (
        <div className="space-y-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 print:hidden">
          {!aprovado && <p className="text-sm text-slate-600">O cliente aceitou? Marque aqui e as cobranças vão para o Financeiro.</p>}
          <BotaoAprovar id={orcamento.id} aprovado={aprovado} />
        </div>
      )}

      {apresentacaoAntes && paginas.length > 0 && <PaginasApresentacao paginas={paginas} />}

      <article
        className="space-y-6 rounded-2xl border-t-8 bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-8 print:rounded-none print:p-0 print:shadow-none print:ring-0"
        style={{ borderTopColor: cor }}
      >
        {empresa && <CabecalhoEmpresa dados={empresa} />}

        <div className="flex flex-wrap justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Orçamento</h1>
            {orcamento.clienteNome && <p className="text-slate-700">Cliente: {orcamento.clienteNome}</p>}
            {orcamento.clienteTelefone && <p className="text-sm text-slate-600">{mascararTelefone(orcamento.clienteTelefone)}</p>}
          </div>
          <div className="text-right text-sm text-slate-600">
            <p>Data: {formatarData(orcamento.data)}</p>
            {f && <p className="font-medium text-slate-800">Válido até: {formatarData(f.validade)}</p>}
          </div>
        </div>

        {visao.linhas.length === 0 ? (
          <p className="text-sm text-slate-600">Nenhum item.</p>
        ) : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {visao.linhas.map((l, i) => (
              <li key={i} className="flex gap-3 py-3 break-inside-avoid">
                <span aria-hidden>{l.icone}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{l.descricao}</p>
                  <p className="text-sm text-slate-600">
                    {l.quantidade}
                    {detalhado && l.valorUnitarioCentavos != null && ` × ${formatarDinheiro(l.valorUnitarioCentavos)}`}
                  </p>
                </div>
                {detalhado && (
                  <p className="shrink-0 font-medium text-slate-900">{l.subtotalCentavos != null ? formatarDinheiro(l.subtotalCentavos) : "—"}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-1 break-inside-avoid">
          {temAcrescimos && (
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">{detalhado ? "Serviços e materiais" : "Valor do serviço"}</dt>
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
                  <dt className="text-slate-600">
                    Acréscimo para emissão de nota fiscal
                    {f?.notaFiscal?.tipo === "percentual" && ` (${formatarPercentual(f.notaFiscal.valor)})`}
                  </dt>
                  <dd>{formatarDinheiro(valores.notaFiscalCentavos)}</dd>
                </div>
              )}
            </dl>
          )}
          <div className="flex items-baseline justify-between rounded-xl border-2 px-4 py-3" style={{ borderColor: cor }}>
            <p className="font-semibold uppercase text-slate-700">{detalhado || temAcrescimos ? "Total" : "Valor total do serviço"}</p>
            <p className="text-2xl font-bold text-slate-900">{formatarDinheiro(total)}</p>
          </div>
        </div>

        {f && (
          <Secao titulo="Pagamento" cor={cor}>
            {f.condicao.tipo === "a_vista" && <p className="text-slate-800">À vista: {formatarDinheiro(total)}</p>}
            {f.condicao.tipo === "sinal" && (
              <ul className="space-y-0.5 text-slate-800">
                <li>
                  Sinal (entrada){f.condicao.sinal.tipo === "percentual" && ` de ${formatarPercentual(f.condicao.sinal.valor)}`}:{" "}
                  <strong>{formatarDinheiro(recebimentos[0].valorCentavos)}</strong>
                </li>
                <li>
                  Restante: <strong>{formatarDinheiro(recebimentos[1].valorCentavos)}</strong>
                </li>
              </ul>
            )}
            {f.condicao.tipo === "parcelado" && (
              <div>
                <p className="text-slate-800">Parcelado em {f.condicao.parcelas}x:</p>
                <table className="mt-1 w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {recebimentos.map((r) => (
                      <tr key={r.numero}>
                        <td className="py-1 text-slate-600">{r.numero}ª parcela</td>
                        <td className="py-1 text-slate-600">{r.vencimento && formatarData(r.vencimento)}</td>
                        <td className="py-1 text-right font-medium text-slate-900">{formatarDinheiro(r.valorCentavos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {f.formas.length > 0 && <p className="text-sm text-slate-700">Formas aceitas: {f.formas.map(rotuloForma).join(", ")}.</p>}

            {mostrarDadosPagamento && (
              <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-800 print:border print:border-slate-200">
                <p className="font-semibold">Dados para pagamento</p>
                {pagamento.favorecido && <p>Favorecido: {pagamento.favorecido}</p>}
                {pagamento.pixTipo && pagamento.pixChave && (
                  <p>
                    Pix ({rotuloPix}): <strong>{formatarChavePix(pagamento.pixTipo, pagamento.pixChave)}</strong>
                  </p>
                )}
                {pagamento.banco && pagamento.conta && (
                  <p>
                    {pagamento.banco} · Agência {pagamento.agencia} · Conta{pagamento.contaTipo === "poupanca" ? " poupança" : pagamento.contaTipo === "corrente" ? " corrente" : ""} {pagamento.conta}
                  </p>
                )}
                {pagamento.observacao && <p className="mt-1 text-slate-600">{pagamento.observacao}</p>}
              </div>
            )}
          </Secao>
        )}

        {f?.observacoes && (
          <Secao titulo="Observações" cor={cor}>
            <p className="whitespace-pre-line text-slate-800">{f.observacoes}</p>
          </Secao>
        )}

        {f?.pdf.incluirManual && (
          <Secao titulo="Manual descritivo dos serviços" cor={cor}>
            <p className="text-sm text-slate-700">{MANUAL_INTRODUCAO}</p>
            {manual.length > 0 && (
              <dl className="space-y-2 text-sm">
                {manual.map((m) => (
                  <div key={m.nome} className="break-inside-avoid">
                    <dt className="font-semibold text-slate-900">{m.nome}</dt>
                    <dd className="text-slate-700">{m.texto}</dd>
                  </div>
                ))}
              </dl>
            )}
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
              {MANUAL_GERAL.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Secao>
        )}

        {f?.pdf.incluirAssinatura && (
          <div className="grid gap-10 pt-10 sm:grid-cols-2 print:grid-cols-2 break-inside-avoid">
            <div className="border-t border-slate-400 pt-1 text-center text-sm text-slate-700">
              <p className="font-medium">{empresa?.responsavel || nomeEmpresa || "Profissional"}</p>
              {empresa?.nomeEmpresa && empresa.responsavel && <p className="text-slate-600">{empresa.nomeEmpresa}</p>}
            </div>
            <div className="border-t border-slate-400 pt-1 text-center text-sm text-slate-700">
              <p className="font-medium">{orcamento.clienteNome || "Cliente"}</p>
              <p className="text-slate-600">De acordo</p>
            </div>
          </div>
        )}

        {comMarca && (
          <p className="border-t border-slate-200 pt-3 text-center text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              Feito com <Logo className="inline-block h-4 w-auto" />
            </span>
          </p>
        )}
      </article>

      {!apresentacaoAntes && paginas.length > 0 && (
        <div className="print:break-before-page">
          <PaginasApresentacao paginas={paginas} />
        </div>
      )}
    </div>
  );
}
