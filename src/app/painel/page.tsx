import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { totaisFinais } from "@/lib/orcamento/finalizacao";
import { formatarData, listarOrcamentos } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CartaoHoje } from "./cartao-hoje";
import { AlertaCobrancas } from "./financeiro/alerta-cobrancas";
import { SeloStatus } from "./orcamentos/selo-status";

export const metadata = { title: "Painel | OrçaFácil" };

// Primeira tela depois do login: o ponto de partida do dia.
// O topo e o menu ficam em layout.tsx.
export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    // Os dados do usuário dependem da sessão, então carregam dentro do Suspense.
    <Suspense fallback={<p className="text-slate-500">Carregando...</p>}>
      <ConteudoPainel searchParams={searchParams} />
    </Suspense>
  );
}

async function ConteudoPainel({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // A política de segurança (RLS) garante que só vêm os dados do próprio usuário.
  const dados = await buscarDadosEmpresa(supabase, user.id);

  const { senha } = await searchParams;
  const nome = dados?.responsavel || user.email;
  const incompleto = !dados || !dados.nomeEmpresa || !dados.documento || !dados.logoUrl;

  return (
    <>
      {senha === "alterada" && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
          Senha alterada com sucesso.
        </p>
      )}

      <h1 className="text-2xl font-bold text-slate-900">Olá, {nome}!</h1>

      {/* Ações principais */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/painel/orcamentos/novo"
          className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl bg-blue-700 p-3 text-center font-semibold text-white shadow-sm hover:bg-blue-800"
        >
          <span className="text-2xl" aria-hidden>
            📄
          </span>
          + Novo orçamento
        </Link>
        <Link
          href="/painel/agenda/novo"
          className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl bg-white p-3 text-center font-semibold text-blue-700 shadow-sm ring-1 ring-slate-200 hover:ring-blue-300"
        >
          <span className="text-2xl" aria-hidden>
            📅
          </span>
          + Novo compromisso
        </Link>
      </div>

      {!dados ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          Perfil não encontrado. Rode o SQL de supabase/migrations no Supabase.
        </p>
      ) : (
        incompleto && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            Complete seus{" "}
            <Link href="/painel/empresa" className="font-semibold underline">
              Dados da Empresa
            </Link>{" "}
            (logo, nome e CPF/CNPJ) para seus orçamentos saírem completos.
          </p>
        )
      )}

      <AlertaCobrancas supabase={supabase} usuarioId={user.id} />
      <CartaoHoje supabase={supabase} usuarioId={user.id} />

      <UltimosOrcamentos supabase={supabase} usuarioId={user.id} />
    </>
  );
}

// Os 3 orçamentos mais recentes, para continuar de onde parou.
async function UltimosOrcamentos({ supabase, usuarioId }: { supabase: SupabaseClient; usuarioId: string }) {
  const lista = await listarOrcamentos(supabase, usuarioId);
  if (!lista?.length) return null;
  const totais = await totaisFinais(supabase, usuarioId, lista.slice(0, 3));

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">📄 Últimos orçamentos</h2>
        <Link href="/painel/orcamentos" className="text-sm font-medium text-blue-700 hover:underline">
          Ver todos →
        </Link>
      </div>
      <ul className="divide-y divide-slate-100">
        {lista.slice(0, 3).map((o) => (
          <li key={o.id}>
            <Link href={`/painel/orcamentos/${o.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2 hover:bg-slate-50">
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-900">{o.clienteNome || "Cliente sem nome"}</span>
                <span className="block text-sm text-slate-500">{formatarData(o.data)}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-semibold text-slate-900">
                  {formatarDinheiro(totais.get(o.id) ?? 0)}
                </span>
                <SeloStatus status={o.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
