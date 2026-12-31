import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dataBR } from "@/lib/agenda/datas";
import { ROTULO_SITUACAO, rotuloFormaAsaas, temComprovante } from "@/lib/assinatura/historico";
import { carregarHistorico } from "@/lib/assinatura/historico-dados";
import { dataHoraBR } from "@/lib/legal/datas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Histórico de pagamentos | OrçaSempre" };

export default function HistoricoPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/assinatura" className="text-sm font-medium text-blue-700 hover:underline">
          ← Minha assinatura
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Histórico de pagamentos</h1>
        <p className="text-sm text-slate-600">Todas as cobranças da sua assinatura, como o Asaas informou.</p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1.5 text-sm">
      <dt className="text-slate-600">{rotulo}</dt>
      <dd className="text-right font-medium text-slate-900">{children}</dd>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const lista = await carregarHistorico(supabase, user.id);
  if (!lista) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
        Histórico indisponível. Rode o SQL 010_legal.sql no Supabase.
      </p>
    );
  }
  if (lista.length === 0) {
    return <p className="rounded-xl bg-white p-4 text-slate-700 ring-1 ring-slate-200">Nenhuma cobrança ainda. Quando você assinar, as cobranças aparecem aqui.</p>;
  }

  return (
    <>
      <ul className="space-y-3">
        {lista.map((c) => {
          const s = ROTULO_SITUACAO[c.situacao];
          return (
            <li key={c.asaasId} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold text-slate-900">{formatarDinheiro(c.valorCentavos)}</p>
                  <p className="text-sm text-slate-600">OrçaSempre ilimitado · mensal</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cor}`}>{s.texto}</span>
              </div>
              <dl className="mt-2 divide-y divide-slate-100">
                <Dado rotulo="Data da cobrança">{dataBR(c.vencimento)}</Dado>
                <Dado rotulo="Forma">{rotuloFormaAsaas(c.forma)}</Dado>
                {c.confirmadoEm && <Dado rotulo="Pagamento confirmado em">{dataBR(c.confirmadoEm)}</Dado>}
                {c.estornadoEm && <Dado rotulo="Reembolsado / estornado em">{dataHoraBR(c.estornadoEm)}</Dado>}
                <Dado rotulo="Identificador (Asaas)">
                  <span className="break-all font-mono text-xs">{c.asaasId}</span>
                </Dado>
              </dl>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {temComprovante(c) && (
                  <Link
                    href={`/painel/assinatura/pagamentos/${encodeURIComponent(c.asaasId)}`}
                    className="flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    📄 Ver comprovante
                  </Link>
                )}
                {(c.situacao === "pendente" || c.situacao === "vencida") && c.link?.startsWith("https://") && (
                  <a
                    href={c.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Pagar ↗
                  </a>
                )}
                {c.comprovanteAsaas?.startsWith("https://") && (
                  <a
                    href={c.comprovanteAsaas}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
                  >
                    Recibo do Asaas ↗
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-xs text-slate-600">Comprovante de pagamento não é nota fiscal.</p>
    </>
  );
}
