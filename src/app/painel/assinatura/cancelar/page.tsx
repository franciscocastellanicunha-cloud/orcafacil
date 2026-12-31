import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { prazoArrependimento, primeiraConfirmacao } from "@/lib/assinatura/historico";
import { carregarCancelamentos, carregarHistorico } from "@/lib/assinatura/historico-dados";
import { carregarMinhaAssinatura } from "@/lib/assinatura/minha";
import { PERIODOS, reembolsoAnual } from "@/lib/assinatura/plano";
import { dataHoraBR } from "@/lib/legal/datas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";
import { FluxoCancelar } from "./fluxo-cancelar";

export const metadata = { title: "Cancelamento de assinatura | OrçaSempre" };

const RESULTADO = {
  cancelada: { texto: "Cancelada", cor: "text-green-800" },
  falhou: { texto: "Não concluído (falha)", cor: "text-red-700" },
  ja_cancelada: { texto: "Nada a cancelar", cor: "text-slate-700" },
} as const;

export default function CancelarPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/assinatura" className="text-sm font-medium text-blue-700 hover:underline">
          ← Minha assinatura
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Cancelamento de assinatura</h1>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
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
  const [minha, historico, cancelamentos, reembolso] = await Promise.all([
    carregarMinhaAssinatura(supabase, user.id, hoje),
    carregarHistorico(supabase, user.id),
    carregarCancelamentos(supabase, user.id),
    supabase.from("solicitacoes").select("id").eq("usuario_id", user.id).eq("tipo", "reembolso").eq("situacao", "aberta").limit(1),
  ]);
  if (!minha) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
        Assinatura indisponível. Rode o SQL 009_assinatura.sql no Supabase.
      </p>
    );
  }

  const { linha, emAberto, periodo } = minha;
  const lista = historico ?? [];
  const ativa = !!linha?.asaas_assinatura_id && !linha.cancelada_em;

  // Anual: conta do reembolso depois dos 7 dias (valor pago − meses usados × preço do mensal).
  const anualPago = lista.find((c) => c.situacao === "paga" && c.meses === 12 && c.vencimento <= hoje);
  const contaAnual = anualPago ? { ...reembolsoAnual(anualPago.valorCentavos, anualPago.vencimento, hoje), pagoCentavos: anualPago.valorCentavos } : null;

  return (
    <>
      <FluxoCancelar
        d={{
          ativa,
          plano: `OrçaSempre ilimitado (${PERIODOS[periodo].rotulo.toLowerCase()})`,
          valor: `${formatarDinheiro(PERIODOS[periodo].centavos)} ${PERIODOS[periodo].por}`,
          anual: contaAnual
            ? {
                pago: formatarDinheiro(contaAnual.pagoCentavos),
                meses: contaAnual.meses,
                descontar: formatarDinheiro(contaAnual.descontarCentavos),
                devolver: formatarDinheiro(contaAnual.devolverCentavos),
                devolverCentavos: contaAnual.devolverCentavos,
                precoMensal: formatarDinheiro(PERIODOS.mensal.centavos),
              }
            : null,
          forma: linha?.forma === "pix" ? "Pix" : linha?.forma === "cartao" ? "Cartão de crédito" : null,
          proximaCobranca: ativa ? minha.proximaCobranca : null,
          acessoAte: linha?.pago_ate && linha.pago_ate >= hoje ? linha.pago_ate : null,
          emAberto: emAberto ? { vencimento: emAberto.vencimento, atrasada: emAberto.vencimento < hoje } : null,
          arrependimento: prazoArrependimento(primeiraConfirmacao(lista), hoje),
          temPagamento: lista.some((c) => c.situacao === "paga"),
          reembolsoEmAnalise: !!reembolso.data?.length,
        }}
      />

      {cancelamentos.length > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-semibold text-slate-900">Seus pedidos de cancelamento</h2>
          <ul className="mt-1 divide-y divide-slate-100 text-sm">
            {cancelamentos.map((c) => (
              <li key={c.solicitadoEm} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="text-slate-700">{dataHoraBR(c.solicitadoEm)}</span>
                <span className={`font-semibold ${RESULTADO[c.resultado]?.cor ?? ""}`}>{RESULTADO[c.resultado]?.texto ?? c.resultado}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
