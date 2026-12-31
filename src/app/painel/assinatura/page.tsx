import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dataBR, hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarMinhaAssinatura } from "@/lib/assinatura/minha";
import { DESCONTO_ANUAL_PERCENTUAL, GRATIS_LIMITE, PERIODOS, type EstadoPlano } from "@/lib/assinatura/plano";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Minha assinatura | OrçaSempre" };

const SELO: Record<EstadoPlano, { texto: string; cor: string }> = {
  gratis: { texto: "Plano grátis", cor: "bg-slate-100 text-slate-800" },
  ativa: { texto: "Ativa", cor: "bg-green-100 text-green-800" },
  atrasada: { texto: "Pagamento atrasado", cor: "bg-amber-100 text-amber-900" },
  cancelada: { texto: "Cancelada", cor: "bg-slate-100 text-slate-800" },
  vencida: { texto: "Vencida", cor: "bg-red-100 text-red-800" },
};

export default function MinhaAssinaturaPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/negocio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Meu negócio
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Minha assinatura</h1>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-slate-600">{rotulo}</span>
      <span className="text-right font-semibold text-slate-900">{children}</span>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const hoje = hojeEmBrasilia();
  const minha = await carregarMinhaAssinatura(supabase, user.id, hoje);
  if (!minha) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
        Assinatura indisponível. Rode o SQL 009_assinatura.sql no Supabase.
      </p>
    );
  }

  const { linha, plano, emAberto, periodo } = minha;
  const valorPlano = `${formatarDinheiro(PERIODOS[periodo].centavos)} ${PERIODOS[periodo].por}`;
  const temAssinatura = !!linha?.asaas_assinatura_id;
  const renovando = temAssinatura && !linha?.cancelada_em;
  const selo = minha.aguardandoPrimeiroPagamento ? { texto: "Aguardando pagamento", cor: "bg-amber-100 text-amber-900" } : SELO[plano.estado];

  return (
    <>
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">{temAssinatura ? "OrçaSempre ilimitado" : "Plano grátis"}</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${selo.cor}`}>{selo.texto}</span>
        </div>

        <div className="mt-2 divide-y divide-slate-100">
          {temAssinatura && <Linha rotulo="Plano">{PERIODOS[periodo].rotulo}</Linha>}
          {temAssinatura && <Linha rotulo="Valor">{valorPlano}</Linha>}
          {temAssinatura && <Linha rotulo="Forma de pagamento">{linha?.forma === "pix" ? "⚡ Pix" : "💳 Cartão de crédito"}</Linha>}
          {renovando && minha.proximaCobranca && <Linha rotulo="Próxima cobrança">{dataBR(minha.proximaCobranca)}</Linha>}
          {linha?.cancelada_em && linha.pago_ate && plano.emDia && <Linha rotulo="Acesso ilimitado até">{dataBR(linha.pago_ate)}</Linha>}
          {!plano.emDia && (
            <Linha rotulo="Orçamentos grátis">
              {Math.min(plano.gratisUsados, GRATIS_LIMITE)} de {GRATIS_LIMITE} usados
            </Linha>
          )}
        </div>
      </section>

      {/* Mensalidade a pagar (Pix todo mês, ou cartão recusado): link da página do Asaas */}
      {renovando && emAberto && (
        <section
          className={`space-y-2 rounded-2xl p-5 ring-1 ${emAberto.vencimento < hoje ? "bg-red-50 ring-red-200" : "bg-amber-50 ring-amber-200"}`}
        >
          <p className={`font-semibold ${emAberto.vencimento < hoje ? "text-red-900" : "text-amber-900"}`}>
            {emAberto.vencimento < hoje ? "Pagamento atrasado" : "Pagamento a fazer"}: vence {dataBR(emAberto.vencimento)}
          </p>
          {plano.estado === "atrasada" && (
            <p className="text-sm text-red-900">Pague em até 3 dias após o vencimento para continuar criando orçamentos.</p>
          )}
          <a
            href={emAberto.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800"
          >
            Pagar {formatarDinheiro(emAberto.valorCentavos)} ↗
          </a>
        </section>
      )}

      <Link
        href="/painel/assinatura/pagamentos"
        className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
      >
        <span className="text-2xl" aria-hidden>
          🧾
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">Histórico de pagamentos</span>
          <span className="block text-sm text-slate-600">Cobranças e comprovantes em PDF</span>
        </span>
        <span className="text-slate-500" aria-hidden>
          ›
        </span>
      </Link>

      {/* Mensal em dia: oferece o anual (começa quando o mês pago acabar). */}
      {renovando && periodo === "mensal" && plano.estado === "ativa" && (
        <Link
          href="/painel/assinatura/assinar?periodo=anual"
          className="flex min-h-14 items-center gap-3 rounded-2xl bg-amber-50 px-4 ring-1 ring-amber-200 hover:bg-amber-100"
        >
          <span className="text-2xl" aria-hidden>
            💰
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-900">Mudar para o anual e economizar {DESCONTO_ANUAL_PERCENTUAL}%</span>
            <span className="block text-sm text-slate-700">{formatarDinheiro(PERIODOS.anual.centavos)} por ano. Começa quando o mês pago acabar.</span>
          </span>
          <span className="text-slate-500" aria-hidden>
            ›
          </span>
        </Link>
      )}

      {renovando ? (
        <Link
          href="/painel/assinatura/cancelar"
          className="flex min-h-12 w-full items-center justify-center rounded-xl font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
        >
          Cancelar assinatura
        </Link>
      ) : (
        plano.estado !== "cancelada" || !plano.emDia ? (
          <Link
            href="/painel/assinatura/assinar"
            className="flex min-h-14 w-full items-center justify-center rounded-xl bg-blue-700 text-lg font-semibold text-white hover:bg-blue-800"
          >
            {temAssinatura ? "Assinar de novo" : "Assinar: mensal ou anual"}
          </Link>
        ) : (
          <Link
            href="/painel/assinatura/assinar"
            className="flex min-h-12 w-full items-center justify-center rounded-xl font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
          >
            Voltar a assinar (a cobrança só começa em {linha?.pago_ate ? dataBR(linha.pago_ate) : "breve"})
          </Link>
        )
      )}

      <p className="text-center text-sm text-slate-600">
        {temAssinatura && periodo === "anual" ? "Renovação anual." : "Renovação mensal."} Cancele quando quiser.{" "}
        <Link href="/cancelamento" className="font-medium text-blue-700 hover:underline">
          Regras de cancelamento
        </Link>
      </p>
    </>
  );
}
