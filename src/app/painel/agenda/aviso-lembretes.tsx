"use client";

// Faixa da Agenda que pede permissão para avisos e tem o botão "Testar lembrete".
// "Agora não" esconde o pedido por 7 dias (guardado neste aparelho).
import { useState, useSyncExternalStore } from "react";
import { mostrarAviso } from "@/components/vigia-lembretes";
import { notificacoesSuportadas, permissaoNotificacao, prepararServiceWorker } from "@/lib/lembretes/canal-navegador";

const CHAVE_ADIAR = "orcafacil:avisos-adiados-ate";
const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;
const EVENTO = "orcafacil:permissao";

function assinar(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener("focus", aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener("focus", aviso);
  };
}

function estadoAtual() {
  const permissao = permissaoNotificacao();
  const adiado = Number(localStorage.getItem(CHAVE_ADIAR) ?? 0) > Date.now();
  return `${permissao}|${adiado ? "adiado" : ""}`;
}

export function AvisoLembretes() {
  const estado = useSyncExternalStore(assinar, estadoAtual, () => "carregando|");
  const [permissao, adiado] = estado.split("|");
  const [testou, setTestou] = useState(false);

  async function permitir() {
    if (!notificacoesSuportadas()) return;
    await Notification.requestPermission();
    if (Notification.permission === "granted") await prepararServiceWorker();
    window.dispatchEvent(new Event(EVENTO));
  }

  function adiar() {
    localStorage.setItem(CHAVE_ADIAR, String(Date.now() + SETE_DIAS));
    window.dispatchEvent(new Event(EVENTO));
  }

  function testar() {
    mostrarAviso({
      compromissoId: "teste",
      titulo: "Em 1h: Teste de lembrete",
      corpo: "É assim que o OrçaSempre vai te avisar dos compromissos.",
      link: "/painel/agenda",
    });
    setTestou(true);
  }

  if (permissao === "carregando") return null;

  const pedir = permissao === "default" && !adiado;

  return (
    <div className="space-y-2">
      {pedir && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <p className="font-medium">Quer ser avisado antes dos compromissos?</p>
          <p className="mt-0.5 text-blue-800">O aviso aparece enquanto o OrçaSempre estiver aberto neste aparelho.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={permitir}
              className="min-h-11 rounded-lg bg-blue-700 px-3 font-semibold text-white hover:bg-blue-800"
            >
              Ativar avisos
            </button>
            <button type="button" onClick={adiar} className="min-h-11 rounded-lg px-3 font-medium text-blue-800 hover:bg-blue-100">
              Agora não
            </button>
          </div>
        </div>
      )}
      {permissao === "denied" && !adiado && (
        <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
          Os avisos do sistema estão bloqueados neste navegador. Os lembretes ainda aparecem dentro do app. Para liberar,
          toque no cadeado ao lado do endereço do site.{" "}
          <button type="button" onClick={adiar} className="font-medium text-slate-800 underline">
            Ok
          </button>
        </p>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={testar} className="text-sm font-medium text-blue-700 hover:underline">
          🔔 {testou ? "Testar de novo" : "Testar lembrete"}
        </button>
      </div>
    </div>
  );
}
