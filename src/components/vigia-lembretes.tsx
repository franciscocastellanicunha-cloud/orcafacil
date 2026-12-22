"use client";

// Fica no painel (todas as telas logadas). A cada minuto pergunta ao servidor se há
// lembrete para mostrar. Mostra o aviso do sistema (se permitido) e também um aviso
// dentro do app, que aparece mesmo sem permissão.
import Link from "next/link";
import { useEffect, useState } from "react";
import { buscarLembretesParaMostrar } from "@/app/painel/agenda/actions";
import { canalNavegador } from "@/lib/lembretes/canal-navegador";
import type { AvisoLembrete } from "@/lib/lembretes/lembretes";

export const EVENTO_AVISO = "orcafacil:lembrete";
const INTERVALO_MS = 60_000;

// Outras partes do app (ex.: botão "Testar lembrete") mostram um aviso por aqui.
export function mostrarAviso(aviso: AvisoLembrete) {
  window.dispatchEvent(new CustomEvent<AvisoLembrete>(EVENTO_AVISO, { detail: aviso }));
}

export function VigiaLembretes() {
  const [avisos, setAvisos] = useState<AvisoLembrete[]>([]);

  useEffect(() => {
    let ativo = true;
    const receber = (aviso: AvisoLembrete) => {
      void canalNavegador.enviar(aviso);
      setAvisos((lista) => [...lista.filter((a) => a.compromissoId !== aviso.compromissoId), aviso]);
    };
    const ouvir = (e: Event) => receber((e as CustomEvent<AvisoLembrete>).detail);

    const verificar = async () => {
      if (document.visibilityState !== "visible" && !canalNavegador.disponivel()) return;
      try {
        const novos = await buscarLembretesParaMostrar();
        if (ativo) novos.forEach(receber);
      } catch {
        // sem internet ou sessão expirada: tenta de novo no próximo minuto
      }
    };

    window.addEventListener(EVENTO_AVISO, ouvir);
    const aoVoltar = () => document.visibilityState === "visible" && void verificar();
    document.addEventListener("visibilitychange", aoVoltar);
    const primeiro = setTimeout(verificar, 1500);
    const timer = setInterval(verificar, INTERVALO_MS);
    return () => {
      ativo = false;
      clearTimeout(primeiro);
      clearInterval(timer);
      window.removeEventListener(EVENTO_AVISO, ouvir);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);

  if (!avisos.length) return null;
  const fechar = (id: string) => setAvisos((lista) => lista.filter((a) => a.compromissoId !== id));

  return (
    <div className="fixed inset-x-0 top-2 z-50 mx-auto flex max-w-md flex-col gap-2 px-3" role="status" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.compromissoId} className="flex items-start gap-3 rounded-xl bg-slate-900 p-3 text-white shadow-xl">
          <span className="text-xl" aria-hidden>
            ⏰
          </span>
          <Link href={a.link} onClick={() => fechar(a.compromissoId)} className="min-w-0 flex-1">
            <span className="block font-semibold">{a.titulo}</span>
            {a.corpo && <span className="block truncate text-sm text-slate-300">{a.corpo}</span>}
          </Link>
          <button
            type="button"
            onClick={() => fechar(a.compromissoId)}
            aria-label="Fechar aviso"
            className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
