import { Suspense } from "react";
import { redirect } from "next/navigation";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import {
  chavePixParaCodigo,
  linkWhatsApp,
  mensagemCobranca,
  pagoDe,
  pixCopiaECola,
  rotuloCobranca,
  statusCobranca,
  type StatusCobranca,
} from "@/lib/financeiro/financeiro";
import { TIPOS_CHAVE_PIX, buscarConfiguracoes, formatarChavePix } from "@/lib/negocio/configuracoes";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { createClient } from "@/lib/supabase/server";
import { AbasFinanceiro, AvisoSemSql, BotaoAprovar } from "../componentes";
import { CartaoCobranca } from "./cartao-cobranca";

export const metadata = { title: "A receber | OrçaSempre" };

export default function ReceberPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
      <AbasFinanceiro />
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Lista />
      </Suspense>
    </div>
  );
}

async function Lista() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [dados, config, empresa] = await Promise.all([
    carregarFinanceiro(supabase, user.id),
    buscarConfiguracoes(supabase, user.id),
    buscarDadosEmpresa(supabase, user.id),
  ]);
  if (!dados) return <AvisoSemSql />;

  const hoje = hojeEmBrasilia();
  const pg = config.pagamento;
  const nomeEmpresa = empresa?.nomeEmpresa || empresa?.responsavel || "";
  const taxas = { creditoCentesimos: dados.ajustes.taxaCreditoCentesimos, debitoCentesimos: dados.ajustes.taxaDebitoCentesimos };

  const itens = dados.cobrancas.map((c) => {
    const pago = pagoDe(c.pagamentos);
    const status = statusCobranca(c.valorCentavos, pago, c.vencimento, hoje);
    const rotulo = rotuloCobranca(c.tipo, c.numero, c.totalParcelas);
    const falta = Math.max(0, c.valorCentavos - pago);
    const pix =
      pg.pixTipo && pg.pixChave
        ? {
            rotulo: TIPOS_CHAVE_PIX.find((t) => t.valor === pg.pixTipo)?.rotulo.toLowerCase() ?? "chave",
            chave: formatarChavePix(pg.pixTipo, pg.pixChave),
            copiaECola: pixCopiaECola({ chave: chavePixParaCodigo(pg.pixTipo, pg.pixChave), nome: pg.favorecido || nomeEmpresa, valorCentavos: falta }),
          }
        : null;
    const link =
      status === "pago"
        ? null
        : linkWhatsApp(
            c.clienteTelefone,
            mensagemCobranca({ clienteNome: c.clienteNome, rotulo, faltaCentavos: falta, vencimento: c.vencimento, hoje, empresa: nomeEmpresa, pix }),
          );
    return { c, pago, status, rotulo, link };
  });

  const grupos: { titulo: string; status: StatusCobranca[]; vazio: string }[] = [
    { titulo: "⚠️ Atrasados", status: ["atrasado"], vazio: "" },
    { titulo: "A receber", status: ["pendente", "parcial"], vazio: "Nada pendente." },
    { titulo: "Pagos", status: ["pago"], vazio: "" },
  ];

  return (
    <div className="space-y-5">
      {dados.aguardandoAprovacao.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-slate-900">Aguardando o cliente aprovar</h2>
          <p className="text-sm text-slate-600">Quando o cliente aceitar, toque em &quot;Cliente aprovou&quot;: o orçamento vira cobrança sozinho.</p>
          <ul className="space-y-2">
            {dados.aguardandoAprovacao.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div>
                  <p className="font-semibold text-slate-900">{o.clienteNome || "Cliente sem nome"}</p>
                  <p className="text-sm text-slate-600">
                    {formatarData(o.data)} · {formatarDinheiro(o.totalCentavos)}
                  </p>
                </div>
                <BotaoAprovar id={o.id} aprovado={false} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}

      {itens.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">
          Nenhuma cobrança ainda. Elas aparecem aqui quando um orçamento é aprovado pelo cliente.
        </p>
      )}

      {grupos.map((g) => {
        const lista = itens.filter((i) => g.status.includes(i.status));
        const doGrupo = g.status.includes("pago") ? lista.slice(-30).reverse() : lista;
        if (!lista.length) return g.vazio && itens.length ? <p key={g.titulo} className="text-sm text-slate-600">{g.vazio}</p> : null;
        return (
          <section key={g.titulo} className="space-y-2">
            <h2 className={`font-semibold ${g.status.includes("atrasado") ? "text-red-700" : "text-slate-900"}`}>
              {g.titulo} ({lista.length}) · {formatarDinheiro(lista.reduce((s, i) => s + Math.max(0, i.c.valorCentavos - (g.status.includes("pago") ? 0 : i.pago)), 0))}
            </h2>
            <ul className="space-y-3">
              {doGrupo.map((i) => (
                <CartaoCobranca key={i.c.id} c={i.c} rotulo={i.rotulo} status={i.status} pagoCentavos={i.pago} linkCobrar={i.link} taxas={taxas} hoje={hoje} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
