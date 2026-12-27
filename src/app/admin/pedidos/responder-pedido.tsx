"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inputBase } from "@/components/controles";
import { encerrarAcessoDoPedido, excluirContaDoPedido, responderPedido } from "../actions";

export type InfoAnual = { conta: string; acessoAte: string | null; encerrado: boolean };

export function ResponderPedido({ id, exclusao, anual }: { id: string; exclusao: boolean; anual?: InfoAnual | null }) {
  const router = useRouter();
  const [resposta, setResposta] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  const executar = (fn: () => Promise<{ ok: boolean; mensagem: string }>) =>
    iniciar(async () => {
      const r = await fn();
      setRetorno({ ok: r.ok, texto: r.mensagem });
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-2 border-t border-slate-100 pt-2">
      {anual && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-semibold">Plano anual: {anual.conta}</p>
          <p>
            1) Faça o estorno desse valor no painel do Asaas (estorno parcial da cobrança anual). 2) Encerre o acesso aqui. 3) Conclua o pedido com a resposta.
          </p>
          {anual.encerrado ? (
            <p className="font-semibold text-green-800">✓ Acesso já encerrado{anual.acessoAte ? ` (vale até ${anual.acessoAte.split("-").reverse().join("/")})` : ""}.</p>
          ) : (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => executar(() => encerrarAcessoDoPedido(id))}
              className="min-h-11 w-full rounded-lg bg-amber-500 font-semibold text-slate-900 disabled:opacity-60"
            >
              Encerrar o acesso ilimitado hoje
            </button>
          )}
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Resposta para o usuário</span>
        <textarea value={resposta} onChange={(e) => setResposta(e.target.value)} rows={2} maxLength={1000} className={`${inputBase} border-slate-300`} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={ocupado}
          onClick={() => executar(() => responderPedido(id, "concluida", resposta))}
          className="min-h-11 rounded-lg bg-green-700 font-semibold text-white disabled:opacity-60"
        >
          Concluir
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => executar(() => responderPedido(id, "recusada", resposta))}
          className="min-h-11 rounded-lg bg-white font-semibold text-slate-700 ring-1 ring-slate-300 disabled:opacity-60"
        >
          Recusar (explique o motivo)
        </button>
      </div>

      {exclusao && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-900">
            <strong>Excluir a conta agora</strong> apaga login, orçamentos, agenda, financeiro e arquivos. Não dá para desfazer. Ficam, sem vínculo, o resumo dos
            pagamentos, os aceites e este pedido.
          </p>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-red-900">Digite EXCLUIR para confirmar</span>
            <input value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} className={`${inputBase} border-red-300`} />
          </label>
          <button
            type="button"
            disabled={ocupado || confirmacao !== "EXCLUIR"}
            onClick={() => executar(() => excluirContaDoPedido(id, confirmacao))}
            className="min-h-11 w-full rounded-lg bg-red-700 font-semibold text-white disabled:opacity-50"
          >
            {ocupado ? "Excluindo..." : "Excluir conta e concluir o pedido"}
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
