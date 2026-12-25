import { Suspense } from "react";
import Link from "next/link";
import { DOCUMENTOS, camposFaltando } from "@/lib/legal/documento";
import { buscarDocumento, buscarFornecedor, camposComPlano } from "@/lib/legal/dados";
import { exigirAdmin } from "./guarda";

const NOMES_CAMPOS: Record<string, string> = {
  fornecedor_nome: "Nome empresarial / do responsável",
  fornecedor_documento: "CPF ou CNPJ",
  fornecedor_endereco: "Endereço",
  fornecedor_email: "E-mail de atendimento",
  fornecedor_telefone: "Telefone",
  fornecedor_responsavel: "Responsável",
  encarregado: "Encarregado de dados",
};

function Cartao({ href, titulo, valor, destaque }: { href: string; titulo: string; valor: string | number; destaque?: boolean }) {
  return (
    <Link href={href} className={`rounded-2xl p-4 shadow-sm ring-1 hover:ring-blue-300 ${destaque ? "bg-amber-50 ring-amber-300" : "bg-white ring-slate-200"}`}>
      <p className="text-sm text-slate-600">{titulo}</p>
      <p className="text-2xl font-bold text-slate-900">{valor}</p>
    </Link>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const contar = (tabela: string, filtro?: [string, string]) => {
    let q = supabase.from(tabela).select("*", { count: "exact", head: true });
    if (filtro) q = q.eq(filtro[0], filtro[1]);
    return q.then((r) => r.count ?? 0);
  };
  const [fornecedor, docs, pedidosAbertos, aceites, cobrancasPagas, cancelamentos] = await Promise.all([
    buscarFornecedor(supabase),
    Promise.all((Object.keys(DOCUMENTOS) as (keyof typeof DOCUMENTOS)[]).map((t) => buscarDocumento(supabase, t))),
    contar("solicitacoes", ["situacao", "aberta"]),
    contar("aceites"),
    contar("assinatura_cobrancas", ["situacao", "paga"]),
    contar("cancelamentos"),
  ]);

  const campos = fornecedor ? camposComPlano(fornecedor) : null;
  const faltando = campos ? [...new Set(docs.flatMap((d) => (d ? camposFaltando(d.conteudo, campos) : [])))] : [];

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Área administrativa</h1>

      <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        ⚖️ <strong>Os textos dos documentos são minutas.</strong> Peça a revisão de um advogado antes de divulgar o app ao público. Para mudar um texto, publique
        uma nova versão em Documentos (as versões anteriores ficam guardadas).
      </p>

      {faltando.length > 0 && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p className="font-semibold">Dados do fornecedor que aparecem como &quot;ainda não informado&quot; nos documentos:</p>
          <ul className="list-disc pl-5">
            {faltando.map((f) => (
              <li key={f}>{NOMES_CAMPOS[f] ?? f}</li>
            ))}
          </ul>
          <Link href="/admin/fornecedor" className="inline-flex min-h-11 items-center font-semibold underline">
            Preencher agora
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Cartao href="/admin/pedidos" titulo="Pedidos em aberto" valor={pedidosAbertos} destaque={pedidosAbertos > 0} />
        <Cartao href="/admin/aceites" titulo="Aceites registrados" valor={aceites} />
        <Cartao href="/admin/cobrancas" titulo="Cobranças pagas" valor={cobrancasPagas} />
        <Cartao href="/admin/cancelamentos" titulo="Pedidos de cancelamento" valor={cancelamentos} />
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-900">Documentos publicados</h2>
        <ul className="mt-1 divide-y divide-slate-100 text-sm">
          {(Object.keys(DOCUMENTOS) as (keyof typeof DOCUMENTOS)[]).map((t, i) => (
            <li key={t} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="font-medium text-slate-900">{DOCUMENTOS[t].titulo}</span>
              <span className="text-slate-600">{docs[i] ? `versão ${docs[i]!.versao}` : "não publicado (rode o 010_legal_seed.sql)"}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
