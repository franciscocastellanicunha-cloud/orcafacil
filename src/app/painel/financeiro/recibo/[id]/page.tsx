import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CabecalhoEmpresa } from "@/components/cabecalho-empresa";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { linkWhatsApp, rotuloCobranca, rotuloFormaRecebimento } from "@/lib/financeiro/financeiro";
import { mascararDocumento } from "@/lib/formatos";
import { COR_PADRAO, ehCor } from "@/lib/negocio/configuracoes";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { AcoesPdf } from "@/app/painel/orcamentos/[id]/previa/acoes-pdf";

export const metadata = { title: "Recibo | OrçaSempre" };

export default function ReciboPage({ params }: PageProps<"/painel/financeiro/recibo/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando recibo...</p>}>
      <Recibo params={params} />
    </Suspense>
  );
}

type Linha = {
  id: string;
  data: string;
  valor_centavos: number | string;
  forma: string;
  orcamento_recebimentos: {
    tipo: string;
    numero: number;
    orcamento_id: string;
    orcamentos: { cliente_nome: string; cliente_telefone: string; cor_destaque: string | null } | null;
  } | null;
};

async function Recibo({ params }: Pick<PageProps<"/painel/financeiro/recibo/[id]">, "params">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data, error }, empresa] = await Promise.all([
    supabase
      .from("pagamentos")
      .select("id, data, valor_centavos, forma, orcamento_recebimentos(tipo, numero, orcamento_id, orcamentos(cliente_nome, cliente_telefone, cor_destaque))")
      .eq("id", id)
      .eq("usuario_id", user.id)
      .maybeSingle(),
    buscarDadosEmpresa(supabase, user.id),
  ]);
  if (error) console.error("Erro ao buscar recibo:", error);
  const p = data as unknown as Linha | null;
  const r = p?.orcamento_recebimentos;
  if (!p || !r) notFound();

  const { count } = await supabase
    .from("orcamento_recebimentos")
    .select("id", { count: "exact", head: true })
    .eq("orcamento_id", r.orcamento_id)
    .eq("tipo", "parcela");

  const cliente = r.orcamentos?.cliente_nome || "Cliente";
  const valor = Number(p.valor_centavos);
  const referente = rotuloCobranca(r.tipo, r.numero, count ?? 0).toLowerCase();
  const cor = ehCor(r.orcamentos?.cor_destaque) ? r.orcamentos!.cor_destaque! : COR_PADRAO;
  const recebedor = empresa?.nomeEmpresa || empresa?.responsavel || "";
  const documento = empresa?.documento ? `${empresa.documentoTipo.toUpperCase()} ${mascararDocumento(empresa.documentoTipo, empresa.documento)}` : "";
  const numero = p.id.slice(0, 8).toUpperCase();

  const mensagem = [
    `Olá${cliente !== "Cliente" ? `, ${cliente.split(" ")[0]}` : ""}! Confirmo o recebimento de ${formatarDinheiro(valor)} (${referente}) em ${formatarData(p.data)}.`,
    "Segue o recibo em PDF. Obrigado pela confiança!",
  ].join("\n");

  return (
    <div className="space-y-4 print:space-y-0">
      <div className="print:hidden">
        <Link href="/painel/financeiro/receber" className="text-sm font-medium text-blue-700 hover:underline">
          ← A receber
        </Link>
      </div>
      <AcoesPdf linkWhatsApp={linkWhatsApp(r.orcamentos?.cliente_telefone ?? "", mensagem)} recemFinalizado={false} />

      <article className="space-y-6 rounded-2xl border-t-8 bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-8 print:rounded-none print:p-0 print:shadow-none print:ring-0" style={{ borderTopColor: cor }}>
        {empresa && <CabecalhoEmpresa dados={empresa} />}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-wide text-slate-900">RECIBO</h1>
          <p className="text-sm text-slate-600">Nº {numero}</p>
        </div>
        <div className="rounded-xl border-2 px-4 py-3 text-right" style={{ borderColor: cor }}>
          <p className="text-sm font-semibold uppercase text-slate-600">Valor</p>
          <p className="text-3xl font-bold text-slate-900">{formatarDinheiro(valor)}</p>
        </div>
        <p className="text-lg leading-relaxed text-slate-800">
          Recebi de <strong>{cliente}</strong> a importância de <strong>{formatarDinheiro(valor)}</strong>, paga em{" "}
          <strong>{rotuloFormaRecebimento(p.forma).toLowerCase()}</strong> no dia <strong>{formatarData(p.data)}</strong>, referente ao pagamento ({referente}) do
          serviço de instalações elétricas.
        </p>
        <p className="text-slate-700">Para clareza, firmo o presente recibo.</p>
        <div className="mx-auto max-w-sm border-t border-slate-400 pt-1 text-center text-sm text-slate-700" style={{ marginTop: "4rem" }}>
          <p className="font-medium">{empresa?.responsavel || recebedor || "Profissional"}</p>
          {recebedor && empresa?.responsavel && <p className="text-slate-600">{recebedor}</p>}
          {documento && <p className="text-slate-600">{documento}</p>}
        </div>
      </article>
    </div>
  );
}
