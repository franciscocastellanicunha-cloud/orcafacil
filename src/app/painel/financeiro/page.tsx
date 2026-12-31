import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import {
  aReceber,
  faturamentoDoAno,
  mesAnterior,
  mesDe,
  pagoDe,
  reservaSugerida,
  resumoDoMes,
  rotuloCobranca,
  statusCobranca,
  variacao,
} from "@/lib/financeiro/financeiro";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { formatarPercentual } from "@/lib/orcamento/pagamento";
import { createClient } from "@/lib/supabase/server";
import { AbasFinanceiro, AvisoSemSql } from "./componentes";

export const metadata = { title: "Financeiro | OrçaSempre" };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1];

export default function FinanceiroPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
        <Link href="/painel/financeiro/ajustes" className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-200">
          ⚙️ Ajustes
        </Link>
      </div>
      <AbasFinanceiro />
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Resumo />
      </Suspense>
    </div>
  );
}

function Numero({ rotulo, valor, cor = "text-slate-900", extra }: { rotulo: string; valor: number; cor?: string; extra?: ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm font-medium text-slate-600">{rotulo}</p>
      <p className={`mt-1 text-2xl font-bold sm:text-3xl ${cor}`}>{formatarDinheiro(valor)}</p>
      {extra && <p className="mt-1 text-xs text-slate-600">{extra}</p>}
    </div>
  );
}

function Comparacao({ atual, anterior, invertido = false }: { atual: number; anterior: number; invertido?: boolean }) {
  const v = variacao(atual, anterior);
  if (v === null) return <>Mês passado: {formatarDinheiro(anterior)}</>;
  const bom = invertido ? v <= 0 : v >= 0;
  return (
    <>
      <span className={bom ? "font-semibold text-green-700" : "font-semibold text-red-700"}>
        {v >= 0 ? "▲" : "▼"} {Math.abs(v)}%
      </span>{" "}
      vs. mês passado ({formatarDinheiro(anterior)})
    </>
  );
}

async function Resumo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const dados = await carregarFinanceiro(supabase, user.id);
  if (!dados) return <AvisoSemSql />;

  const hoje = hojeEmBrasilia();
  const mes = mesDe(hoje);
  const atual = resumoDoMes(mes, dados.cobrancas, dados.despesas);
  const anterior = resumoDoMes(mesAnterior(mes), dados.cobrancas, dados.despesas);
  const receber = aReceber(dados.cobrancas, hoje, 30);
  const { ajustes } = dados;
  const reserva = reservaSugerida(atual.entrouCentavos, ajustes.reservaCentesimos);
  const mei = faturamentoDoAno(hoje.slice(0, 4), dados.cobrancas, ajustes.limiteMeiCentavos);

  const atrasadas = dados.cobrancas
    .map((c) => ({ c, status: statusCobranca(c.valorCentavos, pagoDe(c.pagamentos), c.vencimento, hoje) }))
    .filter((x) => x.status === "atrasado");
  const aPagar = dados.despesas.filter((d) => !d.pago).sort((a, b) => (a.vencimento ?? "9999").localeCompare(b.vencimento ?? "9999"));
  const reembolsar = dados.despesas.filter((d) => d.doBolso && !d.reembolsado);

  const vazio = dados.cobrancas.length === 0 && dados.despesas.length === 0;

  return (
    <div className="space-y-4">
      {vazio && (
        <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900 ring-1 ring-blue-200">
          <p className="font-semibold">Como começar</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>Finalize um orçamento e toque em &quot;Gerar e enviar&quot;.</li>
            <li>Quando o cliente aprovar, toque em <strong>&quot;Cliente aprovou&quot;</strong>: as cobranças aparecem em &quot;A receber&quot;.</li>
            <li>Registre os gastos em &quot;Despesas&quot; e veja quanto sobrou de cada obra.</li>
          </ol>
        </div>
      )}

      <h2 className="text-lg font-semibold capitalize text-slate-900">{nomeMes(mes)}</h2>
      <div className="grid grid-cols-2 gap-3">
        <Numero rotulo="Entrou este mês" valor={atual.entrouCentavos} cor="text-green-700" extra={<Comparacao atual={atual.entrouCentavos} anterior={anterior.entrouCentavos} />} />
        <Numero rotulo="Falta receber" valor={receber.faltaCentavos} cor="text-blue-700" extra={receber.atrasadoCentavos > 0 ? <span className="font-semibold text-red-700">{formatarDinheiro(receber.atrasadoCentavos)} atrasado</span> : "Nada atrasado 👍"} />
        <Numero rotulo="Gastei" valor={atual.gasteiCentavos} cor="text-slate-900" extra={<Comparacao atual={atual.gasteiCentavos} anterior={anterior.gasteiCentavos} invertido />} />
        <Numero rotulo="Lucro" valor={atual.lucroCentavos} cor={atual.lucroCentavos >= 0 ? "text-green-700" : "text-red-700"} extra={<Comparacao atual={atual.lucroCentavos} anterior={anterior.lucroCentavos} />} />
      </div>

      <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <p className="text-slate-700">
          📈 Nos próximos 30 dias você deve receber <strong className="text-lg text-slate-900">{formatarDinheiro(receber.proximosCentavos)}</strong>
          {receber.atrasadoCentavos > 0 && <>, além de {formatarDinheiro(receber.atrasadoCentavos)} já atrasados</>}.
        </p>
      </div>

      {atrasadas.length > 0 && (
        <section className="space-y-2 rounded-xl bg-red-50 p-4 ring-1 ring-red-200">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-red-800">⚠️ Atrasados ({atrasadas.length})</h2>
            <Link href="/painel/financeiro/receber" className="text-sm font-semibold text-red-800 hover:underline">
              Cobrar →
            </Link>
          </div>
          <ul className="space-y-1 text-sm">
            {atrasadas.slice(0, 5).map(({ c }) => (
              <li key={c.id} className="flex justify-between gap-2 text-red-900">
                <span className="min-w-0 truncate">
                  {c.clienteNome || "Sem nome"} · {rotuloCobranca(c.tipo, c.numero, c.totalParcelas)} · venceu {c.vencimento && formatarData(c.vencimento)}
                </span>
                <strong className="shrink-0">{formatarDinheiro(c.valorCentavos - pagoDe(c.pagamentos))}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">🙋 Dinheiro pessoal x negócio</h2>
          <p className="mt-1 text-sm text-slate-600">
            Retiradas para você este mês: <strong className="text-slate-900">{formatarDinheiro(atual.retiradasCentavos)}</strong>
          </p>
          {ajustes.reservaCentesimos > 0 ? (
            <p className="mt-1 text-sm text-slate-600">
              Separe {formatarPercentual(ajustes.reservaCentesimos)} do que entrou para a reserva: <strong className="text-slate-900">{formatarDinheiro(reserva)}</strong> (imposto, ferramenta nova e meses fracos).
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-600">
              Dica: defina em <Link href="/painel/financeiro/ajustes" className="font-medium text-blue-700 hover:underline">Ajustes</Link> quantos % de cada recebimento guardar como reserva.
            </p>
          )}
        </section>

        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">🎯 Meta do mês</h2>
          {ajustes.metaMensalCentavos ? (
            <>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((atual.lucroCentavos / ajustes.metaMensalCentavos) * 100))}>
                <div className="h-full bg-green-600" style={{ width: `${Math.max(0, Math.min(100, (atual.lucroCentavos / ajustes.metaMensalCentavos) * 100))}%` }} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {atual.lucroCentavos >= ajustes.metaMensalCentavos ? (
                  <strong className="text-green-700">Meta batida! 🎉</strong>
                ) : (
                  <>
                    Faltam <strong className="text-slate-900">{formatarDinheiro(ajustes.metaMensalCentavos - atual.lucroCentavos)}</strong> de lucro para {formatarDinheiro(ajustes.metaMensalCentavos)}.
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">
              Quanto você quer ganhar por mês? Defina em <Link href="/painel/financeiro/ajustes" className="font-medium text-blue-700 hover:underline">Ajustes</Link>.
            </p>
          )}
        </section>

        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">🧾 MEI {hoje.slice(0, 4)}</h2>
          <p className="mt-1 text-sm text-slate-600">
            Faturado no ano: <strong className="text-slate-900">{formatarDinheiro(mei.faturadoCentavos)}</strong> de {formatarDinheiro(ajustes.limiteMeiCentavos)} ({mei.usado}%)
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full ${mei.perto ? "bg-red-600" : "bg-blue-600"}`} style={{ width: `${Math.min(100, mei.usado)}%` }} />
          </div>
          {mei.perto && <p className="mt-1 text-sm font-semibold text-red-700">Atenção: perto do limite do MEI. Converse com um contador.</p>}
        </section>

        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">💸 Contas e reembolsos</h2>
          <p className="mt-1 text-sm text-slate-600">
            A pagar: <strong className="text-slate-900">{formatarDinheiro(aPagar.reduce((s, d) => s + d.valorCentavos, 0))}</strong>
            {aPagar[0]?.vencimento && ` · próxima em ${formatarData(aPagar[0].vencimento)}`}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Material do seu bolso a reembolsar: <strong className="text-slate-900">{formatarDinheiro(reembolsar.reduce((s, d) => s + d.valorCentavos, 0))}</strong>
          </p>
          <Link href="/painel/financeiro/despesas" className="mt-2 inline-block text-sm font-medium text-blue-700 hover:underline">
            Ver despesas →
          </Link>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/painel/financeiro/despesas?nova=1" className="flex min-h-14 items-center justify-center rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800">
          + Despesa
        </Link>
        <Link href="/painel/financeiro/receber" className="flex min-h-14 items-center justify-center rounded-xl bg-white font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-slate-50">
          Registrar recebimento
        </Link>
      </div>
    </div>
  );
}
