import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { dataBR } from "@/lib/agenda/datas";
import { fimDoPeriodo, rotuloFormaAsaas, temComprovante } from "@/lib/assinatura/historico";
import { COLUNAS_COBRANCA, COLUNAS_COBRANCA_ANUAL, converterCobranca } from "@/lib/assinatura/historico-dados";
import { documentoDoFornecedor, TEXTO_FALTANDO } from "@/lib/legal/documento";
import { buscarFornecedor } from "@/lib/legal/dados";
import { dataHoraBR } from "@/lib/legal/datas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Comprovante de pagamento | OrçaSempre" };

export default function ComprovantePage({ params }: PageProps<"/painel/assinatura/pagamentos/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando comprovante...</p>}>
      <Comprovante params={params} />
    </Suspense>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2 sm:grid-cols-[13rem_1fr] sm:gap-3">
      <dt className="text-sm text-slate-600">{rotulo}</dt>
      <dd className="font-medium text-slate-900">{children}</dd>
    </div>
  );
}

const Faltando = () => <em className="not-italic text-slate-500">{TEXTO_FALTANDO}</em>;

async function Comprovante({ params }: Pick<PageProps<"/painel/assinatura/pagamentos/[id]">, "params">) {
  const { id: bruto } = await params;
  const id = decodeURIComponent(bruto);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const buscarCobranca = async () => {
    const comMeses = await supabase.from("assinatura_cobrancas").select(COLUNAS_COBRANCA_ANUAL).eq("asaas_id", id).eq("usuario_id", user.id).maybeSingle();
    if (!comMeses.error) return comMeses;
    return supabase.from("assinatura_cobrancas").select(COLUNAS_COBRANCA).eq("asaas_id", id).eq("usuario_id", user.id).maybeSingle();
  };
  const [{ data, error }, assinatura, fornecedor] = await Promise.all([
    buscarCobranca(),
    supabase.from("assinaturas").select("pagador_nome, pagador_documento").eq("usuario_id", user.id).maybeSingle(),
    buscarFornecedor(supabase),
  ]);
  if (error) console.error("Erro ao buscar comprovante:", error.message);
  if (!data) notFound();
  const c = converterCobranca(data as Parameters<typeof converterCobranca>[0]);

  // Só o que o Asaas confirmou vira comprovante.
  if (!temComprovante(c)) {
    return (
      <div className="space-y-3">
        <Link href="/painel/assinatura/pagamentos" className="text-sm font-medium text-blue-700 hover:underline">
          ← Histórico de pagamentos
        </Link>
        <p className="rounded-xl bg-white p-4 text-slate-700 ring-1 ring-slate-200">
          Esta cobrança ainda não tem pagamento confirmado pelo Asaas, por isso não há comprovante.
        </p>
      </div>
    );
  }

  const pagador = assinatura.data as { pagador_nome: string | null; pagador_documento: string | null } | null;
  const f = fornecedor;
  const docFornecedor = f ? documentoDoFornecedor(f) : "";

  return (
    <div className="space-y-4 print:space-y-0">
      <div className="space-y-3 print:hidden">
        <Link href="/painel/assinatura/pagamentos" className="text-sm font-medium text-blue-700 hover:underline">
          ← Histórico de pagamentos
        </Link>
        <div className="space-y-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <BotaoImprimir />
          <p className="text-xs text-slate-600">
            Na tela que abrir, escolha <strong>Salvar como PDF</strong> como impressora.
          </p>
        </div>
      </div>

      <article className="space-y-6 rounded-2xl border-t-8 border-blue-700 bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-8 print:rounded-none print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-2xl font-bold text-slate-900">
              ⚡ Orça<span className="text-blue-700">Sempre</span>
            </p>
            <p className="text-sm text-slate-600">{f?.nomeEmpresarial || f?.nomeFantasia || "OrçaSempre"}</p>
            {docFornecedor && <p className="text-sm text-slate-600">{docFornecedor}</p>}
            {f?.endereco && <p className="text-sm text-slate-600">{f.endereco}</p>}
            {f?.email && <p className="text-sm text-slate-600">{f.email}</p>}
          </div>
          <div className="text-right">
            <h1 className="text-xl font-bold tracking-wide text-slate-900">COMPROVANTE DE PAGAMENTO</h1>
            <p className="text-sm font-semibold text-slate-700">Não é nota fiscal</p>
          </div>
        </header>

        <div className="rounded-xl border-2 border-blue-700 px-4 py-3 text-right">
          <p className="text-sm font-semibold uppercase text-slate-600">Valor pago</p>
          <p className="text-3xl font-bold text-slate-900">{formatarDinheiro(c.valorCentavos)}</p>
        </div>

        <dl className="divide-y divide-slate-100">
          <Linha rotulo="Situação">
            {c.situacao === "estornada" ? (
              <>Pago e depois reembolsado / estornado{c.estornadoEm ? ` em ${dataHoraBR(c.estornadoEm)}` : ""}</>
            ) : (
              "Pago (confirmado pelo Asaas)"
            )}
          </Linha>
          <Linha rotulo="Data do pagamento">{c.pagoEm ? dataBR(c.pagoEm) : c.confirmadoEm ? dataBR(c.confirmadoEm) : <Faltando />}</Linha>
          {c.confirmadoEm && <Linha rotulo="Confirmado pelo Asaas em">{dataBR(c.confirmadoEm)}</Linha>}
          <Linha rotulo="Forma de pagamento">{rotuloFormaAsaas(c.forma)}</Linha>
          <Linha rotulo="Serviço contratado">
            Assinatura {c.meses === 12 ? "anual" : "mensal"} OrçaSempre ilimitado, referente a {dataBR(c.vencimento)} até{" "}
            {dataBR(fimDoPeriodo(c.vencimento, c.meses ?? 1))}
          </Linha>
          <Linha rotulo="Pagador">
            {pagador?.pagador_nome ? (
              <>
                {pagador.pagador_nome}
                {pagador.pagador_documento && <span className="block text-sm font-normal text-slate-600">CPF/CNPJ {pagador.pagador_documento}</span>}
              </>
            ) : (
              <Faltando />
            )}
          </Linha>
          <Linha rotulo="Identificador da transação">
            <span className="break-all font-mono text-sm">{c.asaasId}</span>
          </Linha>
          <Linha rotulo="Processado por">Asaas (instituição de pagamento)</Linha>
        </dl>

        <p className="border-t border-slate-200 pt-3 text-xs text-slate-600">
          Documento gerado pelo OrçaSempre com os dados confirmados pelo Asaas. Este comprovante de pagamento não substitui nota fiscal.
        </p>
      </article>
    </div>
  );
}
