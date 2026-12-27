"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { dataHoraBR } from "@/lib/legal/datas";
import { abrirSolicitacao } from "@/app/painel/meus-dados/actions";
import { cancelarAssinatura, type ResultadoCancelar } from "../actions";

const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export type DadosCancelamento = {
  ativa: boolean; // tem assinatura que renova
  plano: string;
  valor: string; // "R$ 39,99 por mês" ou "R$ 431,89 por ano"
  // Plano anual pago: conta do reembolso dos meses não usados (depois dos 7 dias).
  anual: { pago: string; meses: number; descontar: string; devolver: string; devolverCentavos: number; precoMensal: string } | null;
  forma: string | null;
  proximaCobranca: string | null;
  acessoAte: string | null; // último dia pago (AAAA-MM-DD)
  emAberto: { vencimento: string; atrasada: boolean } | null;
  arrependimento: { dentro: boolean; ate: string | null };
  temPagamento: boolean;
  reembolsoEmAnalise: boolean;
};

function Item({ icone, children }: { icone: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="text-xl leading-6">
        {icone}
      </span>
      <span>{children}</span>
    </li>
  );
}

// Pedido de reembolso (aparece dentro e depois do cancelamento).
function PedirReembolso({ d }: { d: DadosCancelamento }) {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(d.reembolsoEmAnalise ? { ok: true, texto: "Seu pedido de reembolso está em análise." } : null);
  const [ocupado, iniciar] = useTransition();
  if (!d.temPagamento) return null;
  return (
    <div className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <p className="font-semibold text-slate-900">Reembolso</p>
      {d.arrependimento.dentro ? (
        <p className="text-sm text-slate-700">
          Você está no prazo de arrependimento (até <strong>{d.arrependimento.ate ? dataBR(d.arrependimento.ate) : ""}</strong>): pode pedir a devolução
          integral do que pagou.
        </p>
      ) : d.anual ? (
        <div className="space-y-2 text-sm text-slate-700">
          <p>
            No plano anual, devolvemos os meses que você não usou. Os meses usados são cobrados pelo preço do mensal ({d.anual.precoMensal}), sem o desconto.
          </p>
          <dl className="divide-y divide-slate-100 rounded-lg bg-slate-50 px-3">
            <div className="flex justify-between gap-3 py-1.5">
              <dt>Valor pago no ano</dt>
              <dd className="font-semibold text-slate-900">{d.anual.pago}</dd>
            </div>
            <div className="flex justify-between gap-3 py-1.5">
              <dt>
                {d.anual.meses} {d.anual.meses === 1 ? "mês usado" : "meses usados"} × {d.anual.precoMensal}
              </dt>
              <dd className="font-semibold text-slate-900">− {d.anual.descontar}</dd>
            </div>
            <div className="flex justify-between gap-3 py-1.5">
              <dt className="font-semibold text-slate-900">Você recebe de volta</dt>
              <dd className="font-bold text-slate-900">{d.anual.devolver}</dd>
            </div>
          </dl>
          <p>O valor pode mudar se o pedido for analisado em outro mês. Com o reembolso, o acesso ilimitado termina no dia em que ele for feito.</p>
        </div>
      ) : (
        <p className="text-sm text-slate-700">
          O prazo de arrependimento (7 dias depois da primeira assinatura) já passou: o mês em andamento não é devolvido de forma proporcional. Se houve cobrança
          indevida (em duplicidade ou depois de cancelar), peça abaixo que devolvemos o valor integral.
        </p>
      )}
      {msg ? (
        <p role="status" className={`text-sm font-medium ${msg.ok ? "text-green-800" : "text-red-700"}`}>
          {msg.texto}
        </p>
      ) : (
        <button
          type="button"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              const r = await abrirSolicitacao(
                "reembolso",
                d.arrependimento.dentro
                  ? "Pedido dentro do prazo de arrependimento (7 dias)."
                  : d.anual
                    ? `Plano anual: reembolso dos meses não usados. Pago ${d.anual.pago} − ${d.anual.meses} × ${d.anual.precoMensal} = ${d.anual.devolver}.`
                    : "Pedido de reembolso por cobrança indevida.",
              );
              setMsg({ ok: r.ok, texto: r.mensagem });
            })
          }
          className="min-h-11 w-full rounded-lg font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50 disabled:opacity-60"
        >
          {ocupado
            ? "Enviando..."
            : d.arrependimento.dentro
              ? "Pedir reembolso integral"
              : d.anual
                ? d.anual.devolverCentavos > 0
                  ? `Pedir reembolso de ${d.anual.devolver}`
                  : "Pedir reembolso de cobrança indevida"
                : "Pedir reembolso de cobrança indevida"}
        </button>
      )}
    </div>
  );
}

export function FluxoCancelar({ d }: { d: DadosCancelamento }) {
  const router = useRouter();
  const [resultado, setResultado] = useState<ResultadoCancelar | null>(null);
  const [ocupado, iniciar] = useTransition();

  // Confirmação: mostrada depois do pedido, com data e hora registradas.
  if (resultado) {
    return (
      <div className="space-y-4">
        <section
          role="status"
          className={`space-y-2 rounded-2xl p-5 ring-1 ${resultado.ok ? "bg-green-50 ring-green-200" : "bg-red-50 ring-red-200"}`}
        >
          <h2 className={`text-lg font-bold ${resultado.ok ? "text-green-900" : "text-red-900"}`}>
            {resultado.ok ? "✓ Assinatura cancelada" : "Não foi possível cancelar"}
          </h2>
          <p className={resultado.ok ? "text-green-900" : "text-red-900"}>{resultado.mensagem}</p>
          {resultado.ok && (
            <p className="text-green-900">
              {resultado.acessoAte
                ? `Você continua com orçamentos ilimitados até ${dataBR(resultado.acessoAte)}. Depois, a conta volta ao plano grátis.`
                : "A conta voltou ao plano grátis."}{" "}
              Seus orçamentos e dados continuam salvos.
            </p>
          )}
          {resultado.registradoEm && <p className="text-sm text-slate-700">Pedido registrado em {dataHoraBR(resultado.registradoEm)}.</p>}
        </section>
        {resultado.ok && <PedirReembolso d={d} />}
        <Link
          href="/painel/assinatura"
          onClick={() => router.refresh()}
          className="flex min-h-12 items-center justify-center rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800"
        >
          Voltar para Minha assinatura
        </Link>
      </div>
    );
  }

  if (!d.ativa) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl bg-white p-4 text-slate-700 ring-1 ring-slate-200">
          Você não tem uma assinatura que renova: não há nada para cancelar.
          {d.acessoAte && ` Seu acesso ilimitado vale até ${dataBR(d.acessoAte)}.`}
        </p>
        <PedirReembolso d={d} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-bold text-slate-900">Plano que será cancelado</h2>
        <dl className="mt-2 divide-y divide-slate-100">
          <div className="flex justify-between gap-3 py-2">
            <dt className="text-slate-600">Plano</dt>
            <dd className="font-semibold text-slate-900">{d.plano}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <dt className="text-slate-600">Valor</dt>
            <dd className="font-semibold text-slate-900">{d.valor}</dd>
          </div>
          {d.forma && (
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-600">Forma de pagamento</dt>
              <dd className="font-semibold text-slate-900">{d.forma}</dd>
            </div>
          )}
          {d.proximaCobranca && (
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-slate-600">Próxima cobrança</dt>
              <dd className="font-semibold text-slate-900">{dataBR(d.proximaCobranca)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="space-y-3 rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
        <h2 className="text-lg font-bold text-amber-950">O que acontece se você cancelar</h2>
        <ul className="space-y-2 text-amber-950">
          <Item icone="🛑">
            <strong>Nenhuma nova cobrança</strong> será feita. A renovação automática é desligada.
          </Item>
          <Item icone="📅">
            {d.acessoAte ? (
              <>
                Você continua com orçamentos ilimitados <strong>até {dataBR(d.acessoAte)}</strong> (fim do período já pago). Depois, a conta volta ao plano grátis.
              </>
            ) : (
              <>Como não há período pago em andamento, a conta volta ao plano grátis na hora.</>
            )}
          </Item>
          {d.emAberto && (
            <Item icone="🧾">
              A cobrança {d.emAberto.atrasada ? "atrasada" : "em aberto"} (vencimento {dataBR(d.emAberto.vencimento)}) <strong>é cancelada junto</strong>: você
              não precisa pagá-la.
            </Item>
          )}
          <Item icone="💾">
            <strong>Seus orçamentos, clientes, agenda e financeiro continuam salvos</strong> e você pode consultá-los e editá-los. Só a criação de novos orçamentos
            segue o limite do plano grátis.
          </Item>
          <Item icone="✅">Sem multa e sem tempo mínimo. Você pode voltar a assinar quando quiser.</Item>
        </ul>
        <p className="text-sm text-amber-950">
          Detalhes em{" "}
          <Link href="/cancelamento" target="_blank" className="font-semibold underline">
            Regras de Cancelamento
          </Link>
          .
        </p>
      </section>

      <PedirReembolso d={d} />

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              const r = await cancelarAssinatura();
              setResultado(r);
              router.refresh();
            })
          }
          className="flex min-h-12 items-center justify-center rounded-xl bg-red-700 font-semibold text-white hover:bg-red-800 disabled:opacity-70"
        >
          {ocupado ? "Cancelando..." : "Confirmar cancelamento"}
        </button>
        <Link
          href="/painel/assinatura"
          className="flex min-h-12 items-center justify-center rounded-xl bg-white font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
        >
          Manter assinatura
        </Link>
      </div>
    </div>
  );
}
