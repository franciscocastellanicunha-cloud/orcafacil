import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DOCUMENTOS } from "@/lib/legal/documento";
import { dataHoraBR } from "@/lib/legal/datas";
import { ROTULO_SITUACAO_PEDIDO, TIPOS_SOLICITACAO, ehSituacaoPedido, ehTipoSolicitacao } from "@/lib/legal/solicitacoes";
import { createClient } from "@/lib/supabase/server";
import { NovoPedido } from "./novo-pedido";

export const metadata = { title: "Privacidade e meus dados | OrçaSempre" };

export default function MeusDadosPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/painel/negocio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Meu negócio
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Privacidade e meus dados</h1>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
      {children}
    </section>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [aceites, pedidos] = await Promise.all([
    supabase.from("aceites").select("id, tipo, versao, aceito_em, origem").eq("usuario_id", user.id).order("aceito_em", { ascending: false }).limit(50),
    supabase
      .from("solicitacoes")
      .select("id, tipo, mensagem, situacao, solicitado_em, respondido_em, resposta")
      .eq("usuario_id", user.id)
      .order("solicitado_em", { ascending: false })
      .limit(50),
  ]);
  if (aceites.error || pedidos.error) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
        Indisponível no momento. Rode o SQL 010_legal.sql no Supabase.
      </p>
    );
  }

  return (
    <>
      <Cartao titulo="Documentos">
        <ul className="grid gap-2 sm:grid-cols-3">
          {Object.values(DOCUMENTOS).map((d) => (
            <li key={d.caminho}>
              <Link
                href={d.caminho}
                className="flex min-h-12 items-center justify-center rounded-xl px-3 text-center font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
              >
                {d.titulo}
              </Link>
            </li>
          ))}
        </ul>
      </Cartao>

      <Cartao titulo="O que você aceitou">
        {aceites.data.length === 0 ? (
          <p className="text-sm text-slate-600">Nenhum aceite registrado ainda.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {aceites.data.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-medium text-slate-900">
                  {a.tipo === "termos" ? "Termos de Uso" : "Política de Privacidade"}, versão {a.versao}
                </span>
                <span className="text-slate-600">{dataHoraBR(a.aceito_em)}</span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao titulo="Fazer um pedido sobre seus dados (LGPD)">
        <p className="text-sm text-slate-600">O pedido fica registrado e a resposta aparece aqui embaixo.</p>
        <NovoPedido />
      </Cartao>

      {pedidos.data.length > 0 && (
        <Cartao titulo="Seus pedidos">
          <ul className="divide-y divide-slate-100">
            {pedidos.data.map((p) => {
              const sit = ehSituacaoPedido(p.situacao) ? ROTULO_SITUACAO_PEDIDO[p.situacao] : ROTULO_SITUACAO_PEDIDO.aberta;
              return (
                <li key={p.id} className="space-y-1 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{ehTipoSolicitacao(p.tipo) ? TIPOS_SOLICITACAO[p.tipo].rotulo : p.tipo}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${sit.cor}`}>{sit.texto}</span>
                  </div>
                  <p className="text-slate-600">Pedido em {dataHoraBR(p.solicitado_em)}</p>
                  {p.resposta && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-800">
                      Resposta{p.respondido_em ? ` (${dataHoraBR(p.respondido_em)})` : ""}: {p.resposta}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </Cartao>
      )}
    </>
  );
}
