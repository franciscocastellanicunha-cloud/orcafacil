"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CampoNumero, Interruptor } from "@/components/controles";
import { resumoPagamento, temDadosPagamento, type Configuracoes, type OpcoesPdf } from "@/lib/negocio/configuracoes";
import { salvarPadroes } from "../actions";
import { FormPagamento } from "../form-pagamento";
import { CamposOpcoesPdf, type PaginaApresentacao } from "../opcoes-pdf";

type Props = { config: Configuracoes; paginas: PaginaApresentacao[] };

// A chave reabre a tela com os dados do banco (e não com o que ficou da visita anterior).
export function ConfiguracoesForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ config, paginas: paginasIniciais }: Props) {
  const [pagamento, setPagamento] = useState(config.pagamento);
  const [editando, setEditando] = useState(!temDadosPagamento(config.pagamento));
  const [salvoAgora, setSalvoAgora] = useState(false);

  const [validadeTexto, setValidadeTexto] = useState(String(config.validadeDias));
  const [incluirDados, setIncluirDados] = useState(config.incluirDadosPagamento);
  const [pdf, setPdf] = useState<OpcoesPdf>(config.pdf);
  const [paginas, setPaginas] = useState(paginasIniciais);
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const validade = Number(validadeTexto);
  const erroValidade = /^\d+$/.test(validadeTexto) && validade >= 1 && validade <= 365 ? undefined : "De 1 a 365 dias.";

  function salvar() {
    if (erroValidade) return;
    iniciar(async () => {
      setResultado(await salvarPadroes({ validadeDias: validade, incluirDadosPagamento: incluirDados, pdf }));
    });
  }

  return (
    <div className="space-y-4">
      {!config.disponivel && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          Falta rodar o arquivo <strong>007_finalizar_orcamento.sql</strong> no Supabase. Sem ele, nada aqui é salvo.
        </p>
      )}

      <section className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">Dados de pagamento</h2>
        {editando ? (
          <FormPagamento
            inicial={pagamento}
            onSalvo={(d) => {
              setPagamento(d);
              setEditando(false);
              setSalvoAgora(true);
            }}
            onCancelar={temDadosPagamento(pagamento) ? () => setEditando(false) : undefined}
          />
        ) : (
          <div className="space-y-2">
            {salvoAgora && (
              <p role="status" className="text-sm text-green-700">
                ✓ Dados de pagamento salvos.
              </p>
            )}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <span className="min-w-0 text-sm text-slate-700">{resumoPagamento(pagamento)}</span>
              <button type="button" onClick={() => { setEditando(true); setSalvoAgora(false); }} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                Editar
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Padrões dos orçamentos</h2>
          <p className="text-sm text-slate-500">Cada orçamento já começa assim. Dá para mudar só naquele orçamento.</p>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Validade padrão (dias)</span>
          <div className="max-w-40">
            <CampoNumero rotulo="Validade padrão em dias" inputMode="numeric" placeholder="15" sufixo="dias" valor={validadeTexto} onMudar={(v) => setValidadeTexto(v.replace(/\D/g, "").slice(0, 3))} erro={erroValidade} />
          </div>
        </label>
        <Interruptor ligado={incluirDados} onMudar={setIncluirDados}>
          Incluir dados de pagamento
        </Interruptor>
        <CamposOpcoesPdf pdf={pdf} onMudar={setPdf} paginas={paginas} onPaginas={setPaginas} />

        {resultado && (
          <p role={resultado.ok ? "status" : "alert"} className={`text-sm ${resultado.ok ? "text-green-700" : "text-red-700"}`}>
            {resultado.ok ? "✓ " : ""}
            {resultado.mensagem}
          </p>
        )}
        <button
          type="button"
          onClick={salvar}
          disabled={salvando || !!erroValidade}
          className="min-h-12 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Salvar padrões"}
        </button>
      </section>
    </div>
  );
}
