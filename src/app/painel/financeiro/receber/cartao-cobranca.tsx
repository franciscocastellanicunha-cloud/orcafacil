"use client";

// Uma cobrança (sinal, parcela, à vista...): registrar pagamento, cobrar no WhatsApp,
// mudar o vencimento e ver os recibos.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CampoData } from "@/components/campo-data";
import { CampoNumero, inputBase } from "@/components/controles";
import {
  FORMAS_RECEBIMENTO,
  rotuloFormaRecebimento,
  taxaDaMaquininha,
  type FormaRecebimento,
  type StatusCobranca,
  type Taxas,
} from "@/lib/financeiro/financeiro";
import type { Cobranca } from "@/lib/financeiro/dados";
import { dinheiroParaCampo, formatarDinheiro, lerDinheiro } from "@/lib/orcamento/calculos";
import { formatarData } from "@/lib/orcamento/dados";
import { excluirPagamento, mudarVencimento, registrarPagamento } from "../actions";
import { SeloCobranca } from "../componentes";

export function CartaoCobranca({
  c,
  rotulo,
  status,
  pagoCentavos,
  linkCobrar,
  taxas,
  hoje,
}: {
  c: Cobranca;
  rotulo: string;
  status: StatusCobranca;
  pagoCentavos: number;
  linkCobrar: string | null;
  taxas: Taxas;
  hoje: string;
}) {
  const router = useRouter();
  const falta = Math.max(0, c.valorCentavos - pagoCentavos);
  const [aberto, setAberto] = useState<"pagar" | "vencimento" | null>(null);
  const [valorTexto, setValorTexto] = useState(dinheiroParaCampo(falta));
  const [data, setData] = useState(hoje);
  const [forma, setForma] = useState<FormaRecebimento>("pix");
  const [vencimento, setVencimento] = useState(c.vencimento ?? "");
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();

  const leitura = lerDinheiro(valorTexto);
  const valor = leitura.ok ? leitura.valor : null;
  const taxa = valor ? taxaDaMaquininha(valor, forma, taxas) : 0;

  function abrir(qual: "pagar" | "vencimento") {
    setErro("");
    setValorTexto(dinheiroParaCampo(falta));
    setAberto(aberto === qual ? null : qual);
  }

  function pagar() {
    if (!valor) {
      setErro(leitura.ok ? "Informe o valor." : leitura.erro);
      return;
    }
    if (!data) {
      setErro("Informe a data.");
      return;
    }
    iniciar(async () => {
      const r = await registrarPagamento({ recebimentoId: c.id, data, valorCentavos: valor, forma, observacao: "" });
      if (r.ok) {
        setAberto(null);
        router.refresh();
      } else setErro(r.mensagem);
    });
  }

  function salvarVencimento() {
    iniciar(async () => {
      const r = await mudarVencimento(c.id, vencimento || null);
      if (r.ok) {
        setAberto(null);
        router.refresh();
      } else setErro(r.mensagem);
    });
  }

  function apagarPagamento(id: string) {
    if (!window.confirm("Apagar este pagamento? O recibo dele deixa de valer.")) return;
    iniciar(async () => {
      const r = await excluirPagamento(id);
      if (r.ok) router.refresh();
      else setErro(r.mensagem);
    });
  }

  return (
    <li className={`space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ${status === "atrasado" ? "ring-2 ring-red-500" : "ring-slate-200"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/painel/orcamentos/${c.orcamentoId}/previa`} className="font-semibold text-slate-900 hover:underline">
            {c.clienteNome || "Cliente sem nome"}
          </Link>
          <p className="text-sm text-slate-600">{rotulo}</p>
          <p className={`text-sm ${status === "atrasado" ? "font-semibold text-red-700" : "text-slate-600"}`}>
            {c.vencimento ? `${status === "atrasado" ? "Venceu" : "Vence"} em ${formatarData(c.vencimento)}` : "Sem data de vencimento"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-bold text-slate-900">{formatarDinheiro(c.valorCentavos)}</p>
          <SeloCobranca status={status} />
          {status !== "pago" && pagoCentavos > 0 && <p className="mt-1 text-xs text-slate-600">Falta {formatarDinheiro(falta)}</p>}
        </div>
      </div>

      {c.pagamentos.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-slate-50 p-2 text-sm">
          {c.pagamentos.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-700">
                ✓ {formatarData(p.data)} · {formatarDinheiro(p.valorCentavos)} · {rotuloFormaRecebimento(p.forma)}
                {p.taxaCentavos > 0 && <span className="text-slate-600"> (taxa {formatarDinheiro(p.taxaCentavos)}, entrou {formatarDinheiro(p.valorCentavos - p.taxaCentavos)})</span>}
              </span>
              <span className="flex items-center">
                <Link href={`/painel/financeiro/recibo/${p.id}`} className="flex min-h-11 items-center rounded-lg px-2 font-semibold text-blue-700 hover:bg-blue-50">
                  Recibo
                </Link>
                <button type="button" onClick={() => apagarPagamento(p.id)} disabled={ocupado} aria-label="Apagar pagamento" className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-700">
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {status !== "pago" && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => abrir("pagar")} className="min-h-12 rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800">
            Registrar pagamento
          </button>
          {linkCobrar ? (
            <a href={linkCobrar} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center rounded-lg bg-green-700 px-3 text-center text-sm font-semibold text-white hover:bg-green-800">
              Cobrar no WhatsApp
            </a>
          ) : (
            <span className="flex min-h-12 items-center justify-center rounded-lg bg-slate-100 px-2 text-center text-xs text-slate-600">Sem WhatsApp do cliente</span>
          )}
        </div>
      )}
      {status !== "pago" && (
        <button type="button" onClick={() => abrir("vencimento")} className="text-sm font-medium text-slate-600 hover:underline">
          📅 {c.vencimento ? "Mudar vencimento" : "Definir vencimento"}
        </button>
      )}

      {aberto === "pagar" && (
        <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">Valor recebido</span>
              <CampoNumero rotulo="Valor recebido" prefixo="R$" valor={valorTexto} onMudar={setValorTexto} />
            </div>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">Data</span>
              <CampoData value={data} onChange={setData} className={`${inputBase} border-slate-300`} />
            </div>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">Como pagou</legend>
            <div className="grid grid-cols-3 gap-2">
              {FORMAS_RECEBIMENTO.map((f) => (
                <button
                  key={f.valor}
                  type="button"
                  aria-pressed={forma === f.valor}
                  onClick={() => setForma(f.valor)}
                  className={`min-h-11 rounded-lg border px-1 text-xs font-semibold ${forma === f.valor ? "border-blue-600 bg-white text-blue-800 ring-1 ring-blue-600" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  {f.rotulo}
                </button>
              ))}
            </div>
          </fieldset>
          {taxa > 0 && valor && (
            <p className="text-sm text-slate-700">
              Taxa da maquininha: {formatarDinheiro(taxa)} · Entra de fato: <strong>{formatarDinheiro(valor - taxa)}</strong>
            </p>
          )}
          {(forma === "credito" || forma === "debito") && taxa === 0 && (
            <p className="text-xs text-slate-600">
              Para descontar a taxa da maquininha, informe as taxas em <Link href="/painel/financeiro/ajustes" className="font-medium text-blue-700 hover:underline">Ajustes</Link>.
            </p>
          )}
          <button type="button" onClick={pagar} disabled={ocupado} className="min-h-12 w-full rounded-lg bg-blue-700 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">
            {ocupado ? "Salvando..." : "Confirmar pagamento"}
          </button>
        </div>
      )}

      {aberto === "vencimento" && (
        <div className="flex items-end gap-2 rounded-lg border border-slate-200 p-3">
          <div className="flex-1">
            <span className="mb-1 block text-sm font-medium text-slate-700">Vencimento</span>
            <CampoData value={vencimento} onChange={setVencimento} className={`${inputBase} border-slate-300`} />
          </div>
          <button type="button" onClick={salvarVencimento} disabled={ocupado} className="min-h-12 rounded-lg bg-blue-700 px-4 font-semibold text-white disabled:opacity-60">
            Salvar
          </button>
        </div>
      )}

      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </li>
  );
}
