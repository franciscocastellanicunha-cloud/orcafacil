import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FUSO } from "@/lib/agenda/datas";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { totaisFinais } from "@/lib/orcamento/finalizacao";
import { formatarData, listarOrcamentos } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CartaoHoje } from "./cartao-hoje";
import { AlertaCobrancas } from "./financeiro/alerta-cobrancas";
import { SeloStatus } from "./orcamentos/selo-status";

export const metadata = { title: "Painel | OrçaSempre" };

// Atalhos do Início. O primeiro (o mais usado) fica em azul.
const ATALHOS = [
  { href: "/painel/orcamentos/novo", icone: "📄", rotulo: "Novo orçamento" },
  { href: "/painel/agenda/novo", icone: "📅", rotulo: "Novo compromisso" },
  { href: "/painel/financeiro/despesas?nova=1", icone: "🧾", rotulo: "Lançar gasto" },
  { href: "/painel/financeiro/receber", icone: "💵", rotulo: "Recebi pagamento" },
];

// Ex.: "segunda-feira, 22 de dezembro" (sempre no horário de Brasília).
function dataDeHoje() {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: FUSO }).format(new Date());
}

// Primeira tela depois do login: o ponto de partida do dia.
// O topo e o menu ficam em layout.tsx.
export default function PainelPage({ searchParams }: PageProps<"/painel">) {
  return (
    // Os dados do usuário dependem da sessão, então carregam dentro do Suspense.
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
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

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Olá, {nome}!</h1>
        <p className="text-slate-600 first-letter:uppercase">{dataDeHoje()}</p>
      </div>

      {/* Avisos que pedem atenção vêm primeiro */}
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

      {/* Atalhos: os 4 lançamentos mais comuns do dia a dia, em botões grandes */}
      <nav aria-label="Atalhos" className="grid grid-cols-2 gap-3">
        {ATALHOS.map((a, i) => (
          <Link
            key={a.href}
            href={a.href}
            className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl p-3 text-center font-semibold leading-tight shadow-sm ${
              i === 0
                ? "bg-blue-700 text-white hover:bg-blue-800"
                : "bg-white text-slate-900 ring-1 ring-slate-200 hover:ring-blue-300"
            }`}
          >
            <span className="text-3xl" aria-hidden>
              {a.icone}
            </span>
            {a.rotulo}
          </Link>
        ))}
      </nav>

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
                <span className="block text-sm text-slate-600">{formatarData(o.data)}</span>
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
