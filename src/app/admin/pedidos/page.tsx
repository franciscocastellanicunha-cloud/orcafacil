import { Suspense } from "react";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { PERIODOS, reembolsoAnual } from "@/lib/assinatura/plano";
import { dataHoraBR } from "@/lib/legal/datas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { ROTULO_SITUACAO_PEDIDO, TIPOS_SOLICITACAO, ehSituacaoPedido, ehTipoSolicitacao } from "@/lib/legal/solicitacoes";
import { exigirAdmin, nomesDosUsuarios } from "../guarda";
import { ResponderPedido, type InfoAnual } from "./responder-pedido";

export default function PedidosPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pedidos dos usuários</h1>
        <p className="text-sm text-slate-600">
          Reembolso: faça o estorno no painel do Asaas e depois conclua aqui (no plano anual, encerre também o acesso). Dados pessoais (LGPD): responda em até 15 dias.
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase
    .from("solicitacoes")
    .select("id, usuario_id, tipo, mensagem, situacao, solicitado_em, respondido_em, resposta")
    .order("situacao", { ascending: true }) // "aberta" primeiro
    .order("solicitado_em", { ascending: true })
    .limit(300);
  if (error) return <p className="text-red-700">Não foi possível carregar.</p>;
  const nomes = await nomesDosUsuarios(supabase, (data ?? []).map((p) => p.usuario_id));
  if (!data?.length) return <p className="rounded-xl bg-white p-4 text-slate-600 ring-1 ring-slate-200">Nenhum pedido.</p>;

  // Reembolsos em aberto de quem está no plano anual: conta dos meses não usados (precisa do 011).
  const hoje = hojeEmBrasilia();
  const reembolsos = data.filter((p) => p.tipo === "reembolso" && p.situacao === "aberta" && p.usuario_id).map((p) => p.usuario_id as string);
  const infoAnual = new Map<string, InfoAnual>();
  if (reembolsos.length) {
    const { data: ass } = await supabase.from("assinaturas").select("usuario_id, periodo, pago_ate, acesso_encerrado_em").in("usuario_id", reembolsos);
    const { data: cobs } = await supabase
      .from("assinatura_cobrancas")
      .select("usuario_id, vencimento, valor_centavos, meses")
      .in("usuario_id", reembolsos)
      .eq("situacao", "paga")
      .eq("meses", 12)
      .order("vencimento", { ascending: false });
    for (const a of ass ?? []) {
      const c = (cobs ?? []).find((x) => x.usuario_id === a.usuario_id && x.vencimento <= hoje);
      if (!c) continue;
      const r = reembolsoAnual(Number(c.valor_centavos), c.vencimento, hoje);
      infoAnual.set(a.usuario_id, {
        conta: `pago ${formatarDinheiro(Number(c.valor_centavos))} − ${r.meses} ${r.meses === 1 ? "mês" : "meses"} × ${formatarDinheiro(PERIODOS.mensal.centavos)} = devolver ${formatarDinheiro(r.devolverCentavos)} (se ainda estiver no prazo de 7 dias, devolva o valor integral)`,
        acessoAte: a.pago_ate ?? null,
        encerrado: !!a.acesso_encerrado_em,
      });
    }
  }

  return (
    <ul className="space-y-3">
      {data.map((p) => {
        const sit = ehSituacaoPedido(p.situacao) ? ROTULO_SITUACAO_PEDIDO[p.situacao] : ROTULO_SITUACAO_PEDIDO.aberta;
        return (
          <li key={p.id} className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{ehTipoSolicitacao(p.tipo) ? TIPOS_SOLICITACAO[p.tipo].rotulo : p.tipo}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${sit.cor}`}>{sit.texto}</span>
            </div>
            <p className="text-sm text-slate-600">
              {p.usuario_id ? nomes.get(p.usuario_id) ?? p.usuario_id.slice(0, 8) : "conta excluída"} · pedido em {dataHoraBR(p.solicitado_em)}
            </p>
            {p.mensagem && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">{p.mensagem}</p>}
            {p.situacao === "aberta" ? (
              <ResponderPedido
                id={p.id}
                exclusao={p.tipo === "exclusao_dados" && !!p.usuario_id}
                anual={p.tipo === "reembolso" && p.usuario_id ? (infoAnual.get(p.usuario_id) ?? null) : null}
              />
            ) : (
              p.resposta && (
                <p className="text-sm text-slate-700">
                  Resposta{p.respondido_em ? ` (${dataHoraBR(p.respondido_em)})` : ""}: {p.resposta}
                </p>
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}
