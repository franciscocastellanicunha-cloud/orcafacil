import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dataBR, hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarMinhaAssinatura } from "@/lib/assinatura/minha";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { createClient } from "@/lib/supabase/server";
import { AtualizarSozinho } from "../atualizar-sozinho";

export const metadata = { title: "Aguardando pagamento | OrçaSempre" };

// Depois de assinar: mostra o botão para pagar na página do Asaas e espera o aviso de pagamento.
// Quando o aviso (webhook) libera o acesso, a tela vai sozinha para "Pagamento confirmado".
export default function AguardandoPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const minha = await carregarMinhaAssinatura(supabase, user.id, hojeEmBrasilia());
  if (!minha) redirect("/painel/assinatura/erro");
  if (minha.plano.estado === "ativa") redirect("/painel/assinatura/confirmado");
  if (!minha.linha?.asaas_assinatura_id) redirect("/painel/assinatura/assinar");

  const pix = minha.linha.forma === "pix";

  return (
    <div className="space-y-4">
      <AtualizarSozinho />
      <section className="space-y-4 rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-200">
        <p className="text-5xl" aria-hidden>
          ⏳
        </p>
        <h1 className="text-2xl font-bold text-slate-900">Aguardando o pagamento</h1>
        <p className="text-slate-700">
          {pix
            ? "Abra a página de pagamento, copie o código Pix e pague no app do seu banco."
            : minha.periodo === "anual"
              ? "Abra a página de pagamento e digite os dados do cartão. A renovação do ano que vem é cobrada sozinha."
              : "Abra a página de pagamento e digite os dados do cartão. As próximas mensalidades são cobradas sozinhas."}
        </p>

        {minha.emAberto ? (
          <a
            href={minha.emAberto.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 w-full items-center justify-center rounded-xl bg-blue-700 text-lg font-semibold text-white hover:bg-blue-800"
          >
            {pix ? "Pagar com Pix" : "Pagar com cartão"} — {formatarDinheiro(minha.emAberto.valorCentavos)} ↗
          </a>
        ) : (
          <p className="rounded-lg bg-slate-100 px-3 py-2.5 text-sm text-slate-700">
            Preparando a página de pagamento... Esta tela se atualiza sozinha.
          </p>
        )}
        {minha.emAberto && <p className="text-sm text-slate-600">Vencimento: {dataBR(minha.emAberto.vencimento)}</p>}

        <p className="text-sm text-slate-600">
          Já pagou? Esta tela muda sozinha assim que o Asaas confirmar
          {pix ? " (Pix costuma levar poucos segundos)." : " (cartão costuma levar menos de 1 minuto)."}
        </p>
      </section>

      <p className="text-center">
        <Link href="/painel/orcamentos" className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-blue-700 hover:underline">
          Voltar para os orçamentos
        </Link>
      </p>
    </div>
  );
}
