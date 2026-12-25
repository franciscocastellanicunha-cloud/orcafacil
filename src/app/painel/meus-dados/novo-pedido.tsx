"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inputBase } from "@/components/controles";
import { TIPOS_SOLICITACAO, type TipoSolicitacao } from "@/lib/legal/solicitacoes";
import { abrirSolicitacao } from "./actions";

const TIPOS: TipoSolicitacao[] = ["acesso_dados", "correcao_dados", "exclusao_dados"];

// Abrir pedido sobre os dados pessoais. Excluir a conta pede confirmação (é definitivo).
export function NovoPedido() {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoSolicitacao | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [confirmaExclusao, setConfirmaExclusao] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  function enviar() {
    if (!tipo) return;
    if (tipo === "exclusao_dados" && !confirmaExclusao) return setRetorno({ ok: false, texto: "Marque a confirmação para pedir a exclusão." });
    iniciar(async () => {
      const r = await abrirSolicitacao(tipo, mensagem);
      setRetorno({ ok: r.ok, texto: r.mensagem });
      if (r.ok) {
        setTipo(null);
        setMensagem("");
        setConfirmaExclusao(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2">
        {TIPOS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tipo === t}
            onClick={() => {
              setTipo(t);
              setRetorno(null);
            }}
            className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 text-left font-medium ${
              tipo === t ? "border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600" : "border-slate-300 bg-white text-slate-800"
            }`}
          >
            <span aria-hidden className="text-xl">
              {TIPOS_SOLICITACAO[t].icone}
            </span>
            {TIPOS_SOLICITACAO[t].rotulo}
          </button>
        ))}
      </div>

      {tipo && (
        <div className="space-y-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
          {tipo === "correcao_dados" && (
            <p className="text-sm text-slate-700">Dica: nome, telefone, CPF/CNPJ e logo você mesmo corrige em Meu negócio &gt; Dados da Empresa.</p>
          )}
          {tipo === "exclusao_dados" && (
            <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
              <p>
                A exclusão apaga <strong>sua conta, orçamentos, clientes, agenda e financeiro</strong>, e não dá para desfazer. Guarde antes os PDFs que quiser.
                Ficam guardados só os registros que a lei exige (pagamentos, aceites e pedidos).
              </p>
              <p>Se você tem assinatura ativa, cancele antes em Minha assinatura.</p>
              <label className="flex min-h-11 items-start gap-3">
                <input
                  type="checkbox"
                  checked={confirmaExclusao}
                  onChange={(e) => setConfirmaExclusao(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-red-700"
                />
                <span>Entendi que a exclusão é definitiva.</span>
              </label>
            </div>
          )}
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Detalhes (opcional)</span>
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} maxLength={1000} rows={3} className={`${inputBase} border-slate-300`} />
          </label>
          <button
            type="button"
            onClick={enviar}
            disabled={ocupado}
            className={`min-h-12 w-full rounded-lg font-semibold text-white disabled:opacity-60 ${
              tipo === "exclusao_dados" ? "bg-red-700 hover:bg-red-800" : "bg-blue-700 hover:bg-blue-800"
            }`}
          >
            {ocupado ? "Enviando..." : "Enviar pedido"}
          </button>
        </div>
      )}

      {retorno && (
        <p role={retorno.ok ? "status" : "alert"} className={`text-sm font-medium ${retorno.ok ? "text-green-800" : "text-red-700"}`}>
          {retorno.texto}
        </p>
      )}
    </div>
  );
}
